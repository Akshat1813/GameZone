import { apiRequest } from "./api.js";

// ==========================================
// FOOD CATEGORY API
// ==========================================
const prepareBody = (data) =>
  data instanceof FormData ? data : JSON.stringify(data);

// Get active food categories (public/customer)
export async function getFoodCategories() {
  const response = await apiRequest("/food-categories");

  if (Array.isArray(response)) {
    return response;
  }

  if (Array.isArray(response.data)) {
    return response.data;
  }

  if (Array.isArray(response.categories)) {
    return response.categories;
  }

  throw new Error("Unexpected response while loading food categories.");
}

// Get all food categories (admin)
export async function getAllFoodCategories() {
  const response = await apiRequest("/food-categories/admin/all", {
    method: "GET",
  });

  if (!response?.success || !Array.isArray(response.data)) {
    throw new Error(response?.message || "Failed to fetch food categories.");
  }

  return response.data;
}

// Get a single food category by ID (admin)
export async function getFoodCategoryById(categoryId) {
  if (!categoryId) {
    throw new Error("A food category ID is required.");
  }

  const response = await apiRequest(`/food-categories/${categoryId}`, {
    method: "GET",
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to fetch the food category.");
  }

  return response.data;
}

// Create a food category (admin)
export async function createFoodCategory(categoryData) {
  const categoryName =
    categoryData instanceof FormData
      ? categoryData.get("name")
      : categoryData?.name;

  if (!categoryName?.trim()) {
    throw new Error("Food category name is required.");
  }

  const response = await apiRequest("/food-categories", {
    method: "POST",
    body: prepareBody(categoryData),
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to create food category.");
  }

  return response.data;
}

// Update a food category (admin)

export async function updateFoodCategory(categoryId, categoryData) {
  if (!categoryId) {
    throw new Error("A food category ID is required.");
  }

  if (
    !categoryData ||
    typeof categoryData !== "object" ||
    Array.isArray(categoryData)
  ) {
    throw new Error("Category update data is required.");
  }

  const hasUpdateData =
    categoryData instanceof FormData
      ? Array.from(categoryData.keys()).length > 0
      : Object.keys(categoryData).length > 0;

  if (!hasUpdateData) {
    throw new Error("Category update data is required.");
  }

  const response = await apiRequest(`/food-categories/${categoryId}`, {
    method: "PATCH",
    body: prepareBody(categoryData),
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to update food category.");
  }

  return response.data;
}

// Deactivate a food category (admin)
export async function deleteFoodCategory(categoryId) {
  if (!categoryId) {
    throw new Error("A food category ID is required.");
  }

  const response = await apiRequest(`/food-categories/${categoryId}`, {
    method: "DELETE",
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to deactivate food category.");
  }

  return response.data;
}

// ==========================================
// FOOD MENU API
// ==========================================

// Get all non-deleted food menu items (admin)
export async function getAllFoodMenuItems() {
  const response = await apiRequest("/food-menu-items/admin/all", {
    method: "GET",
  });

  if (!response?.success || !Array.isArray(response.data)) {
    throw new Error(response?.message || "Failed to fetch food menu items.");
  }

  return response.data;
}

// Get customer-facing food menu
export async function getFoodMenuItems() {
  const response = await apiRequest("/food-menu-items");

  if (Array.isArray(response)) {
    return response;
  }

  if (Array.isArray(response.data)) {
    return response.data;
  }

  if (Array.isArray(response.menuItems)) {
    return response.menuItems;
  }

  throw new Error("Unexpected response while loading food menu items.");
}

// Get a single food menu item (admin)
export async function getFoodMenuItemById(itemId) {
  if (!itemId) {
    throw new Error("A food menu item ID is required.");
  }

  const response = await apiRequest(`/food-menu-items/${itemId}`, {
    method: "GET",
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to fetch the food menu item.");
  }

  return response.data;
}

function getFoodMenuItemField(itemData, field) {
  if (itemData instanceof FormData) {
    return itemData.get(field);
  }

  return itemData?.[field];
}

// Create a food menu item (admin)
// Create a food menu item (admin)
export async function createFoodMenuItem(itemData) {
  const name = getFoodMenuItemField(itemData, "name");
  const category = getFoodMenuItemField(itemData, "category");
  const price = getFoodMenuItemField(itemData, "price");

  if (!name?.trim()) {
    throw new Error("Food item name is required.");
  }

  if (!category) {
    throw new Error("A food category is required.");
  }

  if (
    price === undefined ||
    price === null ||
    price === "" ||
    !Number.isFinite(Number(price)) ||
    Number(price) < 0
  ) {
    throw new Error("Please provide a valid food item price.");
  }

  const response = await apiRequest("/food-menu-items", {
    method: "POST",
    body: itemData instanceof FormData ? itemData : JSON.stringify(itemData),
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to create food menu item.");
  }

  return response.data;
}

// Update a food menu item (admin)
// Update a food menu item (admin)
export async function updateFoodMenuItem(itemId, itemData) {
  if (!itemId) {
    throw new Error("A food menu item ID is required.");
  }

  const isFormData = itemData instanceof FormData;

  if (
    !itemData ||
    typeof itemData !== "object" ||
    (!isFormData && Array.isArray(itemData)) ||
    (isFormData
      ? [...itemData.entries()].length === 0
      : Object.keys(itemData).length === 0)
  ) {
    throw new Error("Food menu item update data is required.");
  }

  const response = await apiRequest(`/food-menu-items/${itemId}`, {
    method: "PATCH",
    body: isFormData ? itemData : JSON.stringify(itemData),
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to update food menu item.");
  }

  return response.data;
}

// Soft-delete a food menu item (admin)
export async function deleteFoodMenuItem(itemId) {
  if (!itemId) {
    throw new Error("A food menu item ID is required.");
  }

  const response = await apiRequest(`/food-menu-items/${itemId}`, {
    method: "DELETE",
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to delete food menu item.");
  }

  return response.data;
}

// Restore a deleted food menu item (admin)
export async function restoreFoodMenuItem(itemId) {
  if (!itemId) {
    throw new Error("A food menu item ID is required.");
  }

  const response = await apiRequest(`/food-menu-items/${itemId}/restore`, {
    method: "PATCH",
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to restore food menu item.");
  }

  return response.data;
}

// Restock a food menu item (admin)
export async function restockFoodMenuItem(itemId, quantity) {
  if (!itemId) {
    throw new Error("A food menu item ID is required.");
  }

  if (!Number.isInteger(Number(quantity)) || Number(quantity) <= 0) {
    throw new Error("Restock quantity must be a positive integer.");
  }

  const response = await apiRequest(`/food-menu-items/${itemId}/restock`, {
    method: "PATCH",
    body: JSON.stringify({ quantity: Number(quantity) }),
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to restock food menu item.");
  }

  return response.data;
}

// Get low-stock food menu items (admin)
export async function getLowStockFoodMenuItems() {
  const response = await apiRequest("/food-menu-items/admin/low-stock", {
    method: "GET",
  });

  if (!response?.success || !Array.isArray(response.data)) {
    throw new Error(
      response?.message || "Failed to fetch low-stock food menu items.",
    );
  }

  return response.data;
}

// Get deleted food menu items (admin)
export async function getDeletedFoodMenuItems() {
  const response = await apiRequest("/food-menu-items/admin/deleted", {
    method: "GET",
  });

  if (!response?.success || !Array.isArray(response.data)) {
    throw new Error(
      response?.message || "Failed to fetch deleted food menu items.",
    );
  }

  return response.data;
}

// ==========================================
// FOOD ORDER API
// ==========================================

// Create a food order
export async function createFoodOrder({ sessionId, items, notes = "" }) {
  if (!sessionId) {
    throw new Error("An active gaming session is required to order food.");
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Your cart is empty.");
  }

  const payload = {
    sessionId,
    items: items.map((item) => ({
      menuItemId: item.menuItemId,
      quantity: item.quantity,
    })),
    notes: notes.trim(),
  };

  const response = await apiRequest("/food-orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  if (!response?.success || !response?.data) {
    throw new Error(response?.message || "Unable to place your food order.");
  }

  return response.data;
}

// Get current customer's food orders
export const getMyFoodOrders = async () => {
  const response = await apiRequest("/food-orders/my-orders", {
    method: "GET",
  });

  if (!response.success || !Array.isArray(response.data)) {
    throw new Error(response.message || "Failed to fetch your food orders.");
  }

  return response.data;
};

// Get all food orders (admin)
export async function getAllFoodOrders(status = "") {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";

  const response = await apiRequest(`/food-orders/admin/all${query}`, {
    method: "GET",
  });

  if (!response?.success || !Array.isArray(response.data)) {
    throw new Error(response?.message || "Failed to fetch food orders.");
  }

  return response.data;
}

// Accept a food order (admin)
export async function acceptFoodOrder(orderId) {
  if (!orderId) {
    throw new Error("A food order ID is required.");
  }

  const response = await apiRequest(`/food-orders/${orderId}/accept`, {
    method: "PATCH",
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to accept the food order.");
  }

  return response.data;
}

// Update food order status (admin)
export async function updateFoodOrderStatus(orderId, status) {
  if (!orderId || !status) {
    throw new Error("An order ID and new status are required.");
  }

  const response = await apiRequest(`/food-orders/${orderId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });

  if (!response?.success || !response.data) {
    throw new Error(
      response?.message || "Failed to update the food order status.",
    );
  }

  return response.data;
}

// Cancel a food order
export async function cancelFoodOrder(orderId) {
  if (!orderId) {
    throw new Error("A food order ID is required.");
  }

  const response = await apiRequest(`/food-orders/${orderId}/cancel`, {
    method: "PATCH",
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to cancel the food order.");
  }

  return response.data;
}

// Confirm a food order refund (admin)
export async function confirmFoodOrderRefund(orderId) {
  if (!orderId) {
    throw new Error("A food order ID is required.");
  }

  const response = await apiRequest(`/food-orders/${orderId}/confirm-refund`, {
    method: "PATCH",
  });

  if (!response?.success || !response.data) {
    throw new Error(
      response?.message || "Failed to confirm the food order refund.",
    );
  }

  return response.data;
}

// ==========================================
// FOOD CASHFREE PAYMENT API
// ==========================================

// Create a Cashfree payment order for food checkout
export async function createFoodCashfreeOrder({
  sessionId,
  items,
  notes = "",
}) {
  if (!sessionId) {
    throw new Error("An active gaming session is required.");
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Your cart is empty.");
  }

  const response = await apiRequest("/food-payments/cashfree/order", {
    method: "POST",
    body: JSON.stringify({
      sessionId,
      items: items.map((item) => ({
        menuItemId: item.menuItemId,
        quantity: item.quantity,
      })),
      notes: notes.trim(),
    }),
  });

  if (!response?.success || !response?.data?.paymentSessionId) {
    throw new Error(
      response?.message || "Unable to start Cashfree food payment.",
    );
  }

  return response.data;
}

// Verify a Cashfree food payment
export async function verifyFoodCashfreePayment(orderId) {
  if (!orderId) {
    throw new Error("A Cashfree order ID is required.");
  }

  const response = await apiRequest(
    `/food-payments/cashfree/${encodeURIComponent(orderId)}/verify`,
    {
      method: "POST",
    },
  );

  if (!response?.success) {
    throw new Error(response?.message || "Unable to verify the food payment.");
  }

  return response;
}
