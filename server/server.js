import "dotenv/config";

import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";

import authRoutes from "./routes/authRoutes.js";
import gameRoutes from "./routes/gameRoutes.js";
import stationRouters from "./routes/stationRoutes.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import foodCategoryRoutes from "./routes/foodCategoryRoutes.js";
import foodMenuItemRoutes from "./routes/foodMenuItemRoutes.js";
import foodOrderRoutes from "./routes/foodOrderRoutes.js";
import customerRoutes from "./routes/customerRoutes.js";
import platformRoutes from "./routes/platformRoutes.js";
import cashfreePaymentRoutes from "./routes/cashfreePaymentRoutes.js";
import { startSessionReminderScheduler } from "./services/sessionReminderService.js";
import foodCashfreePaymentRoutes from "./routes/foodCashfreePaymentRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";

import { handleCashfreeWebhook } from "./controllers/cashfreeWebhookController.js";

import path from "path";
import { fileURLToPath } from "url";

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: process.env.CLIENT_URL,
  }),
);

// Cashfree webhook must receive the original raw request body.

app.post(
  "/api/payments/cashfree/webhook",
  express.raw({ type: "application/json" }),
  handleCashfreeWebhook,
);

// Parse JSON for all other application routes.
app.use(express.json());

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// API routes.
app.use("/api/auth", authRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/games", gameRoutes);
app.use("/api/platforms", platformRoutes);
app.use("/api/stations", stationRouters);
app.use("/api/sessions", sessionRoutes);
app.use("/api/food-categories", foodCategoryRoutes);
app.use("/api/food-menu-items", foodMenuItemRoutes);
app.use("/api/food-orders", foodOrderRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/payments/cashfree", cashfreePaymentRoutes);
app.use("/api/food-payments/cashfree", foodCashfreePaymentRoutes);

// Health route.
app.get("/", (req, res) => {
  console.log("Gaming Lounge is Live");

  res.status(200).json({
    message: "Gaming Lounge is Live",
  });
});

// 404 handler.
app.use((req, res) => {
  res.status(404).json({
    message: "Route not found",
  });
});

const startServer = async () => {
  try {
    await connectDB();

    startSessionReminderScheduler();

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Error starting server:", error);
    process.exit(1);
  }
};

startServer();

process.on("unhandledRejection", (err) => {
  console.error("Unhandled Rejection:", err);
  process.exit(1);
});
