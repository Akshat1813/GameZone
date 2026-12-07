import express from "express";
import { auth } from "../middlewares/authMiddleware.js";
import {
  chatWithAI,
  prepareAIChatBookingConfirmation,
  confirmAIChatBooking,
} from "../controllers/aiController.js";

const router = express.Router();

// AI chat — authenticated customers and admins
router.post("/chat", auth, chatWithAI);

// Prepare a short-lived Pay at Lounge confirmation token
router.post(
  "/booking/prepare-confirmation",
  auth,
  prepareAIChatBookingConfirmation,
);

// Confirm a Pay at Lounge booking using the token
router.post("/booking/confirm", auth, confirmAIChatBooking);

export default router;
