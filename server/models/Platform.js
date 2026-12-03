
import mongoose from "mongoose";

const platformSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Platform name is required"],
      trim: true,
      maxlength: [50, "Platform name cannot exceed 50 characters"],
    },

    image: {
      type: String,
      trim: true,
      default: "",
      maxlength: [2048, "Platform image URL cannot exceed 2048 characters"],
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

// Platform names must be unique regardless of letter casing.
platformSchema.index(
  { name: 1 },
  {
    unique: true,
    collation: {
      locale: "en",
      strength: 2,
    },
  },
);

const Platform = mongoose.model("Platform", platformSchema);

export default Platform;
