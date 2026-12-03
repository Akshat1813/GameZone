
import { apiRequest } from "./api.js";

export async function loginUser(credentials) {
  const response = await apiRequest("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });

  if (!response.success || !response.token || !response.user) {
    throw new Error(response.message || "Unable to log in.");
  }

  localStorage.setItem("token", response.token);

  return response.user;
}

export async function registerUser(userData) {
  const response = await apiRequest("/auth/register", {
    method: "POST",
    body: JSON.stringify(userData),
  });

  if (!response.success || !response.token || !response.user) {
    throw new Error(response.message || "Unable to create your account.");
  }

  localStorage.setItem("token", response.token);

  return response.user;
}

export async function getCurrentUser() {
  const response = await apiRequest("/auth/me");

  // Your getUserService response may be a user directly or
  // an object containing the user under a "user" or "data" property.
  return response.user || response.data || response;
}

export function logoutUser() {
  localStorage.removeItem("token");
}

export async function updateCurrentUser(userData) {
  const response = await apiRequest("/auth/me", {
    method: "PUT",
    body: JSON.stringify(userData),
  });

  return response.user || response.data || response;
}

export async function uploadProfilePicture(imageFile) {
  const formData = new FormData();
  formData.append("profilePicture", imageFile);

  const response = await apiRequest("/auth/me/profile-picture", {
    method: "POST",
    body: formData,
  });

  return response.user || response.data || response;
}

export async function changeCurrentPassword(passwordData) {
  return await apiRequest("/auth/me/change-password", {
    method: "PUT",
    body: JSON.stringify(passwordData),
  });
}