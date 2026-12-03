import { useCallback, useEffect, useMemo, useState } from "react";

import { getPlatforms } from "../../../api/platformApi.js";
import {
  getAllStationsAdmin,
  createStation,
  updateStation,
  deleteStation,
  restoreStation,
} from "../../../api/stationApi.js";

import { getAllGames } from "../../../api/gameApi.js";

import "./Stations.css";

const INITIAL_FORM = {
  stationNumber: "",
  name: "",
  platform: "",
  hourlyRate: "",
  halfHourlyRate: "",
  halfCostPerController: "0",
  fullCostPerController: "0",
  controllerCount: "1",
  tvSize: "",
  games: [],
  accessories: [],
  image: "",
  imageFile: null,
  removeImage: false,
  status: "Available",
};

const ACCESSORY_OPTIONS = ["VR Headset", "Racing Wheel"];

const STATUS_OPTIONS = ["Available", "Maintenance"];

function getPlatformId(platform) {
  return typeof platform === "object" && platform !== null
    ? platform._id
    : String(platform);
}

function getGamePlatforms(game) {
  return (game.platforms || []).map(getPlatformId);
}

function getPlatformName(platformId, platforms) {
  const platform = platforms.find(
    (item) => item._id === getPlatformId(platformId),
  );

  return platform?.name || "Unknown Platform";
}

