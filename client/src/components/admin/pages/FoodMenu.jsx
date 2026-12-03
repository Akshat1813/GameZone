import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getAllFoodCategories,
  getAllFoodMenuItems,
  getDeletedFoodMenuItems,
  createFoodMenuItem,
  updateFoodMenuItem,
  deleteFoodMenuItem,
  restoreFoodMenuItem,
  restockFoodMenuItem,
} from "../../../api/foodApi.js";

import "./FoodMenu.css";

const INITIAL_FORM = {
  name: "",
  description: "",
  category: "",
  price: "",
  image: "",
  imageFile: null,
  removeImage: false,
  stockQuantity: "0",
  lowStockThreshold: "5",
  isAvailable: true,
};

function getCategoryName(category) {
  if (!category) return "Uncategorized";
  return typeof category === "object" ? category.name : "Uncategorized";
}

function getCategoryId(category) {
  if (!category) return "";
  return typeof category === "object" ? category._id : category;
}

function getItemStatus(item) {
  if (item.stockQuantity <= 0) {
    return { label: "Out of Stock", className: "out-of-stock" };
  }

  if (!item.isAvailable) {
    return { label: "Unavailable", className: "unavailable" };
  }

  if (item.stockQuantity <= item.lowStockThreshold) {
    return { label: "Low Stock", className: "low-stock" };
  }

  return { label: "Available", className: "available" };
}

