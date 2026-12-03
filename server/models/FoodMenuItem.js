import mongoose from "mongoose";

const foodMenuItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Food item name is required"],
      trim: true,
      maxlength: [100, "Food item name cannot exceed 100 characters"],
    },

    description: {
      type: String,
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters"],
      default: "",
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FoodCategory",
      required: [true, "Food category is required"],
    },

    price: {
      type: Number,
      required: [true, "Food item price is required"],
      min: [0, "Price cannot be negative"],
    },

    image: {
      type: String,
      trim: true,
      default: "",
    },

    imagePublicId: {
      type: String,
      default: "",
    },

    stockQuantity: {
      type: Number,
      required: true,
      default: 0,
      min: [0, "Stock quantity cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Stock quantity must be a whole number",
      },
    },

    lowStockThreshold: {
      type: Number,
      default: 5,
      min: [0, "Low-stock threshold cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Low-stock threshold must be a whole number",
      },
    },

    isAvailable: {
      type: Boolean,
      default: true,
    },

    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

foodMenuItemSchema.index({ category: 1, isAvailable: 1, isDeleted: 1 });
foodMenuItemSchema.index({ name: 1 });

const FoodMenuItem = mongoose.model("FoodMenuItem", foodMenuItemSchema);

export default FoodMenuItem;
