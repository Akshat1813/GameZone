
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getAllFoodCategories,
  createFoodCategory,
  updateFoodCategory,
  deleteFoodCategory,
} from "../../../api/foodApi.js";
import "./FoodCategories.css";

const initialFormData = {
  name: "",
  description: "",
  sortOrder: 0,
};

function FoodCategories() {
  const [categories, setCategories] = useState([]);
  const [formData, setFormData] = useState(initialFormData);

  const [selectedImage, setSelectedImage] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [editingCategory, setEditingCategory] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // ==========================================
  // IMAGE PREVIEW
  // ==========================================

const selectedImagePreview = useMemo(() => {
  if (!selectedImage) return "";

  return URL.createObjectURL(selectedImage);
}, [selectedImage]);

useEffect(() => {
  return () => {
    if (selectedImagePreview) {
      URL.revokeObjectURL(selectedImagePreview);
    }
  };
}, [selectedImagePreview]);

const imagePreview =
  selectedImagePreview ||
  (!removeImage ? editingCategory?.image : "");

  // ==========================================
  // FETCH CATEGORIES
  // ==========================================

  const loadCategories = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAllFoodCategories();
      setCategories(data);
    } catch (err) {
      setError(err.message || "Failed to load food categories.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCategories();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadCategories]);

  // ==========================================
  // CATEGORY STATISTICS
  // ==========================================

  const totalCategories = categories.length;

  const activeCategories = categories.filter(
    (category) => category.isActive,
  ).length;

  const inactiveCategories = totalCategories - activeCategories;

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredCategories = useMemo(() => {
    return categories.filter((category) => {
      const search = searchTerm.trim().toLowerCase();

      const matchesSearch =
        !search ||
        category.name?.toLowerCase().includes(search) ||
        category.description?.toLowerCase().includes(search) ||
        category.slug?.toLowerCase().includes(search);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && category.isActive) ||
        (statusFilter === "inactive" && !category.isActive);

      return matchesSearch && matchesStatus;
    });
  }, [categories, searchTerm, statusFilter]);

  // ==========================================
  // FORM HANDLERS
  // ==========================================

  const handleInputChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPEG, PNG, and WebP images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setError("");
    setSelectedImage(file);
    setRemoveImage(false);
  };

  const resetImageState = () => {
  setSelectedImage(null);
  setRemoveImage(false);
};

  const openCreateForm = () => {
    setEditingCategory(null);
    setFormData(initialFormData);
    resetImageState();
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const openEditForm = (category) => {
    setEditingCategory(category);

    setFormData({
      name: category.name || "",
      description: category.description || "",
      sortOrder: category.sortOrder ?? 0,
    });

    resetImageState();
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingCategory(null);
    setFormData(initialFormData);
    resetImageState();
  };

  const handleRemoveImage = () => {
    setSelectedImage(null);
    setRemoveImage(true);
  };

  // ==========================================
  // CREATE / UPDATE CATEGORY
  // ==========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    const trimmedName = formData.name.trim();

    if (!trimmedName) {
      setError("Please enter a category name.");
      return;
    }

    const sortOrder = Number(formData.sortOrder);

    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      setError("Sort order must be a non-negative whole number.");
      return;
    }

    const categoryData = new FormData();

    categoryData.append("name", trimmedName);
    categoryData.append(
      "description",
      formData.description.trim(),
    );
    categoryData.append("sortOrder", String(sortOrder));

    if (selectedImage) {
      categoryData.append("image", selectedImage);
    }

    if (removeImage && editingCategory) {
      categoryData.append("removeImage", "true");
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      if (editingCategory) {
        await updateFoodCategory(
          editingCategory._id,
          categoryData,
        );

        setSuccess("Food category updated successfully.");
      } else {
        await createFoodCategory(categoryData);

        setSuccess("Food category created successfully.");
      }

      setShowForm(false);
      setEditingCategory(null);
      setFormData(initialFormData);
      resetImageState();

      await loadCategories();
    } catch (err) {
      setError(err.message || "Unable to save food category.");
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // ACTIVATE / DEACTIVATE CATEGORY
  // ==========================================

  const handleToggleStatus = async (category) => {
    const isCurrentlyActive = category.isActive;

    if (
      isCurrentlyActive &&
      !window.confirm(
        `Are you sure you want to deactivate "${category.name}"?`,
      )
    ) {
      return;
    }

    try {
      setActionLoading(category._id);
      setError("");
      setSuccess("");

      if (isCurrentlyActive) {
        await deleteFoodCategory(category._id);
        setSuccess("Food category deactivated successfully.");
      } else {
        await updateFoodCategory(category._id, {
          isActive: true,
        });

        setSuccess("Food category activated successfully.");
      }

      await loadCategories();
    } catch (err) {
      setError(err.message || "Unable to update category status.");
    } finally {
      setActionLoading("");
    }
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="food-categories-page">
      <div className="food-categories-header">
        <div>
          <p className="food-categories-eyebrow">
            MENU MANAGEMENT
          </p>

          <h1>Food Categories</h1>

          <p className="food-categories-subtitle">
            Organize and manage the categories available on your food menu.
          </p>
        </div>

        <button
          type="button"
          className="food-categories-primary-button"
          onClick={openCreateForm}
        >
          <span>+</span> Add Category
        </button>
      </div>

      {/* FEEDBACK */}

      {error && (
        <div className="food-categories-feedback error">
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
        <div className="food-categories-feedback success">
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

      <section className="food-categories-summary">
        <div className="food-category-summary-card">
          <span>Total Categories</span>
          <strong>{totalCategories}</strong>
          <small>All registered categories</small>
        </div>

        <div className="food-category-summary-card">
          <span>Active Categories</span>
          <strong>{activeCategories}</strong>
          <small>Visible to customers</small>
        </div>

        <div className="food-category-summary-card">
          <span>Inactive Categories</span>
          <strong>{inactiveCategories}</strong>
          <small>Currently unavailable</small>
        </div>
      </section>

      {/* CATEGORY LIST */}

      <section className="food-categories-section">
        <div className="food-categories-section-header">
          <div>
            <h2>All Categories</h2>
            <p>
              Manage your food menu categories and their visibility.
            </p>
          </div>

          <button
            type="button"
            className="food-categories-refresh-button"
            onClick={loadCategories}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        {/* FILTERS */}

        <div className="food-categories-toolbar">
          <input
            type="search"
            placeholder="Search by category name or description..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            aria-label="Search food categories"
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter categories by status"
          >
            <option value="all">All Categories</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {/* LOADING */}

        {loading ? (
          <div className="food-categories-empty">
            Loading food categories...
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="food-categories-empty">
            <h3>
              {categories.length === 0
                ? "No categories found"
                : "No matching categories"}
            </h3>

            <p>
              {categories.length === 0
                ? "Create your first food category to get started."
                : "Try changing your search or status filter."}
            </p>

            {categories.length === 0 && (
              <button
                type="button"
                className="food-categories-primary-button"
                onClick={openCreateForm}
              >
                Add First Category
              </button>
            )}
          </div>
        ) : (
          <div className="food-categories-grid">
            {filteredCategories.map((category) => (
              <article
                className="food-category-card"
                key={category._id}
              >
                <div className="food-category-image">
                  {category.image ? (
                    <img
                      src={category.image}
                      alt={category.name}
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <span>No Image</span>
                  )}

                  <span
                    className={`food-category-status ${
                      category.isActive ? "active" : "inactive"
                    }`}
                  >
                    {category.isActive ? "Active" : "Inactive"}
                  </span>
                </div>

                <div className="food-category-card-content">
                  <div className="food-category-card-heading">
                    <h3>{category.name}</h3>
                    <span>#{category.sortOrder ?? 0}</span>
                  </div>

                  <p className="food-category-description">
                    {category.description ||
                      "No description provided."}
                  </p>

                  <div className="food-category-card-actions">
                    <button
                      type="button"
                      className="food-category-edit-button"
                      onClick={() => openEditForm(category)}
                      disabled={actionLoading === category._id}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className={`food-category-toggle-button ${
                        category.isActive
                          ? "deactivate"
                          : "activate"
                      }`}
                      onClick={() => handleToggleStatus(category)}
                      disabled={actionLoading === category._id}
                    >
                      {actionLoading === category._id
                        ? "Please wait..."
                        : category.isActive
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
          className="food-category-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeForm();
            }
          }}
        >
          <div
            className="food-category-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="food-category-form-title"
          >
            <div className="food-category-modal-header">
              <div>
                <p>MENU MANAGEMENT</p>
                <h2 id="food-category-form-title">
                  {editingCategory
                    ? "Edit Category"
                    : "Create Category"}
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

            <form
              className="food-category-form"
              onSubmit={handleSubmit}
            >
              <div className="food-category-form-field">
                <label htmlFor="category-name">
                  Category Name *
                </label>

                <input
                  id="category-name"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="e.g. Burgers, Beverages, Snacks"
                  maxLength={50}
                  required
                />

                <small>
                  Maximum 50 characters.
                </small>
              </div>

              <div className="food-category-form-field">
                <label htmlFor="category-description">
                  Description
                </label>

                <textarea
                  id="category-description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Describe this food category..."
                  maxLength={500}
                  rows={4}
                />

                <small>
                  {formData.description.length}/500 characters.
                </small>
              </div>

              {/* CATEGORY IMAGE */}

              <div className="food-category-form-field">
                <label htmlFor="category-image">
                  Category Image
                </label>

                {imagePreview && (
                  <div className="food-category-image-preview">
                    <img
                      src={imagePreview}
                      alt="Category preview"
                    />
                  </div>
                )}

                <input
                  id="category-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  disabled={saving}
                />

                <small>
                  JPEG, PNG or WebP. Maximum file size: 5 MB.
                </small>

                {selectedImage && (
                  <p className="food-category-selected-image">
                    Selected: {selectedImage.name}
                  </p>
                )}

                {imagePreview && (
                  <button
                    type="button"
                    className="food-category-remove-image-button"
                    onClick={handleRemoveImage}
                    disabled={saving}
                  >
                    Remove Image
                  </button>
                )}

                {removeImage && !selectedImage && (
                  <p className="food-category-image-removed">
                    Image will be removed when you save.
                  </p>
                )}
              </div>

              <div className="food-category-form-field">
                <label htmlFor="category-sort-order">
                  Sort Order
                </label>

                <input
                  id="category-sort-order"
                  type="number"
                  name="sortOrder"
                  value={formData.sortOrder}
                  onChange={handleInputChange}
                  min="0"
                  step="1"
                />

                <small>
                  Lower numbers appear first.
                </small>
              </div>

              {error && (
                <div className="food-categories-feedback error">
                  {error}
                </div>
              )}

              <div className="food-category-form-actions">
                <button
                  type="button"
                  className="food-category-cancel-button"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="food-categories-primary-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingCategory
                      ? "Save Changes"
                      : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default FoodCategories;
