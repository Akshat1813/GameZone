
import Game from "../models/Game.js";
import Platform from "../models/Platform.js";

const validatePlatforms = async (platforms) => {
  if (!Array.isArray(platforms) || platforms.length === 0) {
    throw new Error("At least one platform is required");
  }

  const platformIds = platforms.map((platform) => String(platform));

  if (new Set(platformIds).size !== platformIds.length) {
    throw new Error("Duplicate platforms are not allowed");
  }

  const validPlatforms = await Platform.find({
    _id: { $in: platformIds },
    isActive: true,
  }).select("_id");

  if (validPlatforms.length !== platformIds.length) {
    throw new Error("One or more selected platforms are invalid or inactive");
  }

  return platformIds;
};

export const createGameService = async (gameData) => {
  const { name, description, genre, platforms } = gameData;

  if (
    !name ||
    !description ||
    !genre ||
    !Array.isArray(genre)
  ) {
    throw new Error("Name, description and genre are required");
  }

  await validatePlatforms(platforms);

  const game = await Game.create({
    ...gameData,
    platforms,
  });

  return game;
};


export const getAllGamesService = async () => {
  return await Game.find({ isDeleted: false })
    .populate("platforms", "name")
    .sort({
      createdAt: -1,
    });
};


export const getGameByIdService = async (gameId) => {
  const game = await Game.findOne({
    _id: gameId,
    isDeleted: false,
  }).populate("platforms", "name");

  if (!game) {
    throw new Error("Game not found");
  }

  return game;
};

export const updateGameService = async (gameId, gameData) => {
  const game = await Game.findOne({
    _id: gameId,
    isDeleted: false,
  });

  if (!game) {
    throw new Error("Game not found");
  }

  const updatedData = { ...gameData };

  if (Object.prototype.hasOwnProperty.call(gameData, "platforms")) {
    await validatePlatforms(gameData.platforms);
  }

  const updatedGame = await Game.findByIdAndUpdate(
    gameId,
    updatedData,
    {
      returnDocument: "after",
      runValidators: true,
    }
  );

  return updatedGame;
};

// Soft delete a game
export const deleteGameService = async (gameId) => {
  const game = await Game.findOne({
    _id: gameId,
    isDeleted: false,
  });

  if (!game) {
    throw new Error("Game not found");
  }

  await Game.findByIdAndUpdate(gameId, {
    isDeleted: true,
    available: false,
  });

  return {
    message: "Game deleted successfully",
  };
};

// Get all deleted games
export const getDeletedGamesService = async () => {
  return await Game.find({
    isDeleted: true,
  }).sort({
    updatedAt: -1,
    name: 1,
  });
};

// Restore a deleted game
export const restoreGameService = async (gameId) => {
  const game = await Game.findOne({
    _id: gameId,
    isDeleted: true,
  });

  if (!game) {
    throw new Error("Deleted game not found");
  }

  const restoredGame = await Game.findByIdAndUpdate(
    gameId,
    {
      isDeleted: false,
      available: true,
    },
    {
      returnDocument: "after",
      runValidators: true,
    }
  );

  return restoredGame;
};
