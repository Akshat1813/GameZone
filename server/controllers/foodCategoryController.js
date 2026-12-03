
import {
  createFoodCategoryService,
  getActiveFoodCategoriesService,
  getAllFoodCategoriesService,
  getFoodCategoryByIdService,
  updateFoodCategoryService,
  deleteFoodCategoryService,
} from "../services/foodCategoryService.js";

import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/cloudinaryUpload.js";

const handleError = (res, error) => {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A category with this name or slug already exists",
    });
  }

  return res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || "Internal server error",
  });
};

const cleanupUploadedImage = async (publicId) => {
  if (!publicId) return;

  try {
    await deleteFromCloudinary(publicId, "image");
  } catch (error) {
    console.error("Failed to clean up uploaded food category image:", error);
  }
};

const deleteOldImage = async (publicId) => {
  if (!publicId) return;

  try {
    await deleteFromCloudinary(publicId, "image");
  } catch (error) {
    console.error("Failed to delete old food category image:", error);
  }
};

export const createFoodCategory = async (req, res) => {
  let uploadedImage = null;

  try {
    const categoryData = {
      name: req.body.name,
      description: req.body.description,
      sortOrder: req.body.sortOrder,
      isActive: req.body.isActive,
    };

    if (req.file) {
      uploadedImage = await uploadToCloudinary(
        req.file.buffer,
        "food-category-images",
        "image",
      );

      categoryData.image = uploadedImage.url;
      categoryData.imagePublicId = uploadedImage.publicId;
    }

    const category = await createFoodCategoryService(
      categoryData,
      req.user._id,
    );

    return res.status(201).json({
      success: true,
      message: "Food category created successfully",
      data: category,
    });
  } catch (error) {
    if (uploadedImage?.publicId) {
      await cleanupUploadedImage(uploadedImage.publicId);
    }

    return handleError(res, error);
  }
};

export const getActiveFoodCategories = async (req, res) => {
  try {
    const categories = await getActiveFoodCategoriesService();

    return res.status(200).json({
      success: true,
      count: categories.length,
      data: categories,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getAllFoodCategories = async (req, res) => {
  try {
    const categories = await getAllFoodCategoriesService();

    return res.status(200).json({
      success: true,
      count: categories.length,
      data: categories,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getFoodCategoryById = async (req, res) => {
  try {
    const category = await getFoodCategoryByIdService(
      req.params.categoryId,
    );

    return res.status(200).json({
      success: true,
      data: category,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updateFoodCategory = async (req, res) => {
  let uploadedImage = null;

  try {
    const existingCategory = await getFoodCategoryByIdService(
      req.params.categoryId,
    );

    const oldImagePublicId = existingCategory.imagePublicId;

    const updateData = {
      name: req.body.name,
      description: req.body.description,
      sortOrder: req.body.sortOrder,
      isActive: req.body.isActive,
    };

    if (req.file) {
      uploadedImage = await uploadToCloudinary(
        req.file.buffer,
        "food-category-images",
        "image",
      );

      updateData.image = uploadedImage.url;
      updateData.imagePublicId = uploadedImage.publicId;
    } else if (req.body.removeImage === "true") {
      updateData.image = "";
      updateData.imagePublicId = "";
    }

    const category = await updateFoodCategoryService(
      req.params.categoryId,
      updateData,
    );

    const imageWasChanged =
      req.file || req.body.removeImage === "true";

    if (imageWasChanged && oldImagePublicId) {
      await deleteOldImage(oldImagePublicId);
    }

    return res.status(200).json({
      success: true,
      message: "Food category updated successfully",
      data: category,
    });
  } catch (error) {
    if (uploadedImage?.publicId) {
      await cleanupUploadedImage(uploadedImage.publicId);
    }

    return handleError(res, error);
  }
};

export const deleteFoodCategory = async (req, res) => {
  try {
    const category = await deleteFoodCategoryService(
      req.params.categoryId,
    );

    return res.status(200).json({
      success: true,
      message: "Food category deactivated successfully",
      data: category,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
