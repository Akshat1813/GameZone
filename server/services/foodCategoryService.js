
import FoodCategory from "../models/FoodCategory.js";

export const createFoodCategoryService = async (
  categoryData,
  adminId,
) => {
  const existingCategory = await FoodCategory.findOne({
    name: categoryData.name.trim(),
  });

  if (existingCategory) {
    const error = new Error("A food category with this name already exists");
    error.statusCode = 409;
    throw error;
  }

  return FoodCategory.create({
    ...categoryData,
    createdBy: adminId,
  });
};

export const getActiveFoodCategoriesService = async () => {
  return FoodCategory.find({ isActive: true })
    .sort({ sortOrder: 1, name: 1 });
};

export const getAllFoodCategoriesService = async () => {
  return FoodCategory.find()
    .populate("createdBy", "name email")
    .sort({ sortOrder: 1, name: 1 });
};

export const getFoodCategoryByIdService = async (categoryId) => {
  const category = await FoodCategory.findById(categoryId);

  if (!category) {
    const error = new Error("Food category not found");
    error.statusCode = 404;
    throw error;
  }

  return category;
};

export const updateFoodCategoryService = async (
  categoryId,
  updateData,
) => {
  const category = await FoodCategory.findById(categoryId);

  if (!category) {
    const error = new Error("Food category not found");
    error.statusCode = 404;
    throw error;
  }

  if (updateData.name !== undefined) {
    const duplicate = await FoodCategory.findOne({
      name: updateData.name.trim(),
      _id: { $ne: categoryId },
    });

    if (duplicate) {
      const error = new Error(
        "A food category with this name already exists",
      );
      error.statusCode = 409;
      throw error;
    }
  }

  const allowedFields = [
    "name",
    "description",
    "image",
    "imagePublicId",
    "sortOrder",
    "isActive",
  ];

  for (const field of allowedFields) {
    if (updateData[field] !== undefined) {
      category[field] = updateData[field];
    }
  }

  await category.save();

  return category;
};

export const deleteFoodCategoryService = async (categoryId) => {
  const category = await FoodCategory.findById(categoryId);

  if (!category) {
    const error = new Error("Food category not found");
    error.statusCode = 404;
    throw error;
  }

  category.isActive = false;
  await category.save();

  return category;
};
