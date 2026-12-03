import express from "express";

import {
  createFoodOrder,
  getMyFoodOrders,
  getAllFoodOrders,
  getFoodOrderById,
  acceptFoodOrder,
  updateFoodOrderStatus,
  cancelFoodOrder,
  confirmFoodOrderRefund,
} from "../controllers/foodOrderController.js";

import { auth } from "../middlewares/authMiddleware.js";
import { adminOnly } from "../middlewares/adminMiddleware.js";

import {
  createFoodOrderValidator,
  foodOrderIdValidator,
  updateFoodOrderStatusValidator,
  cancelFoodOrderValidator,
} from "../validators/foodOrderValidator.js";

import validate from "../middlewares/validationMiddleware.js";

const router = express.Router();

// All routes below require authentication.
router.use(auth);

// Customer: place a food order during their active session.
router.post("/", createFoodOrderValidator, validate, createFoodOrder);

// Customer: view their own orders.
router.get("/my-orders", getMyFoodOrders);

// Admin: view all food orders, optionally filtered by status.
router.get("/admin/all", adminOnly, getAllFoodOrders);

// Admin: accept an order and deduct its stock.
router.patch(
  "/:orderId/accept",
  adminOnly,
  foodOrderIdValidator,
  validate,
  acceptFoodOrder,
);

// Admin: advance an accepted order through its preparation workflow.
router.patch(
  "/:orderId/status",
  adminOnly,
  updateFoodOrderStatusValidator,
  validate,
  updateFoodOrderStatus,
);

// Customer or admin: cancel an order that is still Placed.
router.patch(
  "/:orderId/cancel",
  cancelFoodOrderValidator,
  validate,
  cancelFoodOrder,
);

// Admin: confirm that a cancelled food order refund has actually been returned.
router.patch(
  "/:orderId/confirm-refund",
  adminOnly,
  foodOrderIdValidator,
  validate,
  confirmFoodOrderRefund,
);

// Customer can view their own order; admin can view any order.
router.get("/:orderId", foodOrderIdValidator, validate, getFoodOrderById);

export default router;
