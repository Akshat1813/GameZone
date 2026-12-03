
import {
  createFoodOrderService,
  getMyFoodOrdersService,
  getAllFoodOrdersService,
  getFoodOrderByIdService,
  acceptFoodOrderService,
  updateFoodOrderStatusService,
  cancelFoodOrderService,
  confirmFoodOrderRefundService,
} from "../services/foodOrderService.js";

const handleError = (res, error) => {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A conflicting record already exists",
    });
  }

  return res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode
      ? error.message
      : "Internal server error",
  });
};

// Customer: place a food order
export const createFoodOrder = async (req, res) => {
  try {
    const order = await createFoodOrderService(
      req.body,
      req.user._id,
    );

    return res.status(201).json({
      success: true,
      message: "Food order placed successfully",
      data: order,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Customer: get their order history
export const getMyFoodOrders = async (req, res) => {
  try {
    const orders = await getMyFoodOrdersService(req.user._id);

    return res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Admin: get all orders, optionally filtered by status
export const getAllFoodOrders = async (req, res) => {
  try {
    const { status } = req.query;

    const allowedStatuses = [
      "Placed",
      "Accepted",
      "Preparing",
      "Ready",
      "Delivered",
      "Cancelled",
    ];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status filter",
      });
    }

    const orders = await getAllFoodOrdersService({ status });

    return res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Customer or admin: get one order
export const getFoodOrderById = async (req, res) => {
  try {
    const isAdmin = req.user.role === "admin";

    const order = await getFoodOrderByIdService(
      req.params.orderId,
      req.user._id,
      isAdmin,
    );

    return res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Admin: accept order and deduct stock
export const acceptFoodOrder = async (req, res) => {
  try {
    const order = await acceptFoodOrderService(
      req.params.orderId,
      req.user._id,
    );

    return res.status(200).json({
      success: true,
      message: "Food order accepted and stock updated",
      data: order,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Admin: advance order to Preparing, Ready, or Delivered
export const updateFoodOrderStatus = async (req, res) => {
  try {
    const order = await updateFoodOrderStatusService(
      req.params.orderId,
      req.body.status,
    );

    return res.status(200).json({
      success: true,
      message: "Food order status updated successfully",
      data: order,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Customer or admin: cancel a placed order
export const cancelFoodOrder = async (req, res) => {
  try {
    const isAdmin = req.user.role === "admin";

    const order = await cancelFoodOrderService(
      req.params.orderId,
      req.user._id,
      isAdmin,
    );

    return res.status(200).json({
      success: true,
      message: "Food order cancelled successfully",
      data: order,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Admin: confirm that a food order refund has actually been returned
export const confirmFoodOrderRefund = async (req, res) => {
  try {
    const order = await confirmFoodOrderRefundService(
      req.params.orderId,
      req.user._id,
    );

    return res.status(200).json({
      success: true,
      message: "Food order refund confirmed successfully",
      data: order,
    });
  } catch (error) {
    return handleError(res, error);
  }
};