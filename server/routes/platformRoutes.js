import express from "express";

import {
  createPlatform,
  getActivePlatforms,
  getAllPlatforms,
  getPlatformById,
  updatePlatform,
  deletePlatform,
} from "../controllers/platformController.js";

import {
  createPlatformValidator,
  updatePlatformValidator,
  platformIdValidator,
} from "../validators/platformValidator.js";

import validate from "../middlewares/validationMiddleware.js";
import { auth } from "../middlewares/authMiddleware.js";
import { adminOnly } from "../middlewares/adminMiddleware.js";

const router = express.Router();

// Public route - active platforms only
router.get("/", getActivePlatforms);

// Admin routes
router.get("/admin/all", auth, adminOnly, getAllPlatforms);

router.get(
  "/:platformId",
  auth,
  adminOnly,
  platformIdValidator,
  validate,
  getPlatformById,
);

router.post(
  "/",
  auth,
  adminOnly,
  createPlatformValidator,
  validate,
  createPlatform,
);

router.patch(
  "/:platformId",
  auth,
  adminOnly,
  updatePlatformValidator,
  validate,
  updatePlatform,
);

router.delete(
  "/:platformId",
  auth,
  adminOnly,
  platformIdValidator,
  validate,
  deletePlatform,
);

export default router;
