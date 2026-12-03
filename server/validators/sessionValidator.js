import { body, param } from "express-validator";

const paymentMethods = ["Cash", "Card", "UPI", "Wallet"];
const paymentTypes = ["booking", "extension", "food"];

export const createSessionValidator = [
  body("station")
    .notEmpty()
    .withMessage("Station is required")
    .isMongoId()
    .withMessage("Invalid Station ID"),

  body("game").isMongoId().withMessage("Invalid Game ID"),

  body("scheduledDate")
    .notEmpty()
    .withMessage("Scheduled date is required")
    .isISO8601()
    .withMessage("Invalid date format")
    .custom((value) => {
      if (new Date(value) < new Date()) {
        throw new Error("Scheduled date cannot be in the past");
      }
      return true;
    }),

  body("durationInMinutes")
    .isInt({
      min: 30,
      max: 360,
    })
    .withMessage("Duration must be between 30 and 360 minutes")
    .custom((value) => {
      if (value % 30 !== 0) {
        throw new Error("Duration must be in multiples of 30 minutes");
      }
      return true;
    }),

  // body("foodAmount")
  //   .optional()
  //   .isFloat({ min: 0 })
  //   .withMessage("Food amount must be a positive number"),

  // body("discount")
  //   .optional()
  //   .isFloat({ min: 0 })
  //   .withMessage("Discount must be a positive number"),

  body("payNow")
    .optional()
    .isBoolean()
    .withMessage("payNow must be true or false"),

  body("paymentMethod")
    .optional()
    .isIn(paymentMethods)
    .withMessage("Invalid payment method"),
  body("paymentMode")
    .notEmpty()
    .withMessage("Payment mode is required")
    .isIn(["Online", "At Lounge"])
    .withMessage("Invalid payment mode"),

  body("notes")
    .optional()
    .isLength({ max: 100 })
    .withMessage("Notes cannot exceed 500 characters"),
];

export const updateMyBookingTimeValidator = [
  body("scheduledDate")
    .notEmpty()
    .withMessage("Scheduled date is required")
    .isISO8601()
    .withMessage("Invalid date format")
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error("New booking time must be in the future");
      }

      return true;
    }),
];

export const updatePaymentValidator = [
  body("paymentMethod")
    .notEmpty()
    .withMessage("Payment method is required")
    .isIn(paymentMethods)
    .withMessage("Invalid payment method"),

  body("paymentType")
    .notEmpty()
    .withMessage("Payment type is required")
    .isIn(paymentTypes)
    .withMessage("Invalid payment type"),
];

export const verifyStartOtpValidator = [
  body("startOtp")
    .notEmpty()
    .withMessage("Start OTP is required")
    .matches(/^\d{6}$/)
    .withMessage("Start OTP must be a 6-digit number"),
];

export const verifyEndOtpValidator = [
  body("endOtp")
    .notEmpty()
    .withMessage("End OTP is required")
    .matches(/^\d{6}$/)
    .withMessage("End OTP must be a 6-digit number"),
];

export const extendSessionValidator = [
  body("additionalDuration")
    .isInt({
      min: 30,
      max: 360,
    })
    .withMessage("Extension duration must be between 30 and 360 minutes")
    .custom((value) => {
      if (value % 30 !== 0) {
        throw new Error(
          "Extension duration must be in multiples of 30 minutes",
        );
      }
      return true;
    }),
];

export const sessionIdValidator = [
  param("sessionId").isMongoId().withMessage("Invalid Session ID"),
];
