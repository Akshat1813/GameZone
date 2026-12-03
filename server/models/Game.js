
import mongoose from "mongoose";
import slugify from "slugify";

const gameSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Game name is required"],
      trim: true,
      unique: true,
      maxlength: 100,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Game description is required"],
      trim: true,
      maxlength: 1000,
    },
    genre: [
      {
        type: String,
        required: [true, "Game genre is required"],
        trim: true,
        maxlength: 50,
      },
    ],
    platforms: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Platform",
        },
      ],
      default: undefined,
      validate: {
        validator: (value) =>
          value === undefined || (Array.isArray(value) && value.length > 0),
        message: "At least one platform is required",
      },
    },
    localMultiplayer: {
      type: Number,
      min: 1,
      max: 4,
      default: 1,
    },
    supportedAccessories: [
      {
        type: String,
        enum: ["Controller", "VR Headset", "Racing Wheel"],
      },
    ],

    // Cover image
    coverImage: {
      type: String,
      default: "",
    },
    coverImagePublicId: {
      type: String,
      default: "",
    },

    available: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Screenshot URLs and their corresponding Cloudinary public IDs
    gameScreenshots: [
      {
        type: String,
        default: "",
      },
    ],
    gameScreenshotPublicIds: {
      type: [String],
      default: [],
    },

    // Video URLs and their corresponding Cloudinary public IDs
    gameClips: [
      {
        type: String,
        default: "",
      },
    ],
    gameClipPublicIds: {
      type: [String],
      default: [],
    },

    gameRating: {
      type: Number,
      min: 0,
      max: 10,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

gameSchema.pre("save", function () {
  this.slug = slugify(this.name, { lower: true, strict: true });
});

const Game = mongoose.model("Game", gameSchema);

export default Game;
