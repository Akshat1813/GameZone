
import {
  createFoodMenuItemService,
  getAvailableFoodMenuService,
  getAllFoodMenuItemsService,
  getFoodMenuItemByIdService,
  updateFoodMenuItemService,
  deleteFoodMenuItemService,
  restoreFoodMenuItemService,
  restockFoodMenuItemService,
  getLowStockFoodMenuItemsService,
  getDeletedFoodMenuItemsService,
} from "../services/foodMenuItemService.js";

import FoodMenuItem from "../models/FoodMenuItem.js";

import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/cloudinaryUpload.js";

const handleError = (res, error) => {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A menu item with this information already exists",
    });
  }

  return res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode
      ? error.message
      : "Internal server error",
  });
};

// Create a menu item
export const createFoodMenuItem = async (req, res) => {
  let uploadedAsset;

  try {
    const itemData = { ...req.body };

    if (req.file) {
      uploadedAsset = await uploadToCloudinary(
        req.file.buffer,
        "food-images",
      );

      itemData.image = uploadedAsset.url;
      itemData.imagePublicId = uploadedAsset.publicId;
    }

    const item = await createFoodMenuItemService(
      itemData,
      req.user._id,
    );

    return res.status(201).json({
      success: true,
      message: "Food menu item created successfully",
      data: item,
    });
  } catch (error) {
    if (uploadedAsset?.publicId) {
      try {
        await deleteFromCloudinary(uploadedAsset.publicId);
      } catch (cleanupError) {
        console.error("Cloudinary cleanup failed:", cleanupError.message);
      }
    }

    return handleError(res, error);
  }
};

// Get customer-facing menu
export const getAvailableFoodMenu = async (req, res) => {
  try {
    const items = await getAvailableFoodMenuService();

    return res.status(200).json({
      success: true,
      count: items.length,
      data: items,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Get all non-deleted items for admin
export const getAllFoodMenuItems = async (req, res) => {
  try {
    const items = await getAllFoodMenuItemsService();

    return res.status(200).json({
      success: true,
      count: items.length,
      data: items,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Get a single menu item
export const getFoodMenuItemById = async (req, res) => {
  try {
    const item = await getFoodMenuItemByIdService(req.params.itemId);

    return res.status(200).json({
      success: true,
      data: item,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Update a menu item
export const updateFoodMenuItem = async (req, res) => {
  let uploadedAsset;

  try {
    const itemData = { ...req.body };

    const existingItem = await FoodMenuItem.findOne({
      _id: req.params.itemId,
      isDeleted: false,
    });

    if (!existingItem) {
      return res.status(404).json({
        success: false,
        message: "Food menu item not found",
      });
    }

    const oldPublicId = existingItem.imagePublicId;

    const shouldRemoveImage =
      itemData.removeImage === "true" && !req.file;

    if (req.file) {
      uploadedAsset = await uploadToCloudinary(
        req.file.buffer,
        "food-images",
      );

      itemData.image = uploadedAsset.url;
      itemData.imagePublicId = uploadedAsset.publicId;
    } else if (shouldRemoveImage) {
      itemData.image = "";
      itemData.imagePublicId = "";
    }

    delete itemData.removeImage;

    const item = await updateFoodMenuItemService(
      req.params.itemId,
      itemData,
    );

    if ((uploadedAsset || shouldRemoveImage) && oldPublicId) {
      try {
        await deleteFromCloudinary(oldPublicId);
      } catch (cleanupError) {
        console.error(
          "Failed to delete previous food image:",
          cleanupError.message,
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: "Food menu item updated successfully",
      data: item,
    });
  } catch (error) {
    if (uploadedAsset?.publicId) {
      try {
        await deleteFromCloudinary(uploadedAsset.publicId);
      } catch (cleanupError) {
        console.error("Cloudinary cleanup failed:", cleanupError.message);
      }
    }

    return handleError(res, error);
  }
};

// Soft-delete a menu item
export const deleteFoodMenuItem = async (req, res) => {
  try {
    const item = await deleteFoodMenuItemService(req.params.itemId);

    return res.status(200).json({
      success: true,
      message: "Food menu item deleted successfully",
      data: item,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Restore a deleted menu item
export const restoreFoodMenuItem = async (req, res) => {
  try {
    const item = await restoreFoodMenuItemService(req.params.itemId);

    return res.status(200).json({
      success: true,
      message: "Food menu item restored successfully",
      data: item,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Restock a menu item
export const restockFoodMenuItem = async (req, res) => {
  try {
    const item = await restockFoodMenuItemService(
      req.params.itemId,
      req.body.quantity,
    );

    return res.status(200).json({
      success: true,
      message: "Food item restocked successfully",
      data: item,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Get items at or below their low-stock threshold
export const getLowStockFoodMenuItems = async (req, res) => {
  try {
    const items = await getLowStockFoodMenuItemsService();

    return res.status(200).json({
      success: true,
      count: items.length,
      data: items,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// Get all deleted menu items for admin
export const getDeletedFoodMenuItems = async (req, res) => {
  try {
    const items = await getDeletedFoodMenuItemsService();

    return res.status(200).json({
      success: true,
      count: items.length,
      data: items,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
