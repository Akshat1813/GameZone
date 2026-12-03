import { body, param } from "express-validator";

export const createFoodMenuItemValidator = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Food item name is required")
    .bail()
    .isLength({ max: 100 })
    .withMessage("Food item name cannot exceed 100 characters"),

  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string")
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description cannot exceed 500 characters"),

  body("category")
    .notEmpty()
    .withMessage("Food category is required")
    .bail()
    .isMongoId()
    .withMessage("Invalid food category ID"),

  body("price")
    .notEmpty()
    .withMessage("Food item price is required")
    .bail()
    .isFloat({ min: 0 })
    .withMessage("Price must be a non-negative number")
    .toFloat(),

  body("image")
    .optional()
    .isString()
    .withMessage("Image must be a string")
    .bail()
    .trim(),

  body("stockQuantity")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Stock quantity must be a non-negative integer")
    .toInt(),

  body("lowStockThreshold")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Low-stock threshold must be a non-negative integer")
    .toInt(),

  body("isAvailable")
    .optional()
    .isBoolean()
    .withMessage("Availability must be true or false")
    .toBoolean(),
];

export const updateFoodMenuItemValidator = [
  param("itemId").isMongoId().withMessage("Invalid food menu item ID"),

  body("name")
    .optional()
    .isString()
    .withMessage("Food item name must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Food item name cannot be empty")
    .bail()
    .isLength({ max: 100 })
    .withMessage("Food item name cannot exceed 100 characters"),

  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string")
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description cannot exceed 500 characters"),

  body("category")
    .optional()
    .isMongoId()
    .withMessage("Invalid food category ID"),

  body("price")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Price must be a non-negative number")
    .toFloat(),

  body("image")
    .optional()
    .isString()
    .withMessage("Image must be a string")
    .bail()
    .trim(),

  body("stockQuantity")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Stock quantity must be a non-negative integer")
    .toInt(),

  body("lowStockThreshold")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Low-stock threshold must be a non-negative integer")
    .toInt(),

  body("isAvailable")
    .optional()
    .isBoolean()
    .withMessage("Availability must be true or false")
    .toBoolean(),
];

export const foodMenuItemIdValidator = [
  param("itemId").isMongoId().withMessage("Invalid food menu item ID"),
];