function FoodMenu() {
  const [items, setItems] = useState([]);
  const [deletedItems, setDeletedItems] = useState([]);
  const [categories, setCategories] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("active");

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);

  const [restockItem, setRestockItem] = useState(null);
  const [restockQuantity, setRestockQuantity] = useState("");
  const [imagePreview, setImagePreview] = useState("");

  const loadFoodMenu = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [menuResponse, categoryResponse, deletedResponse] =
        await Promise.all([
          getAllFoodMenuItems(),
          getAllFoodCategories(),
          getDeletedFoodMenuItems(),
        ]);

      setItems(menuResponse);
      setCategories(categoryResponse);
      setDeletedItems(deletedResponse);
    } catch (loadError) {
      setError(loadError.message || "Failed to load food menu.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFoodMenu();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadFoodMenu]);

  useEffect(() => {
    return () => {
      if (imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const activeCategories = useMemo(
    () => categories.filter((category) => category.isActive),
    [categories],
  );

  const statistics = useMemo(() => {
    const available = items.filter(
      (item) => item.isAvailable && item.stockQuantity > 0,
    ).length;

    const unavailable = items.filter((item) => !item.isAvailable).length;

    const lowStock = items.filter(
      (item) =>
        item.stockQuantity > 0 && item.stockQuantity <= item.lowStockThreshold,
    ).length;

    const outOfStock = items.filter((item) => item.stockQuantity <= 0).length;

    return {
      total: items.length,
      available,
      unavailable,
      lowStock,
      outOfStock,
      deleted: deletedItems.length,
    };
  }, [items, deletedItems]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const searchValue = search.trim().toLowerCase();

      const matchesSearch =
        !searchValue ||
        item.name?.toLowerCase().includes(searchValue) ||
        item.description?.toLowerCase().includes(searchValue) ||
        getCategoryName(item.category).toLowerCase().includes(searchValue);

      const matchesCategory =
        categoryFilter === "all" ||
        getCategoryId(item.category) === categoryFilter;

      let matchesStatus = true;

      if (statusFilter === "available") {
        matchesStatus = item.isAvailable && item.stockQuantity > 0;
      } else if (statusFilter === "unavailable") {
        matchesStatus = !item.isAvailable;
      } else if (statusFilter === "low-stock") {
        matchesStatus =
          item.stockQuantity > 0 &&
          item.stockQuantity <= item.lowStockThreshold;
      } else if (statusFilter === "out-of-stock") {
        matchesStatus = item.stockQuantity <= 0;
      }

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [items, search, categoryFilter, statusFilter]);

  const filteredDeletedItems = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return deletedItems.filter((item) => {
      const matchesSearch =
        !searchValue ||
        item.name?.toLowerCase().includes(searchValue) ||
        item.description?.toLowerCase().includes(searchValue) ||
        getCategoryName(item.category).toLowerCase().includes(searchValue);

      const matchesCategory =
        categoryFilter === "all" ||
        getCategoryId(item.category) === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [deletedItems, search, categoryFilter]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm(INITIAL_FORM);
    setImagePreview("");
    setError("");
    setShowFormModal(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);

    setForm({
      name: item.name || "",
      description: item.description || "",
      category: getCategoryId(item.category),
      price: String(item.price ?? ""),
      image: item.image || "",
      imageFile: null,
      removeImage: false,
      stockQuantity: String(item.stockQuantity ?? 0),
      lowStockThreshold: String(item.lowStockThreshold ?? 5),
      isAvailable: Boolean(item.isAvailable),
    });

    setImagePreview(item.image || "");
    setError("");
    setShowFormModal(true);
  };

  const closeFormModal = () => {
    if (saving) return;

    setShowFormModal(false);
    setEditingItem(null);
    setForm(INITIAL_FORM);
    setImagePreview("");
  };

  const handleInputChange = (event) => {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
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

  const handleFormSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const price = Number(form.price);
    const stockQuantity = Number(form.stockQuantity);
    const lowStockThreshold = Number(form.lowStockThreshold);

    if (!form.name.trim()) {
      setError("Food item name is required.");
      return;
    }

    if (!form.category) {
      setError("Please select a food category.");
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      setError("Please enter a valid price.");
      return;
    }

    if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
      setError("Stock quantity must be a non-negative integer.");
      return;
    }

    if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0) {
      setError("Low stock threshold must be a non-negative integer.");
      return;
    }

    const itemData = new FormData();

    itemData.append("name", form.name.trim());
    itemData.append("description", form.description.trim());
    itemData.append("category", form.category);
    itemData.append("price", price);
    itemData.append("stockQuantity", stockQuantity);
    itemData.append("lowStockThreshold", lowStockThreshold);
    itemData.append("isAvailable", form.isAvailable);
    itemData.append("removeImage", form.removeImage);

    if (form.imageFile) {
      itemData.append("image", form.imageFile);
    } else if (form.image && !form.removeImage) {
      itemData.append("image", form.image);
    }

    setSaving(true);

    try {
      if (editingItem) {
        await updateFoodMenuItem(editingItem._id, itemData);
        setSuccess("Food menu item updated successfully.");
      } else {
        await createFoodMenuItem(itemData);
        setSuccess("Food menu item created successfully.");
      }

      setShowFormModal(false);
      setEditingItem(null);
      setForm(INITIAL_FORM);
      setImagePreview("");
      await loadFoodMenu();
    } catch (submitError) {
      setError(submitError.message || "Failed to save food menu item.");
    } finally {
      setSaving(false);
    }
  };

  const handleAvailabilityToggle = async (item) => {
    const actionId = `availability-${item._id}`;

    setActionLoading(actionId);
    setError("");
    setSuccess("");

    try {
      await updateFoodMenuItem(item._id, {
        isAvailable: !item.isAvailable,
      });

      setSuccess(
        `Item ${item.isAvailable ? "marked unavailable" : "marked available"} successfully.`,
      );

      await loadFoodMenu();
    } catch (actionError) {
      setError(actionError.message || "Failed to update item availability.");
    } finally {
      setActionLoading("");
    }
  };

  const handleDelete = async (item) => {
    const confirmed = window.confirm(
      `Move "${item.name}" to Deleted Items? You can restore it later.`,
    );

    if (!confirmed) return;

    setActionLoading(`delete-${item._id}`);
    setError("");
    setSuccess("");

    try {
      await deleteFoodMenuItem(item._id);
      setSuccess("Food menu item moved to Deleted Items.");
      await loadFoodMenu();
    } catch (actionError) {
      setError(actionError.message || "Failed to delete food menu item.");
    } finally {
      setActionLoading("");
    }
  };

  const openRestockModal = (item) => {
    setRestockItem(item);
    setRestockQuantity("");
    setError("");
  };

  const closeRestockModal = () => {
    if (actionLoading) return;

    setRestockItem(null);
    setRestockQuantity("");
  };

  const handleRestock = async (event) => {
    event.preventDefault();

    const quantity = Number(restockQuantity);

    if (!Number.isInteger(quantity) || quantity <= 0) {
      setError("Restock quantity must be a positive integer.");
      return;
    }

    setActionLoading(`restock-${restockItem._id}`);
    setError("");
    setSuccess("");

    try {
      await restockFoodMenuItem(restockItem._id, quantity);

      setSuccess(`${restockItem.name} restocked successfully.`);
      setRestockItem(null);
      setRestockQuantity("");

      await loadFoodMenu();
    } catch (actionError) {
      setError(actionError.message || "Failed to restock item.");
    } finally {
      setActionLoading("");
    }
  };

  const handleRestore = async (item) => {
    const confirmed = window.confirm(
      `Restore "${item.name}" to the active food menu?`,
    );

    if (!confirmed) return;

    setActionLoading(`restore-${item._id}`);
    setError("");
    setSuccess("");

    try {
      await restoreFoodMenuItem(item._id);
      setSuccess("Food menu item restored successfully.");
      await loadFoodMenu();
    } catch (actionError) {
      setError(actionError.message || "Failed to restore food menu item.");
    } finally {
      setActionLoading("");
    }
  };

  return (
    <div className="food-menu-page">
      <header className="food-menu-header">
        <div>
          <p className="food-menu-eyebrow">GAMEZONE ADMINISTRATION</p>
          <h1>Food Menu</h1>
          <p className="food-menu-subtitle">
            Manage food items, pricing, availability, and inventory.
          </p>
        </div>

        <button
          type="button"
          className="food-menu-primary-button"
          onClick={openCreateModal}
          disabled={activeCategories.length === 0}
        >
          <span>+</span> Add Food Item
        </button>
      </header>

      {error && !showFormModal && !restockItem && (
        <div className="food-menu-feedback error">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}

      {success && (
        <div className="food-menu-feedback success">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess("")}>
            ×
          </button>
        </div>
      )}

      {activeCategories.length === 0 && !loading && (
        <div className="food-menu-feedback error">
          Create and activate at least one food category before adding menu
          items.
        </div>
      )}

      <section className="food-menu-summary">
        <article className="food-menu-summary-card">
          <span>Total Menu Items</span>
          <strong>{statistics.total}</strong>
          <small>Active menu records</small>
        </article>

        <article className="food-menu-summary-card">
          <span>Available</span>
          <strong>{statistics.available}</strong>
          <small>Ready to order</small>
        </article>

        <article className="food-menu-summary-card">
          <span>Unavailable</span>
          <strong>{statistics.unavailable}</strong>
          <small>Manually disabled</small>
        </article>

        <article className="food-menu-summary-card">
          <span>Low Stock</span>
          <strong>{statistics.lowStock}</strong>
          <small>At or below stock threshold</small>
        </article>

        <article className="food-menu-summary-card">
          <span>Out of Stock</span>
          <strong>{statistics.outOfStock}</strong>
          <small>Inventory exhausted</small>
        </article>
      </section>

      <section className="food-menu-section">
        <div className="food-menu-section-header">
          <div>
            <h2>Menu Inventory</h2>
            <p>Manage your active and deleted food menu items.</p>
          </div>

          <button
            type="button"
            className="food-menu-refresh-button"
            onClick={loadFoodMenu}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        <div className="food-menu-tabs">
          <button
            type="button"
            className={activeTab === "active" ? "active" : ""}
            onClick={() => setActiveTab("active")}
          >
            Active Menu ({statistics.total})
          </button>

          <button
            type="button"
            className={activeTab === "deleted" ? "active" : ""}
            onClick={() => setActiveTab("deleted")}
          >
            Deleted Items ({statistics.deleted})
          </button>
        </div>

        <div className="food-menu-toolbar">
          <input
            type="search"
            placeholder="Search food items..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="all">All Categories</option>
            {categories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </select>

          {activeTab === "active" && (
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
              <option value="low-stock">Low Stock</option>
              <option value="out-of-stock">Out of Stock</option>
            </select>
          )}
        </div>

        {loading ? (
          <div className="food-menu-empty">
            <h3>Loading Food Menu</h3>
            <p>Please wait while we retrieve your menu items.</p>
          </div>
        ) : activeTab === "active" ? (
          filteredItems.length === 0 ? (
            <div className="food-menu-empty">
              <h3>No Food Items Found</h3>
              <p>
                {items.length === 0
                  ? "Your food menu is empty. Add your first food item to get started."
                  : "No items match your current search or filters."}
              </p>

              {items.length === 0 && (
                <button
                  type="button"
                  className="food-menu-primary-button"
                  onClick={openCreateModal}
                  disabled={activeCategories.length === 0}
                >
                  <span>+</span> Add Food Item
                </button>
              )}
            </div>
          ) : (
            <div className="food-menu-grid">
              {filteredItems.map((item) => {
                const status = getItemStatus(item);
                // const itemLoading = actionLoading.includes(item._id);

                return (
                  <article className="food-menu-card" key={item._id}>
                    <div className="food-menu-image">
                      {item.image ? (
                        <img src={item.image} alt={item.name} />
                      ) : (
                        <span>No Image Available</span>
                      )}

                      <span className={`food-menu-status ${status.className}`}>
                        {status.label}
                      </span>
                    </div>

                    <div className="food-menu-card-content">
                      <div className="food-menu-card-heading">
                        <h3>{item.name}</h3>
                        <strong>₹{Number(item.price).toFixed(2)}</strong>
                      </div>

                      <p className="food-menu-category">
                        {getCategoryName(item.category)}
                      </p>

                      <p className="food-menu-description">
                        {item.description || "No description provided."}
                      </p>

                      <div className="food-menu-stock">
                        <div>
                          <span>Current Stock</span>
                          <strong>{item.stockQuantity}</strong>
                        </div>

                        <div>
                          <span>Low Stock At</span>
                          <strong>{item.lowStockThreshold}</strong>
                        </div>
                      </div>

                      {item.stockQuantity <= item.lowStockThreshold && (
                        <p className="food-menu-stock-warning">
                          {item.stockQuantity <= 0
                            ? "This item is out of stock."
                            : "Stock is running low. Consider restocking."}
                        </p>
                      )}

                      <div className="food-menu-card-actions">
                        <button
                          type="button"
                          className="food-menu-edit-button"
                          onClick={() => openEditModal(item)}
                          disabled={Boolean(actionLoading)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="food-menu-restock-button"
                          onClick={() => openRestockModal(item)}
                          disabled={Boolean(actionLoading)}
                        >
                          Restock
                        </button>
                      </div>

                      <div className="food-menu-card-actions secondary">
                        <button
                          type="button"
                          className={`food-menu-toggle-button ${
                            item.isAvailable ? "deactivate" : "activate"
                          }`}
                          onClick={() => handleAvailabilityToggle(item)}
                          disabled={Boolean(actionLoading)}
                        >
                          {actionLoading === `availability-${item._id}`
                            ? "Updating..."
                            : item.isAvailable
                              ? "Disable"
                              : "Enable"}
                        </button>

                        <button
                          type="button"
                          className="food-menu-delete-button"
                          onClick={() => handleDelete(item)}
                          disabled={Boolean(actionLoading)}
                        >
                          {actionLoading === `delete-${item._id}`
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : filteredDeletedItems.length === 0 ? (
          <div className="food-menu-empty">
            <h3>No Deleted Items</h3>
            <p>Deleted food menu items will appear here.</p>
          </div>
        ) : (
          <div className="food-menu-grid">
            {filteredDeletedItems.map((item) => (
              <article className="food-menu-card deleted" key={item._id}>
                <div className="food-menu-image">
                  {item.image ? (
                    <img src={item.image} alt={item.name} />
                  ) : (
                    <span>No Image Available</span>
                  )}

                  <span className="food-menu-status deleted">Deleted</span>
                </div>

                <div className="food-menu-card-content">
                  <div className="food-menu-card-heading">
                    <h3>{item.name}</h3>
                    <strong>₹{Number(item.price).toFixed(2)}</strong>
                  </div>

                  <p className="food-menu-category">
                    {getCategoryName(item.category)}
                  </p>

                  <p className="food-menu-description">
                    {item.description || "No description provided."}
                  </p>

                  <div className="food-menu-stock">
                    <div>
                      <span>Last Recorded Stock</span>
                      <strong>{item.stockQuantity}</strong>
                    </div>
                  </div>

                  <div className="food-menu-card-actions">
                    <button
                      type="button"
                      className="food-menu-restore-button"
                      onClick={() => handleRestore(item)}
                      disabled={Boolean(actionLoading)}
                    >
                      {actionLoading === `restore-${item._id}`
                        ? "Restoring..."
                        : "Restore Item"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {showFormModal && (
        <div
          className="food-menu-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeFormModal();
          }}
        >
          <div className="food-menu-modal">
            <div className="food-menu-modal-header">
              <div>
                <p>GAMEZONE INVENTORY</p>
                <h2>{editingItem ? "Edit Food Item" : "Add Food Item"}</h2>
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
            {error && (
              <div className="food-menu-feedback error">
                <span>{error}</span>
                <button type="button" onClick={() => setError("")}>
                  ×
                </button>
              </div>
            )}
            <form className="food-menu-form" onSubmit={handleFormSubmit}>
              <div className="food-menu-form-field">
                <label htmlFor="food-name">Food Item Name *</label>
                <input
                  id="food-name"
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleInputChange}
                  placeholder="e.g. Classic Veg Burger"
                  maxLength={100}
                  required
                />
              </div>

              <div className="food-menu-form-field">
                <label htmlFor="food-category">Category *</label>
                <select
                  id="food-category"
                  name="category"
                  value={form.category}
                  onChange={handleInputChange}
                  required
                >
                  <option value="">Select a category</option>
                  {activeCategories.map((category) => (
                    <option key={category._id} value={category._id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="food-menu-form-row">
                <div className="food-menu-form-field">
                  <label htmlFor="food-price">Price (₹) *</label>
                  <input
                    id="food-price"
                    type="number"
                    name="price"
                    value={form.price}
                    onChange={handleInputChange}
                    placeholder="e.g. 149"
                    min="0"
                    step="0.01"
                    required
                  />
                </div>

                <div className="food-menu-form-field">
                  <label htmlFor="food-threshold">Low Stock Threshold</label>
                  <input
                    id="food-threshold"
                    type="number"
                    name="lowStockThreshold"
                    value={form.lowStockThreshold}
                    onChange={handleInputChange}
                    min="0"
                    step="1"
                    required
                  />
                </div>
              </div>

              <div className="food-menu-form-field">
                <label htmlFor="food-stock">
                  {editingItem
                    ? "Current Stock Quantity"
                    : "Initial Stock Quantity"}
                </label>

                <input
                  id="food-stock"
                  type="number"
                  name="stockQuantity"
                  value={form.stockQuantity}
                  onChange={handleInputChange}
                  min="0"
                  step="1"
                  required
                />

                {editingItem && (
                  <small>
                    You can directly set the current stock quantity here.
                  </small>
                )}
              </div>

              <div className="food-menu-form-field">
                <label htmlFor="food-image">Food Item Image</label>

                <input
                  id="food-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  disabled={saving}
                />

                <small>
                  Accepted formats: JPEG, PNG, WebP. Maximum size: 5 MB.
                </small>

                {imagePreview && (
                  <div className="food-menu-image-preview">
                    <img src={imagePreview} alt="Food item preview" />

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

                        const input = document.getElementById("food-image");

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

              <div className="food-menu-form-field">
                <label htmlFor="food-description">Description</label>
                <textarea
                  id="food-description"
                  name="description"
                  value={form.description}
                  onChange={handleInputChange}
                  placeholder="Describe this food item..."
                  maxLength={500}
                  rows={4}
                />
              </div>

              <label className="food-menu-availability-field">
                <input
                  type="checkbox"
                  name="isAvailable"
                  checked={form.isAvailable}
                  onChange={handleInputChange}
                />
                <span>Item is available for ordering</span>
              </label>

              <div className="food-menu-form-actions">
                <button
                  type="button"
                  className="food-menu-cancel-button"
                  onClick={closeFormModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="food-menu-primary-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingItem
                      ? "Save Changes"
                      : "Create Food Item"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {restockItem && (
        <div
          className="food-menu-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeRestockModal();
          }}
        >
          <div className="food-menu-modal restock">
            <div className="food-menu-modal-header">
              <div>
                <p>INVENTORY MANAGEMENT</p>
                <h2>Restock Item</h2>
              </div>
              {error && (
                <div className="food-menu-feedback error">
                  <span>{error}</span>
                  <button type="button" onClick={() => setError("")}>
                    ×
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={closeRestockModal}
                disabled={Boolean(actionLoading)}
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form className="food-menu-form" onSubmit={handleRestock}>
              <div className="food-menu-current-stock">
                <strong>{restockItem.name}</strong>
                <span>Current stock: {restockItem.stockQuantity}</span>
              </div>

              <div className="food-menu-form-field">
                <label htmlFor="restock-quantity">Additional Quantity *</label>
                <input
                  id="restock-quantity"
                  type="number"
                  min="1"
                  step="1"
                  value={restockQuantity}
                  onChange={(event) => setRestockQuantity(event.target.value)}
                  placeholder="Enter quantity to add"
                  required
                />
              </div>

              <div className="food-menu-form-actions">
                <button
                  type="button"
                  className="food-menu-cancel-button"
                  onClick={closeRestockModal}
                  disabled={Boolean(actionLoading)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="food-menu-primary-button"
                  disabled={Boolean(actionLoading)}
                >
                  {actionLoading ? "Restocking..." : "Confirm Restock"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default FoodMenu;
