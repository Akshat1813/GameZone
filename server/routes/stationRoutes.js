import express from "express";

import {
  createStation,
  deleteStation,
  getAllStations,
  getStationById,
  updateStation,
  getAllStationsAdmin,
  restoreStation,
} from "../controllers/stationController.js";

import { auth } from "../middlewares/authMiddleware.js";
import { adminOnly } from "../middlewares/adminMiddleware.js";

import uploadProfilePicture from "../middlewares/uploadMiddleware.js";

const router = express.Router();

// Public routes
router.get("/", getAllStations);
router.get("/:id", getStationById);

// Admin routes
router.get("/admin/all", auth, adminOnly, getAllStationsAdmin);
router.patch("/restore/:id", auth, adminOnly, restoreStation);

router.post(
  "/",
  auth,
  adminOnly,
  uploadProfilePicture.single("image"),
  createStation,
);

router.put(
  "/:id",
  auth,
  adminOnly,
  uploadProfilePicture.single("image"),
  updateStation,
);
router.delete("/:id", auth, adminOnly, deleteStation);

export default router;
