
import express from "express";

import {
  createGame,
  deleteGameById,
  getAllGames,
  getGameById,
  updateGame,
  getDeletedGames,
  restoreGame,
} from "../controllers/gameController.js";

import { auth } from "../middlewares/authMiddleware.js";
import { adminOnly } from "../middlewares/adminMiddleware.js";
import gameUploadMiddleware from "../middlewares/gameUploadMiddleware.js";

const router = express.Router();

// Public routes
router.get("/", getAllGames);
router.get("/:id", getGameById);

// Admin routes
router.get("/admin/deleted", auth, adminOnly, getDeletedGames);
router.patch("/restore/:id", auth, adminOnly, restoreGame);

router.post(
  "/createGame",
  auth,
  adminOnly,
  gameUploadMiddleware,
  createGame,
);

router.put(
  "/updateGame/:id",
  auth,
  adminOnly,
  gameUploadMiddleware,
  updateGame,
);

router.delete(
  "/deleteGame/:id",
  auth,
  adminOnly,
  deleteGameById,
);

export default router;
