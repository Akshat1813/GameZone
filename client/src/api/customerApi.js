
import { apiRequest } from "./api.js";

export async function getAllCustomers() {
  const response = await apiRequest("/customers");

  return response.data || [];
}

export async function getCustomerById(customerId) {
  const response = await apiRequest(`/customers/${customerId}`);

  if (!response.data) {
    throw new Error(response.message || "Unable to fetch customer details.");
  }

  return response.data;
}

export async function updateCustomer(customerId, customerData) {
  const response = await apiRequest(`/customers/${customerId}`, {
    method: "PUT",
    body: JSON.stringify(customerData),
  });

  if (!response.data) {
    throw new Error(response.message || "Unable to update customer details.");
  }

  return response.data;
}
