
import express from "express";

import { auth } from "../middlewares/authMiddleware.js";

import {
  createFoodCashfreeOrder,
  verifyFoodCashfreePayment,
} from "../controllers/foodCashfreePaymentController.js";

const router = express.Router();

router.use(auth);

// Create a Cashfree order for a food payment.
router.post("/order", createFoodCashfreeOrder);

// Verify a food payment using its Cashfree order ID.
router.post("/:orderId/verify", verifyFoodCashfreePayment);

export default router;
