
import { body, param } from "express-validator";

export const createFoodCategoryValidator = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Food category name is required")
    .bail()
    .isLength({ max: 50 })
    .withMessage("Food category name must not exceed 50 characters"),

  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string")
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description must not exceed 500 characters"),

  body("sortOrder")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Sort order must be a non-negative integer")
    .toInt(),

  body("isActive")
    .optional()
    .isBoolean()
    .withMessage("isActive must be a boolean value")
    .toBoolean(),
];

export const updateFoodCategoryValidator = [
  param("categoryId")
    .isMongoId()
    .withMessage("Invalid food category ID"),

  body("name")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Food category name cannot be empty")
    .bail()
    .isLength({ max: 50 })
    .withMessage("Food category name must not exceed 50 characters"),

  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string")
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description must not exceed 500 characters"),

  body("sortOrder")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Sort order must be a non-negative integer")
    .toInt(),

  body("isActive")
    .optional()
    .isBoolean()
    .withMessage("isActive must be a boolean value")
    .toBoolean(),
];

export const foodCategoryIdValidator = [
  param("categoryId")
    .isMongoId()
    .withMessage("Invalid food category ID"),
];
