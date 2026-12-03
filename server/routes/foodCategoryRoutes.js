
import express from "express";

import {
  createFoodCategory,
  getActiveFoodCategories,
  getAllFoodCategories,
  getFoodCategoryById,
  updateFoodCategory,
  deleteFoodCategory,
} from "../controllers/foodCategoryController.js";

import {
  createFoodCategoryValidator,
  updateFoodCategoryValidator,
  foodCategoryIdValidator,
} from "../validators/foodCategoryValidator.js";

import { auth } from "../middlewares/authMiddleware.js";
import { adminOnly } from "../middlewares/adminMiddleware.js";
import foodCategoryUploadMiddleware from "../middlewares/foodCategoryUploadMiddleware.js";
import validate from "../middlewares/validationMiddleware.js";

const router = express.Router();

router.get("/", getActiveFoodCategories);

router.get(
  "/admin/all",
  auth,
  adminOnly,
  getAllFoodCategories,
);

router.get(
  "/:categoryId",
  auth,
  adminOnly,
  foodCategoryIdValidator,
  validate,
  getFoodCategoryById,
);

router.post(
  "/",
  auth,
  adminOnly,
  foodCategoryUploadMiddleware.single("image"),
  createFoodCategoryValidator,
  validate,
  createFoodCategory,
);

router.patch(
  "/:categoryId",
  auth,
  adminOnly,
  foodCategoryUploadMiddleware.single("image"),
  updateFoodCategoryValidator,
  validate,
  updateFoodCategory,
);

router.delete(
  "/:categoryId",
  auth,
  adminOnly,
  foodCategoryIdValidator,
  validate,
  deleteFoodCategory,
);

export default router;
