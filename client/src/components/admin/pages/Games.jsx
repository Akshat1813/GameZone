import "./AdminGamesMedia.css";
import { useCallback, useEffect, useMemo, useState } from "react";

import { getPlatforms } from "../../../api/platformApi.js";
import {
  getAllGames,
  createGame,
  updateGame,
  deleteGame,
  getDeletedGames,
  restoreGame,
} from "../../../api/gameApi.js";

import "./Games.css";

const INITIAL_FORM = {
  name: "",
  description: "",
  genre: "",
  platforms: [],
  localMultiplayer: "1",
  supportedAccessories: [],
  gameRating: "0",
  available: true,
};

const ACCESSORY_OPTIONS = ["Controller", "VR Headset", "Racing Wheel"];

const getPlatformId = (platform) => {
  return typeof platform === "object" && platform !== null
    ? platform._id
    : String(platform);
};

const getGamePlatforms = (game) => {
  return (game.platforms || []).map(getPlatformId);
};

const getPlatformName = (platformId, platforms) => {
  const platform = platforms.find(
    (item) => item._id === getPlatformId(platformId),
  );

  return platform?.name || "Unknown Platform";
};

function Games() {
  const [games, setGames] = useState([]);
  const [deletedGames, setDeletedGames] = useState([]);
  const [platforms, setPlatforms] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("active");

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingGame, setEditingGame] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);

  // ==========================================
  // GAME MEDIA STATE
  // ==========================================

  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState("");
  const [removeCoverImage, setRemoveCoverImage] = useState(false);

  const [existingScreenshots, setExistingScreenshots] = useState([]);
  const [newScreenshots, setNewScreenshots] = useState([]);

  const [existingClips, setExistingClips] = useState([]);
  const [newClips, setNewClips] = useState([]);

  // ==========================================
  // FETCH GAMES
  // ==========================================

  const loadGames = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [activeResponse, deletedResponse] = await Promise.all([
        getAllGames(),
        getDeletedGames(),
      ]);

      setGames(activeResponse);
      setDeletedGames(deletedResponse);
    } catch (loadError) {
      setError(loadError.message || "Failed to load games.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPlatforms = useCallback(async () => {
    try {
      const response = await getPlatforms();
      setPlatforms(response);
    } catch (loadError) {
      setError(loadError.message || "Failed to load platforms.");
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPlatforms();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadPlatforms]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadGames();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadGames]);

  useEffect(() => {
    let ignore = false;

    const fetchPlatforms = async () => {
      try {
        const response = await getPlatforms();

        if (!ignore) {
          setPlatforms(response);
        }
      } catch (loadError) {
        if (!ignore) {
          setError(loadError.message || "Failed to load platforms.");
        }
      }
    };

    fetchPlatforms();

    return () => {
      ignore = true;
    };
  }, []);

  // ==========================================
  // GAME STATISTICS
  // ==========================================

  const statistics = useMemo(() => {
    const available = games.filter((game) => game.available).length;

    const unavailable = games.filter((game) => !game.available).length;

    return {
      total: games.length,
      available,
      unavailable,
      deleted: deletedGames.length,
      platforms: platforms.map((platform) => ({
        ...platform,
        gameCount: games.filter((game) =>
          getGamePlatforms(game).includes(platform._id),
        ).length,
      })),
    };
  }, [games, deletedGames, platforms]);

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredGames = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return games.filter((game) => {
      const gamePlatformNames = getGamePlatforms(game)
        .map((platformId) => getPlatformName(platformId, platforms))
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !searchValue ||
        game.name?.toLowerCase().includes(searchValue) ||
        game.description?.toLowerCase().includes(searchValue) ||
        game.slug?.toLowerCase().includes(searchValue) ||
        gamePlatformNames.includes(searchValue) ||
        game.genre?.some((genre) => genre.toLowerCase().includes(searchValue));

      const matchesPlatform =
        platformFilter === "all" ||
        getGamePlatforms(game).includes(platformFilter);

      let matchesStatus = true;

      if (statusFilter === "available") {
        matchesStatus = game.available;
      } else if (statusFilter === "unavailable") {
        matchesStatus = !game.available;
      }

      return matchesSearch && matchesPlatform && matchesStatus;
    });
  }, [games, search, platformFilter, statusFilter, platforms]);

  const filteredDeletedGames = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return deletedGames.filter((game) => {
      const gamePlatformNames = getGamePlatforms(game)
        .map((platformId) => getPlatformName(platformId, platforms))
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !searchValue ||
        game.name?.toLowerCase().includes(searchValue) ||
        game.description?.toLowerCase().includes(searchValue) ||
        game.slug?.toLowerCase().includes(searchValue) ||
        gamePlatformNames.includes(searchValue) ||
        game.genre?.some((genre) => genre.toLowerCase().includes(searchValue));

      const matchesPlatform =
        platformFilter === "all" ||
        getGamePlatforms(game).includes(platformFilter);

      return matchesSearch && matchesPlatform;
    });
  }, [deletedGames, search, platformFilter, platforms]);

  // ==========================================
  // FORM HANDLERS
  // ==========================================

  const handleInputChange = (event) => {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handlePlatformChange = (platformId) => {
    setForm((previous) => {
      const isSelected = previous.platforms.includes(platformId);

      return {
        ...previous,
        platforms: isSelected
          ? previous.platforms.filter((item) => item !== platformId)
          : [...previous.platforms, platformId],
      };
    });
  };

  const handleAccessoryChange = (accessory) => {
    setForm((previous) => {
      const isSelected = previous.supportedAccessories.includes(accessory);

      return {
        ...previous,
        supportedAccessories: isSelected
          ? previous.supportedAccessories.filter((item) => item !== accessory)
          : [...previous.supportedAccessories, accessory],
      };
    });
  };

  // ==========================================
  // GAME MEDIA HANDLERS
  // ==========================================

  const revokePreview = (preview) => {
    if (preview?.startsWith("blob:")) {
      URL.revokeObjectURL(preview);
    }
  };

  const resetMediaState = () => {
    if (coverPreview) {
      revokePreview(coverPreview);
    }

    newScreenshots.forEach((item) => revokePreview(item.preview));
    newClips.forEach((item) => revokePreview(item.preview));

    setCoverFile(null);
    setCoverPreview("");
    setRemoveCoverImage(false);

    setExistingScreenshots([]);
    setNewScreenshots([]);

    setExistingClips([]);
    setNewClips([]);
  };

  const handleCoverChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Cover image must be JPEG, PNG, or WebP.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Cover image cannot exceed 5 MB.");
      event.target.value = "";
      return;
    }

    if (coverPreview) {
      revokePreview(coverPreview);
    }

    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
    setRemoveCoverImage(false);
    setError("");
  };

  const handleRemoveCover = () => {
    if (coverPreview) {
      revokePreview(coverPreview);
    }

    setCoverFile(null);
    setCoverPreview("");
    setRemoveCoverImage(true);
  };

  const handleScreenshotChange = (event) => {
    const files = Array.from(event.target.files || []);

    if (existingScreenshots.length + newScreenshots.length + files.length > 5) {
      setError("You can add a maximum of 5 screenshots.");
      event.target.value = "";
      return;
    }

    const validFiles = [];

    for (const file of files) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setError("Screenshots must be JPEG, PNG, or WebP images.");
        event.target.value = "";
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        setError("Each screenshot cannot exceed 5 MB.");
        event.target.value = "";
        return;
      }

      validFiles.push({
        file,
        preview: URL.createObjectURL(file),
      });
    }

    setNewScreenshots((previous) => [...previous, ...validFiles]);
    setError("");
    event.target.value = "";
  };

  const handleRemoveExistingScreenshot = (index) => {
    setExistingScreenshots((previous) =>
      previous.filter((_, itemIndex) => itemIndex !== index),
    );
  };

  const handleRemoveNewScreenshot = (index) => {
    setNewScreenshots((previous) => {
      const item = previous[index];

      if (item) {
        revokePreview(item.preview);
      }

      return previous.filter((_, itemIndex) => itemIndex !== index);
    });
  };

  const handleClipChange = (event) => {
    const files = Array.from(event.target.files || []);

    if (existingClips.length + newClips.length + files.length > 3) {
      setError("You can add a maximum of 3 video clips.");
      event.target.value = "";
      return;
    }

    const validFiles = [];

    for (const file of files) {
      if (!["video/mp4", "video/webm", "video/quicktime"].includes(file.type)) {
        setError("Video clips must be MP4, WebM, or MOV files.");
        event.target.value = "";
        return;
      }

      if (file.size > 30 * 1024 * 1024) {
        setError("Each video clip cannot exceed 20 MB.");
        event.target.value = "";
        return;
      }

      validFiles.push({
        file,
        preview: URL.createObjectURL(file),
      });
    }

    setNewClips((previous) => [...previous, ...validFiles]);
    setError("");
    event.target.value = "";
  };

  const handleRemoveExistingClip = (index) => {
    setExistingClips((previous) =>
      previous.filter((_, itemIndex) => itemIndex !== index),
    );
  };

  const handleRemoveNewClip = (index) => {
    setNewClips((previous) => {
      const item = previous[index];

      if (item) {
        revokePreview(item.preview);
      }

      return previous.filter((_, itemIndex) => itemIndex !== index);
    });
  };

  const openCreateModal = () => {
    resetMediaState();

    setEditingGame(null);
    setForm(INITIAL_FORM);
    setError("");
    setSuccess("");
    setShowFormModal(true);
  };

  const openEditModal = (game) => {
    resetMediaState();

    setEditingGame(game);

    setForm({
      name: game.name || "",
      description: game.description || "",
      genre: Array.isArray(game.genre) ? game.genre.join(", ") : "",
      platforms: getGamePlatforms(game),
      localMultiplayer: String(game.localMultiplayer ?? 1),
      supportedAccessories: game.supportedAccessories || [],
      gameRating: String(game.gameRating ?? 0),
      available: Boolean(game.available),
    });

    setCoverFile(null);
    setCoverPreview(game.coverImage || "");
    setRemoveCoverImage(false);

    setExistingScreenshots(
      (game.gameScreenshots || []).map((url, index) => ({
        url,
        publicId: game.gameScreenshotPublicIds?.[index] || "",
      })),
    );

    setExistingClips(
      (game.gameClips || []).map((url, index) => ({
        url,
        publicId: game.gameClipPublicIds?.[index] || "",
      })),
    );

    setNewScreenshots([]);
    setNewClips([]);

    setError("");
    setSuccess("");
    setShowFormModal(true);
  };

  const closeFormModal = () => {
    if (saving) return;

    resetMediaState();

    setShowFormModal(false);
    setEditingGame(null);
    setForm(INITIAL_FORM);
  };

  // ==========================================
  // CREATE / UPDATE GAME
  // ==========================================

  const handleFormSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const name = form.name.trim();
    const description = form.description.trim();

    const genre = form.genre
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const localMultiplayer = Number(form.localMultiplayer);
    const gameRating = Number(form.gameRating);

    if (!name) {
      setError("Game name is required.");
      return;
    }

    if (name.length > 100) {
      setError("Game name cannot exceed 100 characters.");
      return;
    }

    if (!description) {
      setError("Game description is required.");
      return;
    }

    if (description.length > 1000) {
      setError("Description cannot exceed 1000 characters.");
      return;
    }

    if (genre.length === 0) {
      setError("Please enter at least one game genre.");
      return;
    }

    if (genre.some((item) => item.length > 50)) {
      setError("Each genre must not exceed 50 characters.");
      return;
    }

    const activePlatformIds = platforms.map((platform) => platform._id);

    if (
      !Array.isArray(form.platforms) ||
      form.platforms.length === 0 ||
      form.platforms.some(
        (platformId) => !activePlatformIds.includes(platformId),
      )
    ) {
      setError("Please select at least one valid platform.");
      return;
    }

    if (
      !Number.isInteger(localMultiplayer) ||
      localMultiplayer < 1 ||
      localMultiplayer > 4
    ) {
      setError("Local multiplayer must be between 1 and 4 players.");
      return;
    }

    if (!Number.isFinite(gameRating) || gameRating < 0 || gameRating > 10) {
      setError("Game rating must be between 0 and 10.");
      return;
    }

    if (existingScreenshots.length + newScreenshots.length > 5) {
      setError("You can add a maximum of 5 screenshots.");
      return;
    }

    if (existingClips.length + newClips.length > 3) {
      setError("You can add a maximum of 3 video clips.");
      return;
    }

    const formData = new FormData();

    formData.append("name", name);
    formData.append("description", description);
    formData.append("genre", JSON.stringify(genre));
    formData.append("platforms", JSON.stringify(form.platforms));
    formData.append("localMultiplayer", String(localMultiplayer));
    formData.append(
      "supportedAccessories",
      JSON.stringify(form.supportedAccessories),
    );
    formData.append("gameRating", String(gameRating));
    formData.append("available", String(form.available));

    // COVER IMAGE

    if (coverFile) {
      formData.append("coverImage", coverFile);
    } else if (editingGame && removeCoverImage) {
      formData.append("removeCoverImage", "true");
    }

    // EXISTING SCREENSHOTS TO RETAIN

    if (editingGame) {
      formData.append(
        "keepGameScreenshots",
        JSON.stringify(existingScreenshots.map((item) => item.url)),
      );

      formData.append(
        "keepGameClips",
        JSON.stringify(existingClips.map((item) => item.url)),
      );
    }

    // NEW SCREENSHOTS

    newScreenshots.forEach((item) => {
      formData.append("gameScreenshots", item.file);
    });

    // NEW VIDEO CLIPS

    newClips.forEach((item) => {
      formData.append("gameClips", item.file);
    });

    setSaving(true);

    try {
      if (editingGame) {
        await updateGame(editingGame._id, formData);
        setSuccess("Game updated successfully.");
      } else {
        await createGame(formData);
        setSuccess("Game created successfully.");
      }

      resetMediaState();

      setShowFormModal(false);
      setEditingGame(null);
      setForm(INITIAL_FORM);

      await loadGames();
    } catch (submitError) {
      setError(submitError.message || "Failed to save game.");
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // AVAILABILITY TOGGLE
  // ==========================================

  const handleAvailabilityToggle = async (game) => {
    const nextAvailability = !game.available;

    setActionLoading(`availability-${game._id}`);
    setError("");
    setSuccess("");

    try {
      await updateGame(game._id, {
        available: nextAvailability,
      });

      setSuccess(
        `${game.name} marked ${nextAvailability ? "available" : "unavailable"} successfully.`,
      );

      await loadGames();
    } catch (actionError) {
      setError(actionError.message || "Failed to update game availability.");
    } finally {
      setActionLoading("");
    }
  };

  // ==========================================
  // SOFT DELETE GAME
  // ==========================================

  const handleDelete = async (game) => {
    const confirmed = window.confirm(
      `Move "${game.name}" to Deleted Games? You can restore it later.`,
    );

    if (!confirmed) return;

    setActionLoading(`delete-${game._id}`);
    setError("");
    setSuccess("");

    try {
      await deleteGame(game._id);

      setSuccess("Game moved to Deleted Games.");
      await loadGames();
    } catch (actionError) {
      setError(actionError.message || "Failed to delete game.");
    } finally {
      setActionLoading("");
    }
  };

  // ==========================================
  // RESTORE GAME
  // ==========================================

  const handleRestore = async (game) => {
    const confirmed = window.confirm(
      `Restore "${game.name}" to the active games list?`,
    );

    if (!confirmed) return;

    setActionLoading(`restore-${game._id}`);
    setError("");
    setSuccess("");

    try {
      await restoreGame(game._id);

      setSuccess("Game restored successfully.");
      await loadGames();
    } catch (actionError) {
      setError(actionError.message || "Failed to restore game.");
    } finally {
      setActionLoading("");
    }
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="admin-games-page">
      <header className="admin-games-header">
        <div>
          <p className="admin-games-eyebrow">GAMEZONE ADMINISTRATION</p>
          <h1>Games Management</h1>
          <p className="admin-games-subtitle">
            Manage your gaming library, platforms, genres, and availability.
          </p>
        </div>

        <button
          type="button"
          className="admin-games-primary-button"
          onClick={openCreateModal}
        >
          <span>+</span> Add Game
        </button>
      </header>

      {/* FEEDBACK */}

      {error && (
        <div className="admin-games-feedback error">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}

      {success && (
        <div className="admin-games-feedback success">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess("")}>
            ×
          </button>
        </div>
      )}

      {/* STATISTICS */}

      <section className="admin-games-summary">
        <article className="admin-games-summary-card">
          <span>Total Games</span>
          <strong>{statistics.total}</strong>
          <small>Active game records</small>
        </article>

        <article className="admin-games-summary-card">
          <span>Available</span>
          <strong>{statistics.available}</strong>
          <small>Available for booking</small>
        </article>

        <article className="admin-games-summary-card">
          <span>Unavailable</span>
          <strong>{statistics.unavailable}</strong>
          <small>Currently disabled</small>
        </article>

        {statistics.platforms.map((platform) => (
          <article className="admin-games-summary-card" key={platform._id}>
            <span>{platform.name} Games</span>
            <strong>{platform.gameCount}</strong>
            <small>Active {platform.name} library</small>
          </article>
        ))}
      </section>

      {/* GAME LIST */}

      <section className="admin-games-section">
        <div className="admin-games-section-header">
          <div>
            <h2>Game Library</h2>
            <p>Manage active and deleted games.</p>
          </div>

          <button
            type="button"
            className="admin-games-refresh-button"
            onClick={loadGames}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        {/* TABS */}

        <div className="admin-games-tabs">
          <button
            type="button"
            className={activeTab === "active" ? "active" : ""}
            onClick={() => setActiveTab("active")}
          >
            Active Games ({statistics.total})
          </button>

          <button
            type="button"
            className={activeTab === "deleted" ? "active" : ""}
            onClick={() => setActiveTab("deleted")}
          >
            Deleted Games ({statistics.deleted})
          </button>
        </div>

        {/* FILTERS */}

        <div className="admin-games-toolbar">
          <input
            type="search"
            placeholder="Search games by name, genre, or platform..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search games"
          />

          <select
            value={platformFilter}
            onChange={(event) => setPlatformFilter(event.target.value)}
            aria-label="Filter games by platform"
          >
            <option value="all">All Platforms</option>

            {platforms.map((platform) => (
              <option key={platform._id} value={platform._id}>
                {platform.name}
              </option>
            ))}
          </select>

          {activeTab === "active" && (
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter games by availability"
            >
              <option value="all">All Statuses</option>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
            </select>
          )}
        </div>

        {/* GAME LIST CONTENT */}

        {loading ? (
          <div className="admin-games-empty">
            <h3>Loading Games</h3>
            <p>Please wait while we retrieve your game library.</p>
          </div>
        ) : activeTab === "active" ? (
          filteredGames.length === 0 ? (
            <div className="admin-games-empty">
              <h3>No Games Found</h3>
              <p>
                {games.length === 0
                  ? "Your game library is empty. Add your first game to get started."
                  : "No games match your current search or filters."}
              </p>

              {games.length === 0 && (
                <button
                  type="button"
                  className="admin-games-primary-button"
                  onClick={openCreateModal}
                >
                  <span>+</span> Add Game
                </button>
              )}
            </div>
          ) : (
            <div className="admin-games-grid">
              {filteredGames.map((game) => (
                <article className="admin-games-card" key={game._id}>
                  <div className="admin-games-image">
                    {game.coverImage ? (
                      <img
                        src={game.coverImage}
                        alt={game.name}
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <span>No Cover Image</span>
                    )}

                    <span
                      className={`admin-games-status ${
                        game.available ? "available" : "unavailable"
                      }`}
                    >
                      {game.available ? "Available" : "Unavailable"}
                    </span>

                    <div className="admin-games-platform">
                      {getGamePlatforms(game).map((platformId) => (
                        <span key={platformId}>
                          {getPlatformName(platformId, platforms)}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="admin-games-card-content">
                    <div className="admin-games-card-heading">
                      <h3>{game.name}</h3>
                      <strong>
                        {Number(game.gameRating ?? 0).toFixed(1)}/10
                      </strong>
                    </div>

                    <p className="admin-games-description">
                      {game.description || "No description provided."}
                    </p>

                    <div className="admin-games-genres">
                      {game.genre?.length > 0 ? (
                        game.genre.map((genre) => (
                          <span key={genre}>{genre}</span>
                        ))
                      ) : (
                        <span>No genres</span>
                      )}
                    </div>

                    <div className="admin-games-details">
                      <div>
                        <span>Local Multiplayer</span>
                        <strong>{game.localMultiplayer ?? 1} Players</strong>
                      </div>

                      <div>
                        <span>Accessories</span>
                        <strong>
                          {game.supportedAccessories?.length || 0}
                        </strong>
                      </div>
                    </div>

                    <div className="admin-games-accessories">
                      {game.supportedAccessories?.length > 0
                        ? game.supportedAccessories.join(", ")
                        : "No additional accessories"}
                    </div>

                    <div className="admin-games-card-actions">
                      <button
                        type="button"
                        className="admin-games-edit-button"
                        onClick={() => openEditModal(game)}
                        disabled={Boolean(actionLoading)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className={`admin-games-toggle-button ${
                          game.available ? "deactivate" : "activate"
                        }`}
                        onClick={() => handleAvailabilityToggle(game)}
                        disabled={Boolean(actionLoading)}
                      >
                        {actionLoading === `availability-${game._id}`
                          ? "Updating..."
                          : game.available
                            ? "Disable"
                            : "Enable"}
                      </button>
                    </div>

                    <div className="admin-games-card-actions secondary">
                      <button
                        type="button"
                        className="admin-games-delete-button"
                        onClick={() => handleDelete(game)}
                        disabled={Boolean(actionLoading)}
                      >
                        {actionLoading === `delete-${game._id}`
                          ? "Deleting..."
                          : "Delete"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : filteredDeletedGames.length === 0 ? (
          <div className="admin-games-empty">
            <h3>No Deleted Games</h3>
            <p>Games moved to Deleted Games will appear here.</p>
          </div>
        ) : (
          <div className="admin-games-grid">
            {filteredDeletedGames.map((game) => (
              <article className="admin-games-card deleted" key={game._id}>
                <div className="admin-games-image">
                  {game.coverImage ? (
                    <img
                      src={game.coverImage}
                      alt={game.name}
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <span>No Cover Image</span>
                  )}

                  <span className="admin-games-status deleted">Deleted</span>

                  <div className="admin-games-platform">
                    {getGamePlatforms(game).map((platformId) => (
                      <span key={platformId}>
                        {getPlatformName(platformId, platforms)}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="admin-games-card-content">
                  <div className="admin-games-card-heading">
                    <h3>{game.name}</h3>
                    <strong>
                      {Number(game.gameRating ?? 0).toFixed(1)}/10
                    </strong>
                  </div>

                  <p className="admin-games-description">
                    {game.description || "No description provided."}
                  </p>

                  <div className="admin-games-genres">
                    {game.genre?.length > 0 ? (
                      game.genre.map((genre) => (
                        <span key={genre}>{genre}</span>
                      ))
                    ) : (
                      <span>No genres</span>
                    )}
                  </div>

                  <div className="admin-games-details">
                    <div>
                      <span>Local Multiplayer</span>
                      <strong>{game.localMultiplayer ?? 1} Players</strong>
                    </div>

                    <div>
                      <span>Accessories</span>
                      <strong>{game.supportedAccessories?.length || 0}</strong>
                    </div>
                  </div>

                  <div className="admin-games-card-actions">
                    <button
                      type="button"
                      className="admin-games-restore-button"
                      onClick={() => handleRestore(game)}
                      disabled={Boolean(actionLoading)}
                    >
                      {actionLoading === `restore-${game._id}`
                        ? "Restoring..."
                        : "Restore Game"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* CREATE / EDIT MODAL */}

      {showFormModal && (
        <div
          className="admin-games-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeFormModal();
            }
          }}
        >
          <div
            className="admin-games-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-games-form-title"
          >
            <div className="admin-games-modal-header">
              <div>
                <p>GAMEZONE LIBRARY MANAGEMENT</p>
                <h2 id="admin-games-form-title">
                  {editingGame ? "Edit Game" : "Add New Game"}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeFormModal}
                disabled={saving}
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form className="admin-games-form" onSubmit={handleFormSubmit}>
              <div className="admin-games-form-field">
                <label htmlFor="game-name">Game Name *</label>
                <input
                  id="game-name"
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleInputChange}
                  placeholder="e.g. EA Sports FC 26"
                  maxLength={100}
                  required
                />
                <small>Maximum 100 characters.</small>
              </div>

              <div className="admin-games-form-field">
                <label htmlFor="game-description">Description *</label>
                <textarea
                  id="game-description"
                  name="description"
                  value={form.description}
                  onChange={handleInputChange}
                  placeholder="Describe the game..."
                  maxLength={1000}
                  rows={4}
                  required
                />
                <small>{form.description.length}/1000 characters.</small>
              </div>

              <div className="admin-games-form-row">
                <div className="admin-games-form-field">
                  <label>Supported Platforms *</label>

                  <div className="admin-games-accessory-options">
                    {platforms.length > 0 ? (
                      platforms.map((platform) => (
                        <label
                          className="admin-games-accessory-option"
                          key={platform._id}
                        >
                          <input
                            type="checkbox"
                            checked={form.platforms.includes(platform._id)}
                            onChange={() => handlePlatformChange(platform._id)}
                          />
                          <span>{platform.name}</span>
                        </label>
                      ))
                    ) : (
                      <p>No active platforms available.</p>
                    )}
                  </div>

                  <small>Select all platforms supported by this game.</small>

                  <small>Select one or both supported platforms.</small>
                </div>

                <div className="admin-games-form-field">
                  <label htmlFor="game-rating">Game Rating (0–10)</label>
                  <input
                    id="game-rating"
                    type="number"
                    name="gameRating"
                    value={form.gameRating}
                    onChange={handleInputChange}
                    min="0"
                    max="10"
                    step="0.1"
                    required
                  />
                </div>
              </div>

              <div className="admin-games-form-field">
                <label htmlFor="game-genre">Genres *</label>
                <input
                  id="game-genre"
                  type="text"
                  name="genre"
                  value={form.genre}
                  onChange={handleInputChange}
                  placeholder="e.g. Sports, Racing, Multiplayer"
                  required
                />
                <small>Enter multiple genres separated by commas.</small>
              </div>

              <div className="admin-games-form-field">
                <label htmlFor="game-multiplayer">Local Multiplayer *</label>
                <select
                  id="game-multiplayer"
                  name="localMultiplayer"
                  value={form.localMultiplayer}
                  onChange={handleInputChange}
                  required
                >
                  <option value="1">1 Player</option>
                  <option value="2">2 Players</option>
                  <option value="3">3 Players</option>
                  <option value="4">4 Players</option>
                </select>
              </div>

              <div className="admin-games-form-field">
                <label>Supported Accessories</label>

                <div className="admin-games-accessory-options">
                  {ACCESSORY_OPTIONS.map((accessory) => (
                    <label
                      className="admin-games-accessory-option"
                      key={accessory}
                    >
                      <input
                        type="checkbox"
                        checked={form.supportedAccessories.includes(accessory)}
                        onChange={() => handleAccessoryChange(accessory)}
                      />
                      <span>{accessory}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* COVER IMAGE */}

              <div className="admin-games-form-field admin-games-media-field">
                <label htmlFor="game-cover-image">Game Cover Image</label>

                <input
                  id="game-cover-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleCoverChange}
                />

                <small>JPEG, PNG, or WebP. Maximum size: 5 MB.</small>

                {coverPreview && (
                  <div className="admin-games-cover-preview">
                    <img src={coverPreview} alt="Game cover preview" />

                    <button
                      type="button"
                      onClick={handleRemoveCover}
                      disabled={saving}
                    >
                      Remove Cover
                    </button>
                  </div>
                )}

                {!coverPreview &&
                  editingGame?.coverImage &&
                  removeCoverImage && (
                    <small>
                      Existing cover image will be removed when you save.
                    </small>
                  )}
              </div>

              {/* GAME SCREENSHOTS */}

              <div className="admin-games-form-field admin-games-media-field">
                <label htmlFor="game-screenshots">
                  Game Screenshots (
                  {existingScreenshots.length + newScreenshots.length}/5)
                </label>

                <input
                  id="game-screenshots"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleScreenshotChange}
                  disabled={
                    existingScreenshots.length + newScreenshots.length >= 5
                  }
                />

                <small>
                  Select up to 5 images. JPEG, PNG, or WebP. Maximum 5 MB per
                  image.
                </small>

                {(existingScreenshots.length > 0 ||
                  newScreenshots.length > 0) && (
                  <div className="admin-games-media-grid">
                    {existingScreenshots.map((item, index) => (
                      <div
                        className="admin-games-media-preview"
                        key={`existing-${index}`}
                      >
                        <img
                          src={item.url}
                          alt={`Game screenshot ${index + 1}`}
                        />

                        <span>Existing</span>

                        <button
                          type="button"
                          onClick={() => handleRemoveExistingScreenshot(index)}
                          disabled={saving}
                        >
                          ×
                        </button>
                      </div>
                    ))}

                    {newScreenshots.map((item, index) => (
                      <div
                        className="admin-games-media-preview"
                        key={item.preview}
                      >
                        <img
                          src={item.preview}
                          alt={`New screenshot ${index + 1}`}
                        />

                        <span>New</span>

                        <button
                          type="button"
                          onClick={() => handleRemoveNewScreenshot(index)}
                          disabled={saving}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* GAME VIDEO CLIPS */}

              <div className="admin-games-form-field admin-games-media-field">
                <label htmlFor="game-clips">
                  Game Video Clips ({existingClips.length + newClips.length}/3)
                </label>

                <input
                  id="game-clips"
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  multiple
                  onChange={handleClipChange}
                  disabled={existingClips.length + newClips.length >= 3}
                />

                <small>
                  Select up to 3 videos. MP4, WebM, or MOV. Maximum 30 MB per
                  video.
                </small>

                {(existingClips.length > 0 || newClips.length > 0) && (
                  <div className="admin-games-video-grid">
                    {existingClips.map((item, index) => (
                      <div
                        className="admin-games-video-preview"
                        key={`existing-${index}`}
                      >
                        <video src={item.url} controls preload="metadata" />

                        <div>
                          <span>Existing Video {index + 1}</span>

                          <button
                            type="button"
                            onClick={() => handleRemoveExistingClip(index)}
                            disabled={saving}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}

                    {newClips.map((item, index) => (
                      <div
                        className="admin-games-video-preview"
                        key={item.preview}
                      >
                        <video src={item.preview} controls preload="metadata" />

                        <div>
                          <span>New Video {index + 1}</span>

                          <button
                            type="button"
                            onClick={() => handleRemoveNewClip(index)}
                            disabled={saving}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <label className="admin-games-availability-field">
                <input
                  type="checkbox"
                  name="available"
                  checked={form.available}
                  onChange={handleInputChange}
                />
                <span>Game is available for booking</span>
              </label>

              <div className="admin-games-form-actions">
                <button
                  type="button"
                  className="admin-games-cancel-button"
                  onClick={closeFormModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="admin-games-primary-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingGame
                      ? "Save Changes"
                      : "Create Game"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Games;
