import mongoose from "mongoose";
import slugify from "slugify";

const foodCategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Please provide a name for the food category"],
      unique: true,
      trim: true,
      maxlength: [50, "Food category name must not exceed 50 characters"],
    },

    slug: {
      type: String,
      lowercase: true,
      trim: true,
      unique: true,
    },

    description: {
      type: String,
      trim: true,
      maxlength: [500, "Description must not exceed 500 characters"],
      default: "",
    },

    image: {
      type: String,
      trim: true,
      default: "",
    },

    imagePublicId: {
      type: String,
      trim: true,
      default: "",
    },

    sortOrder: {
      type: Number,
      default: 0,
      min: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

foodCategorySchema.pre("save", function () {
  if (this.isModified("name")) {
    this.slug = slugify(this.name, {
      lower: true,
      strict: true,
      trim: true,
    });
  }
});

foodCategorySchema.index({ isActive: 1 });
foodCategorySchema.index({ sortOrder: 1 });

const FoodCategory = mongoose.model("FoodCategory", foodCategorySchema);

export default FoodCategory;
