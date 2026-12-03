import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getAllPlatforms,
  createPlatform,
  updatePlatform,
  deletePlatform,
} from "../../../api/platformApi.js";

import "./Platforms.css";

const initialFormData = {
  name: "",
  image: "",
};

// ==========================================
// PLATFORM IMAGE WITH FALLBACK
// ==========================================

function PlatformImage({ image, name }) {
  const [failedImage, setFailedImage] = useState("");

  if (!image || failedImage === image) {
    return <img
      src="https://img.magnific.com/premium-psd/png-game-icon-neon-purple-pink_53876-196116.jpg?semt=ais_hybrid&w=740&q=80"
      alt={`${name} logo`}
    />;
  }

  return (
    <img
      src={image}
      alt={`${name} logo`}
      onError={() => setFailedImage(image)}
    />
  );
}

function Platforms() {
  const [platforms, setPlatforms] = useState([]);
  const [formData, setFormData] = useState(initialFormData);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [editingPlatform, setEditingPlatform] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [previewFailed, setPreviewFailed] = useState(false);

  // ==========================================
  // FETCH PLATFORMS
  // ==========================================

  const loadPlatforms = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAllPlatforms();
      setPlatforms(data);
    } catch (err) {
      setError(err.message || "Failed to load platforms.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPlatforms();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadPlatforms]);

  // ==========================================
  // PLATFORM STATISTICS
  // ==========================================

  const totalPlatforms = platforms.length;

  const activePlatforms = platforms.filter(
    (platform) => platform.isActive,
  ).length;

  const inactivePlatforms = totalPlatforms - activePlatforms;

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredPlatforms = useMemo(() => {
    return platforms.filter((platform) => {
      const search = searchTerm.trim().toLowerCase();

      const matchesSearch =
        !search || platform.name?.toLowerCase().includes(search);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && platform.isActive) ||
        (statusFilter === "inactive" && !platform.isActive);

      return matchesSearch && matchesStatus;
    });
  }, [platforms, searchTerm, statusFilter]);

  // ==========================================
  // FORM HANDLERS
  // ==========================================

  const handleInputChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    if (name === "image") {
      setPreviewFailed(false);
    }
  };

  const openCreateForm = () => {
    setEditingPlatform(null);
    setFormData(initialFormData);
    setPreviewFailed(false);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const openEditForm = (platform) => {
    setEditingPlatform(platform);

    setFormData({
      name: platform.name || "",
      image: platform.image || "",
    });

    setPreviewFailed(false);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingPlatform(null);
    setFormData(initialFormData);
    setPreviewFailed(false);
  };

  // ==========================================
  // CREATE / UPDATE PLATFORM
  // ==========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    const trimmedName = formData.name.trim();
    const trimmedImage = formData.image.trim();

    if (!trimmedName) {
      setError("Please enter a platform name.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const platformData = {
        name: trimmedName,
        image: trimmedImage,
      };

      if (editingPlatform) {
        await updatePlatform(editingPlatform._id, platformData);

        setSuccess("Platform updated successfully.");
      } else {
        await createPlatform(platformData);

        setSuccess("Platform created successfully.");
      }

      setShowForm(false);
      setEditingPlatform(null);
      setFormData(initialFormData);
      setPreviewFailed(false);

      await loadPlatforms();
    } catch (err) {
      setError(err.message || "Unable to save platform.");
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // ACTIVATE / DEACTIVATE PLATFORM
  // ==========================================

  const handleToggleStatus = async (platform) => {
    const isCurrentlyActive = platform.isActive;

    if (
      isCurrentlyActive &&
      !window.confirm(`Are you sure you want to deactivate "${platform.name}"?`)
    ) {
      return;
    }

    try {
      setActionLoading(platform._id);
      setError("");
      setSuccess("");

      if (isCurrentlyActive) {
        await deletePlatform(platform._id);
        setSuccess("Platform deactivated successfully.");
      } else {
        await updatePlatform(platform._id, {
          isActive: true,
        });

        setSuccess("Platform activated successfully.");
      }

      await loadPlatforms();
    } catch (err) {
      setError(err.message || "Unable to update platform status.");
    } finally {
      setActionLoading("");
    }
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="platforms-page">
      <div className="platforms-header">
        <div>
          <p className="platforms-eyebrow">SYSTEM MANAGEMENT</p>

          <h1>Platforms</h1>

          <p className="platforms-subtitle">
            Manage the gaming platforms available across your lounge.
          </p>
        </div>

        <button
          type="button"
          className="platforms-primary-button"
          onClick={openCreateForm}
        >
          <span>+</span> Add Platform
        </button>
      </div>

      {/* FEEDBACK */}

      {error && (
        <div className="platforms-feedback error">
          {error}

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div className="platforms-feedback success">
          {success}

          <button
            type="button"
            onClick={() => setSuccess("")}
            aria-label="Dismiss success message"
          >
            ×
          </button>
        </div>
      )}

      {/* SUMMARY */}

      <section className="platforms-summary">
        <div className="platform-summary-card">
          <span>Total Platforms</span>
          <strong>{totalPlatforms}</strong>
          <small>All registered platforms</small>
        </div>

        <div className="platform-summary-card">
          <span>Active Platforms</span>
          <strong>{activePlatforms}</strong>
          <small>Available for management and booking</small>
        </div>

        <div className="platform-summary-card">
          <span>Inactive Platforms</span>
          <strong>{inactivePlatforms}</strong>
          <small>Currently unavailable</small>
        </div>
      </section>

      {/* PLATFORM LIST */}

      <section className="platforms-section">
        <div className="platforms-section-header">
          <div>
            <h2>All Platforms</h2>

            <p>Add, rename, activate, or deactivate gaming platforms.</p>
          </div>

          <button
            type="button"
            className="platforms-refresh-button"
            onClick={loadPlatforms}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        {/* FILTERS */}

        <div className="platforms-toolbar">
          <input
            type="search"
            placeholder="Search platforms..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            aria-label="Search platforms"
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter platforms by status"
          >
            <option value="all">All Platforms</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {/* LOADING / EMPTY / PLATFORM LIST */}

        {loading ? (
          <div className="platforms-empty">Loading platforms...</div>
        ) : filteredPlatforms.length === 0 ? (
          <div className="platforms-empty">
            <h3>
              {platforms.length === 0
                ? "No platforms found"
                : "No matching platforms"}
            </h3>

            <p>
              {platforms.length === 0
                ? "Add your first gaming platform to get started."
                : "Try changing your search or status filter."}
            </p>

            {platforms.length === 0 && (
              <button
                type="button"
                className="platforms-primary-button"
                onClick={openCreateForm}
              >
                Add First Platform
              </button>
            )}
          </div>
        ) : (
          <div className="platforms-grid">
            {filteredPlatforms.map((platform) => (
              <article className="platform-card" key={platform._id}>
                <div className="platform-card-content">
                  <div className="platform-card-heading">
                    <div className="platform-icon">
                      <PlatformImage
                        image={platform.image}
                        name={platform.name}
                      />
                    </div>

                    <span
                      className={`platform-status ${
                        platform.isActive ? "active" : "inactive"
                      }`}
                    >
                      {platform.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <h3>{platform.name}</h3>

                  <p>
                    {platform.isActive
                      ? "Available for games and stations."
                      : "This platform is currently unavailable."}
                  </p>

                  <div className="platform-card-actions">
                    <button
                      type="button"
                      className="platform-edit-button"
                      onClick={() => openEditForm(platform)}
                      disabled={actionLoading === platform._id}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className={`platform-toggle-button ${
                        platform.isActive ? "deactivate" : "activate"
                      }`}
                      onClick={() => handleToggleStatus(platform)}
                      disabled={actionLoading === platform._id}
                    >
                      {actionLoading === platform._id
                        ? "Please wait..."
                        : platform.isActive
                          ? "Deactivate"
                          : "Activate"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* CREATE / EDIT FORM */}

      {showForm && (
        <div
          className="platform-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeForm();
            }
          }}
        >
          <div
            className="platform-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="platform-form-title"
          >
            <div className="platform-modal-header">
              <div>
                <p>SYSTEM MANAGEMENT</p>

                <h2 id="platform-form-title">
                  {editingPlatform ? "Edit Platform" : "Create Platform"}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close form"
              >
                ×
              </button>
            </div>

            <form className="platform-form" onSubmit={handleSubmit}>
              <div className="platform-form-field">
                <label htmlFor="platform-name">Platform Name *</label>

                <input
                  id="platform-name"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="e.g. PS4, PS5, Xbox"
                  maxLength={50}
                  required
                />

                <small>Maximum 50 characters.</small>
              </div>

              <div className="platform-form-field">
                <label htmlFor="platform-image">Platform Logo Image URL</label>

                <input
                  id="platform-image"
                  type="url"
                  name="image"
                  value={formData.image}
                  onChange={handleInputChange}
                  placeholder="https://example.com/platform-logo.png"
                  maxLength={2048}
                />

                <small>
                  Optional. Provide a direct HTTP or HTTPS image URL. Leave
                  empty to use the default icon.
                </small>
              </div>

              <div className="platform-image-preview">
                <span>Image Preview</span>

                <div className="platform-image-preview-box">
                  {formData.image.trim() && !previewFailed ? (
                    <img
                      src={formData.image.trim()}
                      alt="Platform logo preview"
                      onError={() => setPreviewFailed(true)}
                      onLoad={() => setPreviewFailed(false)}
                    />
                  ) : (
                    <span>
                      {previewFailed
                        ? "Image could not be loaded"
                        : "🎮 No image selected"}
                    </span>
                  )}
                </div>
              </div>

              {error && <div className="platforms-feedback error">{error}</div>}

              <div className="platform-form-actions">
                <button
                  type="button"
                  className="platform-cancel-button"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="platforms-primary-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingPlatform
                      ? "Save Changes"
                      : "Create Platform"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Platforms;
