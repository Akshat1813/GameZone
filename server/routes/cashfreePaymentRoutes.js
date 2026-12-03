import express from "express";
import { auth } from "../middlewares/authMiddleware.js";
import {
  createCashfreeOrder,
  verifyCashfreePayment,
  cancelCashfreePayment,
} from "../controllers/cashfreePaymentController.js";

const router = express.Router();

// Create an online booking payment attempt and Cashfree order
router.post("/order", auth, createCashfreeOrder);

// Verify payment using the Cashfree order ID
router.post("/:orderId/verify", auth, verifyCashfreePayment);

// Cancel an online booking payment attempt
router.post("/:orderId/cancel", auth, cancelCashfreePayment);

export default router;