function Stations() {
  const [stations, setStations] = useState([]);
  const [games, setGames] = useState([]);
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
  const [editingStation, setEditingStation] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [imagePreview, setImagePreview] = useState("");
  useEffect(() => {
    return () => {
      if (imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  // ==========================================
  // FETCH STATIONS AND GAMES
  // ==========================================

  const loadStations = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [stationResponse, gameResponse] = await Promise.all([
        getAllStationsAdmin(),
        getAllGames(),
      ]);

      setStations(stationResponse);
      setGames(gameResponse);
    } catch (loadError) {
      setError(loadError.message || "Failed to load stations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadStations();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadStations]);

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
  // STATION STATISTICS
  // ==========================================

  const statistics = useMemo(() => {
    const activeStations = stations.filter((station) => station.isActive);

    const inactiveStations = stations.filter((station) => !station.isActive);

    return {
      total: activeStations.length,
      inactive: inactiveStations.length,
      available: activeStations.filter(
        (station) => station.status === "Available",
      ).length,
      occupied: activeStations.filter(
        (station) => station.status === "Occupied",
      ).length,
      maintenance: activeStations.filter(
        (station) => station.status === "Maintenance",
      ).length,
    };
  }, [stations]);

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredStations = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return stations.filter((station) => {
      const matchesTab =
        activeTab === "active" ? station.isActive : !station.isActive;

      const matchesSearch =
        !searchValue ||
        station.name?.toLowerCase().includes(searchValue) ||
        String(station.stationNumber).includes(searchValue) ||
        getPlatformName(station.platform, platforms)
          .toLowerCase()
          .includes(searchValue) ||
        station.status?.toLowerCase().includes(searchValue) ||
        station.games?.some((game) =>
          game.name?.toLowerCase().includes(searchValue),
        );

      const matchesPlatform =
        platformFilter === "all" ||
        getPlatformId(station.platform) === platformFilter;

      const matchesStatus =
        activeTab === "inactive" ||
        statusFilter === "all" ||
        station.status === statusFilter;

      return matchesTab && matchesSearch && matchesPlatform && matchesStatus;
    });
  }, [stations, platforms, activeTab, search, platformFilter, statusFilter]);

  // ==========================================
  // FORM HANDLERS
  // ==========================================

  const handleInputChange = (event) => {
    const { name, value } = event.target;

    if (name === "platform") {
      setForm((previous) => ({
        ...previous,
        platform: value,
        games: previous.games.filter((gameId) => {
          const game = games.find((item) => item._id === gameId);

          return game && getGamePlatforms(game).includes(value);
        }),
      }));
      return;
    }

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleImageChange = (event) => {
    const file = event.target.files[0];

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPEG, PNG, and WebP images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size cannot exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setError("");

    setForm((previous) => ({
      ...previous,
      imageFile: file,
      removeImage: false,
    }));

    setImagePreview(URL.createObjectURL(file));
  };

  const getAccessory = (accessories, name) =>
    accessories.find((accessory) => accessory.name === name);

  const handleAccessoryChange = (name) => {
    setForm((previous) => {
      const existingAccessory = getAccessory(previous.accessories, name);

      return {
        ...previous,
        accessories: existingAccessory
          ? previous.accessories.filter((accessory) => accessory.name !== name)
          : [
              ...previous.accessories,
              {
                name,
                hourlyRate: "0",
                halfHourlyRate: "0",
              },
            ],
      };
    });
  };

  const handleAccessoryInputChange = (name, field, value) => {
    setForm((previous) => ({
      ...previous,
      accessories: previous.accessories.map((accessory) =>
        accessory.name === name ? { ...accessory, [field]: value } : accessory,
      ),
    }));
  };

  const handleGameChange = (gameId) => {
    setForm((previous) => {
      const isSelected = previous.games.includes(gameId);

      return {
        ...previous,
        games: isSelected
          ? previous.games.filter((id) => id !== gameId)
          : [...previous.games, gameId],
      };
    });
  };

  const openCreateModal = () => {
    setEditingStation(null);
    setForm(INITIAL_FORM);
    setImagePreview("");
    setError("");
    setSuccess("");
    setShowFormModal(true);
  };

  const openEditModal = (station) => {
    setEditingStation(station);

    setForm({
      stationNumber: String(station.stationNumber ?? ""),
      name: station.name || "",
      platform: getPlatformId(station.platform),
      hourlyRate: String(station.hourlyRate ?? ""),
      halfHourlyRate: String(station.halfHourlyRate ?? ""),
      halfCostPerController: String(station.halfCostPerController ?? 0),
      fullCostPerController: String(station.fullCostPerController ?? 0),
      controllerCount: String(station.controllerCount ?? 1),
      tvSize: String(station.tvSize ?? ""),
      games: Array.isArray(station.games)
        ? station.games.map((game) =>
            typeof game === "string" ? game : game._id,
          )
        : [],
      accessories: Array.isArray(station.accessories)
        ? station.accessories.map((accessory) => ({
            name: accessory.name,
            hourlyRate: String(accessory.hourlyRate ?? 0),
            halfHourlyRate: String(accessory.halfHourlyRate ?? 0),
          }))
        : [],
      image: station.image || "",
      imageFile: null,
      status: station.status || "Available",
    });
    setImagePreview(station.image || "");

    setError("");
    setSuccess("");
    setShowFormModal(true);
  };

  const closeFormModal = () => {
    if (saving) return;

    setShowFormModal(false);
    setEditingStation(null);
    setForm(INITIAL_FORM);
    setImagePreview("");
    setError("");
  };

  // ==========================================
  // CREATE / UPDATE STATION
  // ==========================================

  const handleFormSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const stationNumber = Number(form.stationNumber);
    const name = form.name.trim();
    const hourlyRate = Number(form.hourlyRate);
    const halfHourlyRate = Number(form.halfHourlyRate);
    const halfCostPerController = Number(form.halfCostPerController);
    const fullCostPerController = Number(form.fullCostPerController);
    const controllerCount = Number(form.controllerCount);
    const tvSize = Number(form.tvSize);

    if (!Number.isInteger(stationNumber) || stationNumber < 1) {
      setError("Station number must be a positive integer.");
      return;
    }

    if (!name) {
      setError("Station name is required.");
      return;
    }

    if (name.length > 100) {
      setError("Station name cannot exceed 100 characters.");
      return;
    }

    if (!platforms.some((platform) => platform._id === form.platform)) {
      setError("Please select a valid platform.");
      return;
    }

    const prices = [
      hourlyRate,
      halfHourlyRate,
      halfCostPerController,
      fullCostPerController,
    ];

    if (prices.some((price) => !Number.isFinite(price) || price < 0)) {
      setError("All prices must be valid non-negative numbers.");
      return;
    }

    if (hourlyRate <= 0 || halfHourlyRate <= 0) {
      setError("Hourly and half-hourly rates must be greater than zero.");
      return;
    }

    if (
      !Number.isInteger(controllerCount) ||
      controllerCount < 1 ||
      controllerCount > 4
    ) {
      setError("Controller count must be between 1 and 4.");
      return;
    }

    if (!Number.isFinite(tvSize) || tvSize <= 0) {
      setError("TV size must be greater than zero.");
      return;
    }

    for (const accessory of form.accessories) {
      const hourlyRate = Number(accessory.hourlyRate);
      const halfHourlyRate = Number(accessory.halfHourlyRate);

      if (
        !Number.isFinite(hourlyRate) ||
        hourlyRate < 0 ||
        !Number.isFinite(halfHourlyRate) ||
        halfHourlyRate < 0
      ) {
        setError(`${accessory.name}: Please enter valid non-negative prices.`);
        return;
      }
    }

    const isOccupiedStation = editingStation?.status === "Occupied";

    if (!isOccupiedStation && !STATUS_OPTIONS.includes(form.status)) {
      setError("Please select a valid station status.");
      return;
    }

    const stationData = new FormData();

    stationData.append("stationNumber", stationNumber);
    stationData.append("name", name);
    stationData.append("platform", form.platform);
    stationData.append("hourlyRate", hourlyRate);
    stationData.append("halfHourlyRate", halfHourlyRate);
    stationData.append("halfCostPerController", halfCostPerController);
    stationData.append("fullCostPerController", fullCostPerController);
    stationData.append("controllerCount", controllerCount);
    stationData.append("tvSize", tvSize);
    stationData.append("games", JSON.stringify(form.games));
    stationData.append(
      "accessories",
      JSON.stringify(
        form.accessories.map((accessory) => ({
          name: accessory.name,
          hourlyRate: Number(accessory.hourlyRate),
          halfHourlyRate: Number(accessory.halfHourlyRate),
        })),
      ),
    );
    stationData.append("removeImage", form.removeImage);

    if (form.imageFile) {
      stationData.append("image", form.imageFile);
    } else if (form.image) {
      stationData.append("image", form.image);
    }

    if (!isOccupiedStation) {
      stationData.append("status", form.status);
    }

    setSaving(true);

    try {
      if (editingStation) {
        await updateStation(editingStation._id, stationData);
        setSuccess("Station updated successfully.");
      } else {
        await createStation(stationData);
        setSuccess("Station created successfully.");
      }

      setShowFormModal(false);
      setEditingStation(null);
      setForm(INITIAL_FORM);
      setImagePreview("");
      await loadStations();
    } catch (submitError) {
      setError(submitError.message || "Failed to save station.");
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // SOFT DELETE STATION
  // ==========================================

  const handleDeactivate = async (station) => {
    const confirmed = window.confirm(
      `Deactivate "${station.name}"? It will move to Inactive Stations and can be restored later.`,
    );

    if (!confirmed) return;

    setActionLoading(`delete-${station._id}`);
    setError("");
    setSuccess("");

    try {
      await deleteStation(station._id);

      setSuccess("Station deactivated successfully.");
      await loadStations();
    } catch (actionError) {
      setError(actionError.message || "Failed to deactivate station.");
    } finally {
      setActionLoading("");
    }
  };

  // ==========================================
  // RESTORE STATION
  // ==========================================

  const handleRestore = async (station) => {
    const confirmed = window.confirm(
      `Restore "${station.name}" to the active stations list?`,
    );

    if (!confirmed) return;

    setActionLoading(`restore-${station._id}`);
    setError("");
    setSuccess("");

    try {
      await restoreStation(station._id);

      setSuccess("Station restored successfully.");
      await loadStations();
    } catch (actionError) {
      setError(actionError.message || "Failed to restore station.");
    } finally {
      setActionLoading("");
    }
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="admin-stations-page">
      <header className="admin-stations-header">
        <div>
          <p className="admin-stations-eyebrow">GAMEZONE ADMINISTRATION</p>
          <h1>Stations Management</h1>
          <p className="admin-stations-subtitle">
            Manage gaming stations, platforms, pricing, games, and operational
            status.
          </p>
        </div>

        <button
          type="button"
          className="admin-stations-primary-button"
          onClick={openCreateModal}
        >
          <span>+</span> Add Station
        </button>
      </header>

      {/* FEEDBACK */}

      {error && !showFormModal && (
        <div className="admin-stations-feedback error">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}

      {success && (
        <div className="admin-stations-feedback success">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess("")}>
            ×
          </button>
        </div>
      )}

      {/* STATISTICS */}

      <section className="admin-stations-summary">
        <article className="admin-stations-summary-card">
          <span>Active Stations</span>
          <strong>{statistics.total}</strong>
          <small>Active station records</small>
        </article>

        <article className="admin-stations-summary-card">
          <span>Available</span>
          <strong>{statistics.available}</strong>
          <small>Ready for booking</small>
        </article>

        <article className="admin-stations-summary-card">
          <span>Occupied</span>
          <strong>{statistics.occupied}</strong>
          <small>Currently in use</small>
        </article>

        <article className="admin-stations-summary-card">
          <span>Maintenance</span>
          <strong>{statistics.maintenance}</strong>
          <small>Under maintenance</small>
        </article>

        <article className="admin-stations-summary-card">
          <span>Inactive</span>
          <strong>{statistics.inactive}</strong>
          <small>Deactivated records</small>
        </article>
      </section>

      {/* STATION LIST */}

      <section className="admin-stations-section">
        <div className="admin-stations-section-header">
          <div>
            <h2>Gaming Stations</h2>
            <p>Manage active and inactive station records.</p>
          </div>

          <button
            type="button"
            className="admin-stations-refresh-button"
            onClick={loadStations}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        {/* TABS */}

        <div className="admin-stations-tabs">
          <button
            type="button"
            className={activeTab === "active" ? "active" : ""}
            onClick={() => setActiveTab("active")}
          >
            Active Stations ({statistics.total})
          </button>

          <button
            type="button"
            className={activeTab === "inactive" ? "active" : ""}
            onClick={() => setActiveTab("inactive")}
          >
            Inactive Stations ({statistics.inactive})
          </button>
        </div>

        {/* FILTERS */}

        <div className="admin-stations-toolbar">
          <input
            type="search"
            placeholder="Search by station name, number, or game..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search stations"
          />

          <select
            value={platformFilter}
            onChange={(event) => setPlatformFilter(event.target.value)}
            aria-label="Filter stations by platform"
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
              aria-label="Filter stations by status"
            >
              <option value="all">All Statuses</option>
              {STATUS_OPTIONS.map((status) => (
                <option value={status} key={status}>
                  {status}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* STATION LIST CONTENT */}

        {loading ? (
          <div className="admin-stations-empty">
            <h3>Loading Stations</h3>
            <p>Please wait while we retrieve your stations.</p>
          </div>
        ) : filteredStations.length === 0 ? (
          <div className="admin-stations-empty">
            <h3>
              {activeTab === "active"
                ? "No Stations Found"
                : "No Inactive Stations"}
            </h3>

            <p>
              {activeTab === "active" && stations.length === 0
                ? "No stations have been created yet. Add your first station to get started."
                : "No stations match your current search or filters."}
            </p>

            {activeTab === "active" && stations.length === 0 && (
              <button
                type="button"
                className="admin-stations-primary-button"
                onClick={openCreateModal}
              >
                <span>+</span> Add Station
              </button>
            )}
          </div>
        ) : (
          <div className="admin-stations-grid">
            {filteredStations.map((station) => (
              <article
                className={`admin-stations-card ${
                  !station.isActive ? "deleted" : ""
                }`}
                key={station._id}
              >
                <div className="admin-stations-image">
                  {station.image ? (
                    <img
                      src={station.image}
                      alt={station.name}
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <span>No Station Image</span>
                  )}

                  <span
                    className={`admin-stations-status ${
                      !station.isActive
                        ? "deleted"
                        : station.status?.toLowerCase()
                    }`}
                  >
                    {!station.isActive ? "Deactivated" : station.status}
                  </span>

                  <span className="admin-stations-platform">
                    {getPlatformName(station.platform, platforms)}
                  </span>
                </div>

                <div className="admin-stations-card-content">
                  <div className="admin-stations-card-heading">
                    <div>
                      <span>STATION #{station.stationNumber}</span>
                      <h3>{station.name}</h3>
                    </div>
                  </div>

                  <div className="admin-stations-details">
                    <div>
                      <span>Platform</span>
                      <strong>
                        {getPlatformName(station.platform, platforms)}
                      </strong>
                    </div>

                    <div>
                      <span>TV Size</span>
                      <strong>{station.tvSize} inches</strong>
                    </div>

                    <div>
                      <span>Controllers</span>
                      <strong>{station.controllerCount}</strong>
                    </div>

                    <div>
                      <span>Hourly Rate</span>
                      <strong>₹{station.hourlyRate}</strong>
                    </div>

                    <div>
                      <span>Half-Hour Rate</span>
                      <strong>₹{station.halfHourlyRate}</strong>
                    </div>

                    <div>
                      <span>Games Assigned</span>
                      <strong>{station.games?.length || 0}</strong>
                    </div>
                  </div>

                  <div className="admin-stations-pricing-details">
                    <div>
                      <span>Half-hour / Controller</span>
                      <strong>₹{station.halfCostPerController ?? 0}</strong>
                    </div>

                    <div>
                      <span>Full-hour / Controller</span>
                      <strong>₹{station.fullCostPerController ?? 0}</strong>
                    </div>
                  </div>

                  <div className="admin-stations-card-group">
                    <span className="admin-stations-group-label">
                      Assigned Games
                    </span>

                    <div className="admin-stations-tags">
                      {/* {console.log(station.games)} */}
                      {station.games?.length > 0 ? (
                        station.games.map((game) => (
                          <span key={game._id || game}>
                            {game.name || "Game"}
                            {/* {typeof game === "object" && game !== null && (
                              <small>
                                {game.platforms.join(" / ")}
                              </small>
                            )} */}
                          </span>
                        ))
                      ) : (
                        <span>No games assigned</span>
                      )}
                    </div>
                  </div>

                  <div className="admin-stations-card-group">
                    <span className="admin-stations-group-label">
                      Accessories
                    </span>

                    <div className="admin-stations-tags">
                      {station.accessories?.length > 0 ? (
                        station.accessories.map((accessory) => (
                          <span key={accessory.name}>{accessory.name}</span>
                        ))
                      ) : (
                        <span>No rental accessories</span>
                      )}
                    </div>

                    {station.accessories?.length > 0 && (
                      <div className="admin-stations-pricing-details">
                        {station.accessories.map((accessory) => (
                          <div>
                            <span key={accessory.name}>{accessory.name} </span>
                            <strong>
                              ₹{accessory.halfHourlyRate} / 30 min <br />
                              <strong>₹{accessory.hourlyRate} / hour</strong>
                            </strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {station.isActive ? (
                    <>
                      <div className="admin-stations-card-actions">
                        <button
                          type="button"
                          className="admin-stations-edit-button"
                          onClick={() => openEditModal(station)}
                          disabled={Boolean(actionLoading)}
                        >
                          Edit
                        </button>
                      </div>

                      <div className="admin-stations-card-actions secondary">
                        <button
                          type="button"
                          className="admin-stations-delete-button"
                          onClick={() => handleDeactivate(station)}
                          disabled={Boolean(actionLoading)}
                        >
                          {actionLoading === `delete-${station._id}`
                            ? "Deactivating..."
                            : "Deactivate Station"}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="admin-stations-card-actions">
                      <button
                        type="button"
                        className="admin-stations-restore-button"
                        onClick={() => handleRestore(station)}
                        disabled={Boolean(actionLoading)}
                      >
                        {actionLoading === `restore-${station._id}`
                          ? "Restoring..."
                          : "Restore Station"}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* CREATE / EDIT MODAL */}

      {showFormModal && (
        <div
          className="admin-stations-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeFormModal();
            }
          }}
        >
          <div
            className="admin-stations-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-stations-form-title"
          >
            <div className="admin-stations-modal-header">
              <div>
                <p>GAMEZONE STATION MANAGEMENT</p>
                <h2 id="admin-stations-form-title">
                  {editingStation ? "Edit Station" : "Add New Station"}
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

            <form className="admin-stations-form" onSubmit={handleFormSubmit}>
              <div className="admin-stations-form-row">
                <div className="admin-stations-form-field">
                  <label htmlFor="station-number">Station Number *</label>
                  <input
                    id="station-number"
                    type="number"
                    name="stationNumber"
                    value={form.stationNumber}
                    onChange={handleInputChange}
                    min="1"
                    step="1"
                    placeholder="e.g. 1"
                    required
                  />
                </div>

                <div className="admin-stations-form-field">
                  <label htmlFor="station-name">Station Name *</label>
                  <input
                    id="station-name"
                    type="text"
                    name="name"
                    value={form.name}
                    onChange={handleInputChange}
                    placeholder="e.g. PS5 Gaming Station 1"
                    maxLength={100}
                    required
                  />
                </div>
              </div>

              <div className="admin-stations-form-row">
                <div className="admin-stations-form-field">
                  <label htmlFor="station-platform">Platform *</label>

                  <select
                    id="station-platform"
                    name="platform"
                    value={form.platform}
                    onChange={handleInputChange}
                    required
                  >
                    <option value="">Select Platform</option>

                    {platforms.map((platform) => (
                      <option key={platform._id} value={platform._id}>
                        {platform.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-stations-form-field">
                  <label htmlFor="station-tv-size">TV Size (inches) *</label>
                  <input
                    id="station-tv-size"
                    type="number"
                    name="tvSize"
                    value={form.tvSize}
                    onChange={handleInputChange}
                    min="1"
                    step="1"
                    placeholder="e.g. 55"
                    required
                  />
                </div>
              </div>

              <div className="admin-stations-form-field">
                <label>Pricing (₹) *</label>

                <div className="admin-stations-form-row">
                  <div>
                    <label htmlFor="station-hourly-rate">Hourly Rate</label>
                    <input
                      id="station-hourly-rate"
                      type="number"
                      name="hourlyRate"
                      value={form.hourlyRate}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      placeholder="e.g. 150"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="station-half-hourly-rate">
                      Half-Hourly Rate
                    </label>
                    <input
                      id="station-half-hourly-rate"
                      type="number"
                      name="halfHourlyRate"
                      value={form.halfHourlyRate}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      placeholder="e.g. 80"
                      required
                    />
                  </div>
                </div>

                <div className="admin-stations-form-row">
                  <div>
                    <label htmlFor="station-half-controller-cost">
                      Half-hour / Controller
                    </label>
                    <input
                      id="station-half-controller-cost"
                      type="number"
                      name="halfCostPerController"
                      value={form.halfCostPerController}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="station-full-controller-cost">
                      Full-hour / Controller
                    </label>
                    <input
                      id="station-full-controller-cost"
                      type="number"
                      name="fullCostPerController"
                      value={form.fullCostPerController}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="admin-stations-form-field">
                <label htmlFor="station-controller-count">
                  Controller Count *
                </label>
                <select
                  id="station-controller-count"
                  name="controllerCount"
                  value={form.controllerCount}
                  onChange={handleInputChange}
                  required
                >
                  <option value="1">1 Controller</option>
                  <option value="2">2 Controllers</option>
                  <option value="3">3 Controllers</option>
                  <option value="4">4 Controllers</option>
                </select>
              </div>

              <div className="admin-stations-form-field">
                <label>Assigned Games</label>

                {games.length === 0 ? (
                  <p className="admin-stations-form-hint">
                    No active games found. Add games before assigning them to
                    this station.
                  </p>
                ) : (
                  <div className="admin-stations-game-options">
                    {games
                      .filter((game) =>
                        getGamePlatforms(game).includes(form.platform),
                      )
                      .map((game) => (
                        <label
                          className="admin-stations-game-option"
                          key={game._id}
                        >
                          <input
                            type="checkbox"
                            checked={form.games.includes(game._id)}
                            onChange={() => handleGameChange(game._id)}
                          />

                          <span>
                            {game.name}
                            <small>
                              {getGamePlatforms(game)
                                .map((platformId) =>
                                  getPlatformName(platformId, platforms),
                                )
                                .join(" / ")}
                            </small>
                          </span>
                        </label>
                      ))}

                    {games.filter((game) =>
                      getGamePlatforms(game).includes(form.platform),
                    ).length === 0 && (
                      <p className="admin-stations-form-hint">
                        No games support{" "}
                        {getPlatformName(form.platform, platforms)}. Add
                        compatible games first.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="admin-stations-form-field">
                <label>Rental Accessories</label>

                <p className="admin-stations-form-hint">
                  Select the accessories available at this station and configure
                  their rental prices.
                </p>

                <div className="admin-stations-accessory-options">
                  {ACCESSORY_OPTIONS.map((accessoryName) => {
                    const accessory = getAccessory(
                      form.accessories,
                      accessoryName,
                    );
                    const isEnabled = Boolean(accessory);

                    return (
                      <div
                        className="admin-stations-accessory-option"
                        key={accessoryName}
                      >
                        <label>
                          <input
                            type="checkbox"
                            checked={isEnabled}
                            onChange={() =>
                              handleAccessoryChange(accessoryName)
                            }
                          />

                          <span>{accessoryName}</span>
                        </label>

                        {isEnabled && (
                          <div className="admin-stations-form-row">
                            <div>
                              <label>Half-Hourly Price (₹)</label>

                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={accessory.halfHourlyRate}
                                onChange={(event) =>
                                  handleAccessoryInputChange(
                                    accessoryName,
                                    "halfHourlyRate",
                                    event.target.value,
                                  )
                                }
                                required
                              />
                            </div>

                            <div>
                              <label>Hourly Price (₹)</label>

                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={accessory.hourlyRate}
                                onChange={(event) =>
                                  handleAccessoryInputChange(
                                    accessoryName,
                                    "hourlyRate",
                                    event.target.value,
                                  )
                                }
                                required
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="admin-stations-form-field">
                <label htmlFor="station-image">Station Image</label>

                <input
                  id="station-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                />

                <small>
                  Accepted formats: JPEG, PNG, WebP. Maximum size: 5 MB.
                </small>

                {imagePreview && (
                  <div className="admin-stations-image-preview">
                    <img src={imagePreview} alt="Station preview" />

                    <button
                      type="button"
                      onClick={() => {
                        setForm((previous) => ({
                          ...previous,
                          imageFile: null,
                          image: "",
                          removeImage: true,
                        }));

                        setImagePreview("");

                        const input = document.getElementById("station-image");

                        if (input) {
                          input.value = "";
                        }
                      }}
                      disabled={saving}
                    >
                      Remove Image
                    </button>
                  </div>
                )}
              </div>

              <div className="admin-stations-form-field">
                <label>Operational Status</label>

                {editingStation?.status === "Occupied" ? (
                  <>
                    <input type="text" value="Occupied" disabled readOnly />
                    <small>
                      This station is currently occupied by an active session.
                      Its status is managed automatically by the session system.
                    </small>
                  </>
                ) : (
                  <>
                    <select
                      name="status"
                      value={form.status}
                      onChange={handleInputChange}
                      required
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option value={status} key={status}>
                          {status}
                        </option>
                      ))}
                    </select>

                    <small>
                      Available and Maintenance can be managed here. Occupied is
                      automatically controlled by the session system. Use
                      Deactivate Station to move a station to inactive records.
                    </small>
                  </>
                )}
              </div>
              {error && (
                <div className="admin-stations-feedback error">
                  <span>{error}</span>
                  <button type="button" onClick={() => setError("")}>
                    ×
                  </button>
                </div>
              )}
              <div className="admin-stations-form-actions">
                <button
                  type="button"
                  className="admin-stations-cancel-button"
                  onClick={closeFormModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="admin-stations-primary-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingStation
                      ? "Save Changes"
                      : "Create Station"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Stations;
