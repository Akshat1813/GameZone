import mongoose from "mongoose";

const accessorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      enum: ["VR Headset", "Racing Wheel"],
      trim: true,
    },
    hourlyRate: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    halfHourlyRate: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  {
    _id: false,
  },
);

const stationSchema = new mongoose.Schema(
  {
    stationNumber: {
      type: Number,
      required: true,
      unique: true,
      min: 1,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    platform: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Platform",
      required: [true, "Platform is required"],
    },

    hourlyRate: {
      type: Number,
      required: true,
      min: 0,
    },
    halfHourlyRate: {
      type: Number,
      required: true,
      min: 0,
    },
    halfCostPerController: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    fullCostPerController: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    controllerCount: {
      type: Number,
      default: 1,
      min: 1,
      max: 4,
    },
    tvSize: {
      type: Number,
      required: true,
    },
    games: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Game",
      },
    ],
    accessories: {
      type: [accessorySchema],
      default: [],
    },
    image: {
      type: String,
      default: "",
    },
    imagePublicId: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: ["Available", "Occupied", "Maintenance", "Inactive"],
      default: "Available",
    },
    currentSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      default: null,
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

stationSchema.index({ stationNumber: 1 }, { unique: true });
stationSchema.index({ name: 1 }, { unique: true });

const Station = mongoose.model("Station", stationSchema);

export default Station;
