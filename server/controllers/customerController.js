
import {
  getAllCustomersService,
  getCustomerByIdService,
  updateCustomerService,
} from "../services/customerService.js";

export const getAllCustomers = async (req, res) => {
  try {
    const customers = await getAllCustomersService();

    res.status(200).json({
      message: "Customers fetched successfully",
      data: customers,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const getCustomerById = async (req, res) => {
  try {
    const customer = await getCustomerByIdService(req.params.customerId);

    res.status(200).json({
      message: "Customer fetched successfully",
      data: customer,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const updateCustomer = async (req, res) => {
  try {
    const customer = await updateCustomerService(
      req.params.customerId,
      req.body
    );

    res.status(200).json({
      message: "Customer updated successfully",
      data: customer,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};
