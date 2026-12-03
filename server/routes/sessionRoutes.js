import express from "express";
import { auth } from "../middlewares/authMiddleware.js";
import { adminOnly } from "../middlewares/adminMiddleware.js";
import {
  cancelMyBooking,
  cancelSession,
  createSession,
  extendSession,
  getAllSessions,
  getMySessions,
  getSessionById,
  markSessionNoShow,
  regenerateOtp,
  updateMyBookingTime,
  updatePayment,
  verifyEndOtp,
  verifyStartOtp,
} from "../controllers/sessionController.js";
import {
  createSessionValidator,
  extendSessionValidator,
  sessionIdValidator,
  updateMyBookingTimeValidator,
  updatePaymentValidator,
  verifyEndOtpValidator,
  verifyStartOtpValidator,
} from "../validators/sessionValidator.js";
import validate from "../middlewares/validationMiddleware.js";
const router = express.Router();

router.post("/", auth, createSessionValidator, validate, createSession);
router.get("/", auth, adminOnly, getAllSessions);
router.get("/mysessions", auth, getMySessions);
router.patch(
  "/:sessionId/reschedule",
  auth,
  sessionIdValidator,
  updateMyBookingTimeValidator,
  validate,
  updateMyBookingTime,
);

router.patch(
  "/:sessionId/cancel-booking",
  auth,
  sessionIdValidator,
  validate,
  cancelMyBooking,
);
router.get("/:sessionId", auth, getSessionById);
router.patch(
  "/:sessionId/payment",
  auth,
  adminOnly,
  sessionIdValidator,
  updatePaymentValidator,
  validate,
  updatePayment,
);
router.patch(
  "/:sessionId/start",
  auth,
  adminOnly,
  sessionIdValidator,
  verifyStartOtpValidator,
  validate,
  verifyStartOtp,
);
router.patch(
  "/:sessionId/extend",
  auth,
  adminOnly,
  sessionIdValidator,
  extendSessionValidator,
  validate,
  extendSession,
);
router.patch(
  "/:sessionId/end",
  auth,
  adminOnly,
  sessionIdValidator,
  verifyEndOtpValidator,
  validate,
  verifyEndOtp,
);
router.patch(
  "/:sessionId/cancel",
  auth,
  adminOnly,
  sessionIdValidator,
  cancelSession,
);

router.patch(
  "/:sessionId/no-show",
  auth,
  adminOnly,
  sessionIdValidator,
  validate,
  markSessionNoShow,
);

router.post(
  "/:sessionId/regenerate-otp",
  auth,
  adminOnly,
  sessionIdValidator,
  validate,
  regenerateOtp,
);

export default router;
