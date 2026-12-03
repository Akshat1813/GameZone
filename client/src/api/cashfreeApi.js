import { apiRequest } from "./api.js";

export const createCashfreeOrder = async (bookingData) =>
  apiRequest("/payments/cashfree/order", {
    method: "POST",
    body: JSON.stringify(bookingData),
  });

export const verifyCashfreePayment = async (orderId) => {
  return apiRequest(
    `/payments/cashfree/${encodeURIComponent(orderId)}/verify`,
    {
      method: "POST",
    },
  );
};

export const cancelCashfreePayment = async (orderId) =>
  apiRequest(`/payments/cashfree/${encodeURIComponent(orderId)}/cancel`, {
    method: "POST",
  });
