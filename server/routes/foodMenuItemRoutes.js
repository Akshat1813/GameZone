import express from "express";

import {
  createFoodMenuItem,
  getAvailableFoodMenu,
  getAllFoodMenuItems,
  getFoodMenuItemById,
  updateFoodMenuItem,
  deleteFoodMenuItem,
  restoreFoodMenuItem,
  restockFoodMenuItem,
  getLowStockFoodMenuItems,
  getDeletedFoodMenuItems,
} from "../controllers/foodMenuItemController.js";

import {
  createFoodMenuItemValidator,
  updateFoodMenuItemValidator,
  foodMenuItemIdValidator,
} from "../validators/foodMenuItemValidator.js";

import uploadProfilePicture from "../middlewares/uploadMiddleware.js";

import { auth } from "../middlewares/authMiddleware.js";
import { adminOnly } from "../middlewares/adminMiddleware.js";
import validate from "../middlewares/validationMiddleware.js";

const router = express.Router();

// Public: view the customer-facing menu
router.get("/", getAvailableFoodMenu);

// Admin: view all non-deleted menu items
router.get("/admin/all", auth, adminOnly, getAllFoodMenuItems);

// Admin: view low-stock items
router.get("/admin/low-stock", auth, adminOnly, getLowStockFoodMenuItems);


// Admin: View deleted items
router.get("/admin/deleted", auth, adminOnly, getDeletedFoodMenuItems);

// Admin: create an item
router.post(
  "/",
  auth,
  adminOnly,
  uploadProfilePicture.single("image"),
  createFoodMenuItemValidator,
  validate,
  createFoodMenuItem,
);

// Admin: restore a soft-deleted item
router.patch(
  "/:itemId/restore",
  auth,
  adminOnly,
  foodMenuItemIdValidator,
  validate,
  restoreFoodMenuItem,
);

// Admin: add to existing stock
router.patch(
  "/:itemId/restock",
  auth,
  adminOnly,
  foodMenuItemIdValidator,
  validate,
  async (req, res, next) => {
    try {
      const quantity = Number(req.body.quantity);

      if (!Number.isInteger(quantity) || quantity <= 0) {
        return res.status(400).json({
          success: false,
          message: "Restock quantity must be a positive integer",
        });
      }

      req.body.quantity = quantity;
      return restockFoodMenuItem(req, res, next);
    } catch (error) {
      return next(error);
    }
  },
);

// Admin: get one item
router.get(
  "/:itemId",
  auth,
  adminOnly,
  foodMenuItemIdValidator,
  validate,
  getFoodMenuItemById,
);

// Admin: update an item
router.patch(
  "/:itemId",
  auth,
  adminOnly,
  uploadProfilePicture.single("image"),
  updateFoodMenuItemValidator,
  validate,
  updateFoodMenuItem,
);

// Admin: soft-delete an item
router.delete(
  "/:itemId",
  auth,
  adminOnly,
  foodMenuItemIdValidator,
  validate,
  deleteFoodMenuItem,
);


export default router;
