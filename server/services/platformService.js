
import Platform from "../models/Platform.js";
import Game from "../models/Game.js";
import Station from "../models/Station.js";

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const checkPlatformUsage = async (platformId) => {
  const [assignedGame, assignedStation] = await Promise.all([
    Game.exists({ platforms: platformId }),
    Station.exists({ platform: platformId }),
  ]);

  if (assignedGame || assignedStation) {
    throw createError(
      "This platform is currently assigned to games or stations. Update those assignments before deactivating it.",
      409,
    );
  }
};

export const createPlatformService = async (platformData) => {
  const existingPlatform = await Platform.findOne({
    name: platformData.name.trim(),
  }).collation({
    locale: "en",
    strength: 2,
  });

  if (existingPlatform) {
    throw createError("A platform with this name already exists", 409);
  }

  return Platform.create({
    name: platformData.name.trim(),
    image: platformData.image?.trim() || "",
  });
};

export const getActivePlatformsService = async () => {
  return Platform.find({ isActive: true }).sort({
    name: 1,
  });
};

export const getAllPlatformsService = async () => {
  return Platform.find().sort({
    name: 1,
  });
};

export const getPlatformByIdService = async (platformId) => {
  const platform = await Platform.findById(platformId);

  if (!platform) {
    throw createError("Platform not found", 404);
  }

  return platform;
};

export const updatePlatformService = async (
  platformId,
  updateData,
) => {
  const platform = await Platform.findById(platformId);

  if (!platform) {
    throw createError("Platform not found", 404);
  }

  if (updateData.name !== undefined) {
    const duplicate = await Platform.findOne({
      name: updateData.name.trim(),
      _id: { $ne: platformId },
    }).collation({
      locale: "en",
      strength: 2,
    });

    if (duplicate) {
      throw createError("A platform with this name already exists", 409);
    }

    platform.name = updateData.name.trim();
  }

  if (updateData.image !== undefined) {
    platform.image = updateData.image.trim();
  }

  if (updateData.isActive === false && platform.isActive) {
    await checkPlatformUsage(platformId);
  }

  if (updateData.isActive !== undefined) {
    platform.isActive = updateData.isActive;
  }

  await platform.save();

  return platform;
};

export const deletePlatformService = async (platformId) => {
  const platform = await Platform.findById(platformId);

  if (!platform) {
    throw createError("Platform not found", 404);
  }

  if (platform.isActive) {
    await checkPlatformUsage(platformId);
  }

  platform.isActive = false;
  await platform.save();

  return platform;
};
