
import { apiRequest } from "./api.js";

// Send a message to the authenticated GameZone AI assistant.
export const sendAIMessage = async (message, conversationId) => {
  const response = await apiRequest("/ai/chat", {
    method: "POST",
    body: JSON.stringify({ message, conversationId }),
  });

  return response.data;
};

// Prepare a short-lived confirmation token for a Pay at Lounge booking.
export const prepareAIBookingConfirmation = async () => {
  const response = await apiRequest(
    "/ai/booking/prepare-confirmation",
    {
      method: "POST",
    },
  );

  return response.data;
};

// Confirm a booking using the server-issued confirmation token.
export const confirmAIBooking = async (confirmationToken) => {
  const response = await apiRequest("/ai/booking/confirm", {
    method: "POST",
    body: JSON.stringify({ confirmationToken }),
  });

  return response.data;
};
