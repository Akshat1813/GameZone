
import { apiRequest } from "./api.js";

// Prepare request body without breaking FormData.
const prepareBody = (data) => {
  return data instanceof FormData
    ? data
    : JSON.stringify(data);
};

// Get all active games
export async function getAllGames() {
  const response = await apiRequest("/games", {
    method: "GET",
  });

  if (!Array.isArray(response)) {
    throw new Error("Failed to fetch games.");
  }

  return response;
}

// Get a single game by ID
export async function getGameById(gameId) {
  const response = await apiRequest(`/games/${gameId}`, {
    method: "GET",
  });

  if (!response || !response._id) {
    throw new Error(response?.message || "Failed to fetch game.");
  }

  return response;
}

// Create a game
export async function createGame(gameData) {
  const response = await apiRequest("/games/createGame", {
    method: "POST",
    body: prepareBody(gameData),
  });

  if (!response || !response._id) {
    throw new Error(response?.message || "Failed to create game.");
  }

  return response;
}

// Update a game
export async function updateGame(gameId, gameData) {
  const response = await apiRequest(`/games/updateGame/${gameId}`, {
    method: "PUT",
    body: prepareBody(gameData),
  });

  if (!response || !response._id) {
    throw new Error(response?.message || "Failed to update game.");
  }

  return response;
}

// Soft delete a game
export async function deleteGame(gameId) {
  const response = await apiRequest(`/games/deleteGame/${gameId}`, {
    method: "DELETE",
  });

  if (!response || !response.message) {
    throw new Error(response?.message || "Failed to delete game.");
  }

  return response;
}

// Get all deleted games
export async function getDeletedGames() {
  const response = await apiRequest("/games/admin/deleted", {
    method: "GET",
  });

  if (!Array.isArray(response)) {
    throw new Error("Failed to fetch deleted games.");
  }

  return response;
}

// Restore a deleted game
export async function restoreGame(gameId) {
  const response = await apiRequest(`/games/restore/${gameId}`, {
    method: "PATCH",
  });

  if (!response || !response._id) {
    throw new Error(response?.message || "Failed to restore game.");
  }

  return response;
}
