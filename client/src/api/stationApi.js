
import { apiRequest } from "./api.js";

// Get all active stations (public)
export async function getAllStations() {
  const response = await apiRequest("/stations", {
    method: "GET",
  });

  if (Array.isArray(response)) {
    return response;
  }

  if (
    response &&
    typeof response.message === "string" &&
    response.message === "No stations found"
  ) {
    return [];
  }

  throw new Error(response?.message || "Failed to fetch stations.");
}

// Get all stations for admin (active and inactive)
export async function getAllStationsAdmin() {
  const response = await apiRequest("/stations/admin/all", {
    method: "GET",
  });

  if (Array.isArray(response)) {
    return response;
  }

  throw new Error(response?.message || "Failed to fetch stations.");
}

// Get a station by ID
export async function getStationById(stationId) {
  return await apiRequest(`/stations/${stationId}`, {
    method: "GET",
  });
}


function getStationRequestBody(stationData) {
  if (stationData instanceof FormData) {
    return stationData;
  }

  return JSON.stringify(stationData);
}

// Create a station
export async function createStation(stationData) {
  return await apiRequest("/stations", {
    method: "POST",
    body: getStationRequestBody(stationData),
  });
}

// Update a station
export async function updateStation(stationId, stationData) {
  return await apiRequest(`/stations/${stationId}`, {
    method: "PUT",
    body: getStationRequestBody(stationData),
  });
}


// Soft-delete a station
export async function deleteStation(stationId) {
  return await apiRequest(`/stations/${stationId}`, {
    method: "DELETE",
  });
}

// Restore an inactive station
export async function restoreStation(stationId) {
  return await apiRequest(`/stations/restore/${stationId}`, {
    method: "PATCH",
  });
}
