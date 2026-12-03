
import { apiRequest } from "./api.js";

// ==========================================
// PLATFORM API
// ==========================================

// Get active platforms (public/customer)
export async function getPlatforms() {
  const response = await apiRequest("/platforms");

  if (Array.isArray(response)) {
    return response;
  }

  throw new Error("Unexpected response while loading platforms.");
}

// Get all platforms, including inactive (admin)
export async function getAllPlatforms() {
  const response = await apiRequest("/platforms/admin/all", {
    method: "GET",
  });

  if (!response?.success || !Array.isArray(response.data)) {
    throw new Error(response?.message || "Failed to fetch platforms.");
  }

  return response.data;
}

// Get a single platform by ID (admin)
export async function getPlatformById(platformId) {
  if (!platformId) {
    throw new Error("A platform ID is required.");
  }

  const response = await apiRequest(`/platforms/${platformId}`, {
    method: "GET",
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to fetch the platform.");
  }

  return response.data;
}

// Create a platform (admin)

export async function createPlatform(platformData) {
  if (!platformData?.name?.trim()) {
    throw new Error("Platform name is required.");
  }

  const response = await apiRequest("/platforms", {
    method: "POST",
    body: JSON.stringify({
      name: platformData.name.trim(),
      image: platformData.image?.trim() || "",
    }),
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to create platform.");
  }

  return response.data;
}

// Update a platform (admin)
export async function updatePlatform(platformId, platformData) {
  if (!platformId) {
    throw new Error("A platform ID is required.");
  }

  if (
    !platformData ||
    typeof platformData !== "object" ||
    Array.isArray(platformData) ||
    Object.keys(platformData).length === 0
  ) {
    throw new Error("Platform update data is required.");
  }

  const response = await apiRequest(`/platforms/${platformId}`, {
    method: "PATCH",
    body: JSON.stringify(platformData),
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to update platform.");
  }

  return response.data;
}

// Deactivate a platform (admin)
export async function deletePlatform(platformId) {
  if (!platformId) {
    throw new Error("A platform ID is required.");
  }

  const response = await apiRequest(`/platforms/${platformId}`, {
    method: "DELETE",
  });

  if (!response?.success || !response.data) {
    throw new Error(response?.message || "Failed to deactivate platform.");
  }

  return response.data;
}
