import mongoose from "mongoose";
import FoodMenuItem from "../models/FoodMenuItem.js";
import FoodCategory from "../models/FoodCategory.js";

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const ensureValidCategory = async (categoryId) => {
  if (!mongoose.isValidObjectId(categoryId)) {
    throw createError("Invalid food category ID", 400);
  }

  const category = await FoodCategory.findOne({
    _id: categoryId,
    isActive: true,
  });

  if (!category) {
    throw createError("Food category not found or inactive", 404);
  }

  return category;
};

const ensureItemExists = async (itemId) => {
  if (!mongoose.isValidObjectId(itemId)) {
    throw createError("Invalid food menu item ID", 400);
  }

  const item = await FoodMenuItem.findOne({
    _id: itemId,
    isDeleted: false,
  });

  if (!item) {
    throw createError("Food menu item not found", 404);
  }

  return item;
};

// Create a menu item
export const createFoodMenuItemService = async (itemData, adminId) => {
  await ensureValidCategory(itemData.category);

  const item = await FoodMenuItem.create({
    name: itemData.name,
    description: itemData.description,
    category: itemData.category,
    price: itemData.price,
    image: itemData.image,
    stockQuantity: itemData.stockQuantity ?? 0,
    lowStockThreshold: itemData.lowStockThreshold ?? 5,
    isAvailable: itemData.isAvailable ?? true,
    createdBy: adminId,
    image: itemData.image || "",
    imagePublicId: itemData.imagePublicId || "",
  });

  return item;
};

// Get the customer-facing menu
export const getAvailableFoodMenuService = async () => {
  return FoodMenuItem.find({
    isAvailable: true,
    isDeleted: false,
  })
    .populate({
      path: "category",
      match: { isActive: true },
      select: "name slug description image sortOrder",
    })
    .sort({ name: 1 })
    .then((items) => items.filter((item) => item.category !== null));
};

// Get all non-deleted menu items for admin
export const getAllFoodMenuItemsService = async () => {
  return FoodMenuItem.find({ isDeleted: false })
    .populate("category", "name slug isActive")
    .populate("createdBy", "name email")
    .sort({ category: 1, name: 1 });
};

// Get a single menu item
export const getFoodMenuItemByIdService = async (itemId) => {
  return ensureItemExists(itemId);
};

// Update a menu item

export const updateFoodMenuItemService = async (itemId, updateData) => {
  const item = await ensureItemExists(itemId);

  const allowedFields = [
    "name",
    "description",
    "category",
    "price",
    "image",
    "imagePublicId",
    "stockQuantity",
    "lowStockThreshold",
    "isAvailable",
  ];

  if (updateData.category !== undefined) {
    await ensureValidCategory(updateData.category);
  }

  if (updateData.stockQuantity !== undefined) {
    const stockQuantity = Number(updateData.stockQuantity);

    if (
      !Number.isInteger(stockQuantity) ||
      stockQuantity < 0
    ) {
      throw createError(
        "Stock quantity must be a non-negative integer",
        400,
      );
    }

    updateData.stockQuantity = stockQuantity;
  }

  if (updateData.lowStockThreshold !== undefined) {
    const lowStockThreshold = Number(updateData.lowStockThreshold);

    if (
      !Number.isInteger(lowStockThreshold) ||
      lowStockThreshold < 0
    ) {
      throw createError(
        "Low-stock threshold must be a non-negative integer",
        400,
      );
    }

    updateData.lowStockThreshold = lowStockThreshold;
  }

  for (const field of allowedFields) {
    if (updateData[field] !== undefined) {
      item[field] = updateData[field];
    }
  }

  await item.save();

  return item;
};


// Soft-delete a menu item
export const deleteFoodMenuItemService = async (itemId) => {
  const item = await ensureItemExists(itemId);

  item.isDeleted = true;
  item.isAvailable = false;

  await item.save();

  return item;
};

// Restore a soft-deleted menu item
export const restoreFoodMenuItemService = async (itemId) => {
  if (!mongoose.isValidObjectId(itemId)) {
    throw createError("Invalid food menu item ID", 400);
  }

  const item = await FoodMenuItem.findOne({
    _id: itemId,
    isDeleted: true,
  });

  if (!item) {
    throw createError("Deleted food menu item not found", 404);
  }

  await ensureValidCategory(item.category);

  item.isDeleted = false;
  item.isAvailable = true;

  await item.save();

  return item;
};

// Add inventory without overwriting the existing stock
export const restockFoodMenuItemService = async (itemId, quantity) => {
  const item = await ensureItemExists(itemId);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw createError("Restock quantity must be a positive integer", 400);
  }

  item.stockQuantity += quantity;
  await item.save();

  return item;
};

// Get low-stock menu items for admin
export const getLowStockFoodMenuItemsService = async () => {
  return FoodMenuItem.find({
    isDeleted: false,
    $expr: {
      $lte: ["$stockQuantity", "$lowStockThreshold"],
    },
  })
    .populate("category", "name")
    .sort({ stockQuantity: 1, name: 1 });
};

// Get all soft-deleted menu items for admin
export const getDeletedFoodMenuItemsService = async () => {
  return FoodMenuItem.find({
    isDeleted: true,
  })
    .populate("category", "name slug isActive")
    .populate("createdBy", "name email")
    .sort({ updatedAt: -1, name: 1 });
};
