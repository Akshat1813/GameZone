
import { body, param } from "express-validator";

const platformImageValidator = (field) =>
  body(field)
    .optional()
    .isString()
    .withMessage("Platform image URL must be a string")
    .bail()
    .trim()
    .isLength({ max: 2048 })
    .withMessage("Platform image URL cannot exceed 2048 characters")
    .bail()
    .custom((value) => {
      if (value === "") return true;

      try {
        const url = new URL(value);

        if (!["http:", "https:"].includes(url.protocol)) {
          throw new Error();
        }

        return true;
      } catch {
        throw new Error("Please provide a valid HTTP or HTTPS image URL");
      }
    });

export const createPlatformValidator = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Platform name is required")
    .bail()
    .isLength({ max: 50 })
    .withMessage("Platform name must not exceed 50 characters"),

  platformImageValidator("image"),
];

export const updatePlatformValidator = [
  param("platformId")
    .isMongoId()
    .withMessage("Invalid platform ID"),

  body("name")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Platform name cannot be empty")
    .bail()
    .isLength({ max: 50 })
    .withMessage("Platform name must not exceed 50 characters"),

  platformImageValidator("image"),

  body("isActive")
    .optional()
    .isBoolean()
    .withMessage("isActive must be a boolean value")
    .toBoolean(),
];

export const platformIdValidator = [
  param("platformId")
    .isMongoId()
    .withMessage("Invalid platform ID"),
];
