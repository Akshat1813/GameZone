import mongoose from "mongoose";
import Station from "../models/Station.js";
import Game from "../models/Game.js";
import Platform from "../models/Platform.js";

const hasOwnProperty = (object, property) =>
  Object.prototype.hasOwnProperty.call(object, property);

const ALLOWED_ADMIN_STATUSES = ["Available", "Maintenance"];

const ALLOWED_STATION_FIELDS = [
  "stationNumber",
  "name",
  "platform",
  "hourlyRate",
  "halfHourlyRate",
  "halfCostPerController",
  "fullCostPerController",
  "controllerCount",
  "tvSize",
  "games",
  "accessories",
  "image",
  "status",
];



const parseStationAccessories = (accessories) => {
  if (accessories === undefined) {
    return undefined;
  }

  let parsedAccessories = accessories;

  if (typeof parsedAccessories === "string") {
    try {
      parsedAccessories = JSON.parse(parsedAccessories);
    } catch {
      throw new Error("Invalid accessories data.");
    }
  }

  if (!Array.isArray(parsedAccessories)) {
    throw new Error("Accessories must be provided as an array.");
  }

  const allowedAccessories = ["VR Headset", "Racing Wheel"];
  const seenAccessories = new Set();

  return parsedAccessories.map((accessory) => {
    if (
      !accessory ||
      typeof accessory !== "object" ||
      Array.isArray(accessory)
    ) {
      throw new Error("Invalid accessory configuration.");
    }

    const { name, hourlyRate, halfHourlyRate } = accessory;

    if (!allowedAccessories.includes(name)) {
      throw new Error(`Invalid accessory: ${name}`);
    }

    if (seenAccessories.has(name)) {
      throw new Error(`${name} has been added more than once.`);
    }

    seenAccessories.add(name);

    const parsedHourlyRate = Number(hourlyRate);
    const parsedHalfHourlyRate = Number(halfHourlyRate);

    if (
      !Number.isFinite(parsedHourlyRate) ||
      parsedHourlyRate < 0 ||
      !Number.isFinite(parsedHalfHourlyRate) ||
      parsedHalfHourlyRate < 0
    ) {
      throw new Error(`${name}: Invalid accessory pricing.`);
    }

    return {
      name,
      hourlyRate: parsedHourlyRate,
      halfHourlyRate: parsedHalfHourlyRate,
    };
  });
};


const getAllowedStationData = (stationData) => {
  const allowedData = {};

  ALLOWED_STATION_FIELDS.forEach((field) => {
    if (hasOwnProperty(stationData, field)) {
      allowedData[field] =
        field === "accessories"
          ? parseStationAccessories(stationData[field])
          : stationData[field];
    }
  });

  return allowedData;
};


const validateStationGames = async (games, platform) => {
  const platformData = await Platform.findOne({
    _id: platform,
    isActive: true,
  });

  if (!platformData) {
    throw new Error("Selected platform is invalid or inactive");
  }

  if (!games || games.length === 0) {
    return;
  }

  const gameData = await Game.find({
    _id: { $in: games },
  });

  if (gameData.length !== games.length) {
    throw new Error("One or more selected games do not exist");
  }

  const incompatibleGame = gameData.find(
    (game) =>
      !(game.platforms || []).some((supportedPlatform) =>
        supportedPlatform.equals(platformData._id),
      ),
  );

  if (incompatibleGame) {
    throw new Error(
      `${incompatibleGame.name} does not support ${platformData.name}. Please select compatible games.`,
    );
  }
};
// Create a new station
export const createStationService = async (stationData) => {
  const {
    stationNumber,
    name,
    platform,
    hourlyRate,
    halfHourlyRate,
    controllerCount,
    tvSize,
    games,
    status,
  } = stationData;

  if (
    stationNumber === undefined ||
    !name ||
    !platform ||
    hourlyRate === undefined ||
    halfHourlyRate === undefined ||
    controllerCount === undefined ||
    tvSize === undefined
  ) {
    throw new Error("All fields are required");
  }

  if (status && !ALLOWED_ADMIN_STATUSES.includes(status)) {
    throw new Error(
      "A station can only be created with Available or Maintenance status.",
    );
  }

  const existingStation = await Station.findOne({ stationNumber });

  if (existingStation) {
    throw new Error("Station with this number already exists");
  }

  await validateStationGames(games, platform);

  // Only explicitly allowed fields are saved.
  // isActive and currentSession are controlled by the system.
  const allowedData = getAllowedStationData(stationData);

  if (stationData.imagePublicId) {
  allowedData.imagePublicId = stationData.imagePublicId;
}

  const station = await Station.create({
    ...allowedData,
    status: status || "Available",
    isActive: true,
    currentSession: null,
  });

  await station.populate([
  {
    path: "games",
    populate: {
      path: "platforms",
      select: "name",
    },
  },
  {
    path: "platform",
    select: "name",
  },
]);

return station;
};

