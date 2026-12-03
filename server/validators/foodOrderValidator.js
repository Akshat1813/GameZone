
import { body, param } from "express-validator";

export const createFoodOrderValidator = [
  body("sessionId")
    .notEmpty()
    .withMessage("Session ID is required")
    .bail()
    .isMongoId()
    .withMessage("Invalid session ID"),

  body("items")
    .isArray({ min: 1 })
    .withMessage("An order must contain at least one item"),

  body("items.*.menuItemId")
    .notEmpty()
    .withMessage("Menu item ID is required")
    .bail()
    .isMongoId()
    .withMessage("Invalid menu item ID"),

  body("items.*.quantity")
    .notEmpty()
    .withMessage("Item quantity is required")
    .bail()
    .isInt({ min: 1, max: 50 })
    .withMessage("Quantity must be a whole number between 1 and 50")
    .toInt(),

  body("notes")
    .optional()
    .isString()
    .withMessage("Order notes must be a string")
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Order notes cannot exceed 500 characters"),
];

export const foodOrderIdValidator = [
  param("orderId")
    .isMongoId()
    .withMessage("Invalid food order ID"),
];

export const updateFoodOrderStatusValidator = [
  param("orderId")
    .isMongoId()
    .withMessage("Invalid food order ID"),

  body("status")
    .notEmpty()
    .withMessage("Order status is required")
    .bail()
    .isIn(["Accepted", "Preparing", "Ready", "Delivered", "Cancelled"])
    .withMessage("Invalid food order status"),
];

export const cancelFoodOrderValidator = [
  param("orderId")
    .isMongoId()
    .withMessage("Invalid food order ID"),
];
