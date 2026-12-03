
import { apiRequest } from "./api.js";

// Get current customer's gaming sessions
export async function getMySessions() {
  const response = await apiRequest("/sessions/mysessions");

  if (!response || !Array.isArray(response.data)) {
    throw new Error("Unable to retrieve your gaming sessions.");
  }

  return response.data;
}

// Get all gaming sessions (admin)
export async function getAllSessions() {
  const response = await apiRequest("/sessions", {
    method: "GET",
  });

  if (!response?.data || !Array.isArray(response.data)) {
    throw new Error(
      response?.message || "Failed to fetch gaming sessions.",
    );
  }

  return response.data;
}

// Get a particular session by ID
export async function getSessionById(sessionId) {
  const response = await apiRequest(`/sessions/${sessionId}`, {
    method: "GET",
  });

  if (!response?.data) {
    throw new Error(
      response?.message || "Failed to fetch session details.",
    );
  }

  return response.data;
}

// Collect pending booking or extension payment
export async function updateSessionPayment(
  sessionId,
  paymentType,
  paymentMethod,
) {
  return await apiRequest(`/sessions/${sessionId}/payment`, {
    method: "PATCH",
    body: JSON.stringify({
      paymentType,
      paymentMethod,
    }),
  });
}

// Verify start OTP
export async function verifySessionStart(sessionId, startOtp) {
  return await apiRequest(`/sessions/${sessionId}/start`, {
    method: "PATCH",
    body: JSON.stringify({ startOtp }),
  });
}

// Extend an active session
export async function extendSession(sessionId, additionalDuration) {
  return await apiRequest(`/sessions/${sessionId}/extend`, {
    method: "PATCH",
    body: JSON.stringify({ additionalDuration }),
  });
}

// Verify end OTP
export async function verifySessionEnd(sessionId, endOtp) {
  return await apiRequest(`/sessions/${sessionId}/end`, {
    method: "PATCH",
    body: JSON.stringify({ endOtp }),
  });
}

// Cancel a booking or active session
export async function cancelSession(sessionId, cancellationReason) {
  return await apiRequest(`/sessions/${sessionId}/cancel`, {
    method: "PATCH",
    body: JSON.stringify({ cancellationReason }),
  });
}

// Mark a pending booking as No Show
export async function markSessionNoShow(sessionId) {
  return await apiRequest(`/sessions/${sessionId}/no-show`, {
    method: "PATCH",
  });
}

// Regenerate start or end OTP
export async function regenerateSessionOtp(sessionId, otpType) {
  return await apiRequest(`/sessions/${sessionId}/regenerate-otp`, {
    method: "POST",
    body: JSON.stringify({ otpType }),
  });
}

// Reschedule customer's booking
export async function rescheduleMyBooking(sessionId, scheduledDate) {
  return await apiRequest(`/sessions/${sessionId}/reschedule`, {
    method: "PATCH",
    body: JSON.stringify({ scheduledDate }),
  });
}

// Cancel customer's booking
export async function cancelMyBooking(sessionId) {
  return await apiRequest(`/sessions/${sessionId}/cancel-booking`, {
    method: "PATCH",
  });
}