// Get all active stations (public)
export const getAllStationsService = async () => {
  const stations = await Station.find({ isActive: true })
    .sort({ stationNumber: 1 })
    .populate({
  path: "games",
  populate: {
    path: "platforms",
    select: "name",
  },
})
.populate("platform", "name");

  if (!stations || stations.length === 0) {
    throw new Error("No stations found");
  }

  return stations;
};

// Get a station by ID
export const getStationByIdService = async (stationId) => {
  if (!mongoose.Types.ObjectId.isValid(stationId)) {
    throw new Error("Invalid station ID");
  }

  const station = await Station.findById(stationId).populate({
  path: "games",
  populate: {
    path: "platforms",
    select: "name",
  },
})
.populate("platform", "name");

  if (!station) {
    throw new Error("Station not found");
  }

  return station;
};

// Update a station
export const updateStationService = async (stationId, stationData) => {
  if (!mongoose.Types.ObjectId.isValid(stationId)) {
    throw new Error("Invalid station ID");
  }

  const station = await Station.findById(stationId);

  if (!station) {
    throw new Error("Station not found");
  }

  // Prevent direct modification of system-controlled fields.
  if (
    hasOwnProperty(stationData, "isActive") ||
    hasOwnProperty(stationData, "currentSession")
  ) {
    throw new Error(
      "Station activation and session details cannot be modified directly.",
    );
  }

  // Admins cannot manually set Occupied or Inactive.
  if (
    hasOwnProperty(stationData, "status") &&
    !ALLOWED_ADMIN_STATUSES.includes(stationData.status)
  ) {
    throw new Error(
      "Station status can only be changed to Available or Maintenance.",
    );
  }

  // An occupied station's status cannot be changed manually.
  if (station.status === "Occupied" && hasOwnProperty(stationData, "status")) {
    throw new Error(
      "An occupied station's status cannot be changed while a session is active.",
    );
  }

  if (stationData.stationNumber !== undefined) {
    const stationWithSameNumber = await Station.findOne({
      stationNumber: stationData.stationNumber,
      _id: { $ne: stationId },
    });

    if (stationWithSameNumber) {
      throw new Error("Station with this number already exists");
    }
  }

  const updatedPlatform = stationData.platform ?? station.platform;
  const updatedGames = stationData.games ?? station.games;

  await validateStationGames(updatedGames, updatedPlatform);

  // Ignore any fields not explicitly allowed for admin updates.
  const allowedData = getAllowedStationData(stationData);
  if (Object.prototype.hasOwnProperty.call(stationData, "imagePublicId")) {
  allowedData.imagePublicId = stationData.imagePublicId;
}


  const updatedStation = await Station.findByIdAndUpdate(
    stationId,
    allowedData,
    {
      new: true,
      runValidators: true,
    },
  ).populate({
  path: "games",
  populate: {
    path: "platforms",
    select: "name",
  },
})
.populate("platform", "name");

  return updatedStation;
};

// Soft-delete a station
export const deleteStationService = async (stationId) => {
  if (!mongoose.Types.ObjectId.isValid(stationId)) {
    throw new Error("Invalid station ID");
  }

  const station = await Station.findById(stationId);

  if (!station) {
    throw new Error("Station not found");
  }

  // Never deactivate a station associated with an active session.
  if (station.status === "Occupied" || station.currentSession) {
    throw new Error("Cannot deactivate a station while a session is active.");
  }

  station.isActive = false;
  station.status = "Inactive";

  await station.save();

  return { message: "Station deleted successfully" };
};

// Get all stations for admin (active and inactive)
export const getAllStationsAdminService = async () => {
  return await Station.find().sort({ stationNumber: 1 }).populate({
  path: "games",
  populate: {
    path: "platforms",
    select: "name",
  },
})
.populate("platform", "name");
};

// Restore an inactive station
export const restoreStationService = async (stationId) => {
  if (!mongoose.Types.ObjectId.isValid(stationId)) {
    throw new Error("Invalid station ID");
  }

  const station = await Station.findOne({
    _id: stationId,
    isActive: false,
  });

  if (!station) {
    throw new Error("Inactive station not found");
  }

  // Do not clear a session reference during restoration.
  if (station.currentSession) {
    throw new Error(
      "Cannot restore this station while it is linked to a session.",
    );
  }

  station.isActive = true;
  station.status = "Available";

  await station.save();

  return await station.populate({
  path: "games",
  populate: {
    path: "platforms",
    select: "name",
  },
})
};
