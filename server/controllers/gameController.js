
import {
  createGameService,
  deleteGameService,
  getAllGamesService,
  getGameByIdService,
  updateGameService,
  getDeletedGamesService,
  restoreGameService,
} from "../services/gameService.js";

import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/cloudinaryUpload.js";

// Parse JSON array fields received through FormData.
const parseArrayField = (value, fieldName, defaultValue = []) => {
  if (value === undefined) {
    return defaultValue;
  }

  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value === "string") {
    if (!value.trim()) {
      return [];
    }

    try {
      const parsed = JSON.parse(value);

      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      throw new Error(`Invalid ${fieldName} format`);
    }
  }

  throw new Error(`Invalid ${fieldName} format`);
};

// Convert FormData scalar values into their expected types.
const normalizeGameData = (body) => {
  const data = { ...body };

  ["genre", "platforms", "supportedAccessories"].forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      data[field] = parseArrayField(data[field], field);
    }
  });

  ["localMultiplayer", "gameRating"].forEach((field) => {
    if (data[field] !== undefined) {
      data[field] = Number(data[field]);
    }
  });

  if (data.available !== undefined) {
    if (data.available === "true") {
      data.available = true;
    } else if (data.available === "false") {
      data.available = false;
    }
  }

  return data;
};

// Upload one file and track it for cleanup if the DB operation fails.
const uploadGameAsset = async (
  file,
  folder,
  resourceType,
  uploadedAssets,
) => {
  const result = await uploadToCloudinary(
    file.buffer,
    folder,
    resourceType,
  );

  uploadedAssets.push({
    publicId: result.publicId,
    resourceType,
  });

  return result;
};

// Upload multiple files sequentially.
const uploadMultipleGameAssets = async (
  files,
  folder,
  resourceType,
  uploadedAssets,
) => {
  const results = [];

  for (const file of files) {
    const result = await uploadGameAsset(
      file,
      folder,
      resourceType,
      uploadedAssets,
    );

    results.push(result);
  }

  return results;
};

// Remove newly uploaded assets if saving the game fails.
const cleanupUploadedAssets = async (assets) => {
  await Promise.allSettled(
    assets.map((asset) =>
      deleteFromCloudinary(asset.publicId, asset.resourceType),
    ),
  );
};

// Delete old assets that are no longer referenced by the updated game.
const deleteRemovedAssets = async (oldAssets, newAssets) => {
  const newPublicIds = new Set(
    newAssets.map((asset) => asset.publicId).filter(Boolean),
  );

  const removedAssets = oldAssets.filter(
    (asset) =>
      asset.publicId &&
      !newPublicIds.has(asset.publicId),
  );

  await Promise.allSettled(
    removedAssets.map((asset) =>
      deleteFromCloudinary(asset.publicId, asset.resourceType),
    ),
  );
};

// Build a media list from existing URLs and their aligned public IDs.
const buildExistingMedia = (urls = [], publicIds = []) => {
  return urls.map((url, index) => ({
    url,
    publicId: publicIds[index] || "",
  }));
};

// Retain only media that already belongs to this game.
const getRetainedMedia = (
  existingMedia,
  requestedUrls,
  fieldName,
) => {
  const usedIndexes = new Set();

  return requestedUrls.map((url) => {
    const index = existingMedia.findIndex(
      (asset, assetIndex) =>
        asset.url === url && !usedIndexes.has(assetIndex),
    );

    if (index === -1) {
      throw new Error(`Invalid ${fieldName} selection`);
    }

    usedIndexes.add(index);

    return existingMedia[index];
  });
};

export const createGame = async (req, res) => {
  const uploadedAssets = [];

  try {
    const gameData = normalizeGameData(req.body);
    const files = req.files || {};

    const isMultipart = req.is("multipart/form-data");

    if (isMultipart) {
      delete gameData.coverImage;
      delete gameData.gameScreenshots;
      delete gameData.gameClips;
    }

    const coverFile = files.coverImage?.[0];

    const uploadedCover = coverFile
      ? await uploadGameAsset(
          coverFile,
          "games/covers",
          "image",
          uploadedAssets,
        )
      : null;

    const uploadedScreenshots = await uploadMultipleGameAssets(
      files.gameScreenshots || [],
      "games/screenshots",
      "image",
      uploadedAssets,
    );

    const uploadedClips = await uploadMultipleGameAssets(
      files.gameClips || [],
      "games/clips",
      "video",
      uploadedAssets,
    );

    if (isMultipart) {
      gameData.coverImage = uploadedCover?.url || "";
      gameData.coverImagePublicId = uploadedCover?.publicId || "";

      gameData.gameScreenshots = uploadedScreenshots.map(
        (asset) => asset.url,
      );

      gameData.gameScreenshotPublicIds = uploadedScreenshots.map(
        (asset) => asset.publicId,
      );

      gameData.gameClips = uploadedClips.map(
        (asset) => asset.url,
      );

      gameData.gameClipPublicIds = uploadedClips.map(
        (asset) => asset.publicId,
      );
    } else {
      // Backward compatibility for the existing JSON-based frontend.
      gameData.coverImagePublicId = "";

      gameData.gameScreenshotPublicIds = (
        gameData.gameScreenshots || []
      ).map(() => "");

      gameData.gameClipPublicIds = (
        gameData.gameClips || []
      ).map(() => "");
    }

    const game = await createGameService(gameData);

    res.status(201).json(game);
  } catch (error) {
    await cleanupUploadedAssets(uploadedAssets);

    res.status(400).json({
      message: error.message,
    });
  }
};

export const getAllGames = async (req, res) => {
  try {
    const games = await getAllGamesService();

    res.status(200).json(games);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

export const getGameById = async (req, res) => {
  try {
    const game = await getGameByIdService(req.params.id);

    res.status(200).json(game);
  } catch (error) {
    res.status(404).json({
      message: error.message,
    });
  }
};

export const updateGame = async (req, res) => {
  const uploadedAssets = [];

  try {
    const existingGame = await getGameByIdService(req.params.id);

    const gameData = normalizeGameData(req.body);
    const files = req.files || {};

    const isMultipart = req.is("multipart/form-data");

    const oldAssets = [
      ...(existingGame.coverImagePublicId
        ? [
            {
              publicId: existingGame.coverImagePublicId,
              resourceType: "image",
            },
          ]
        : []),

      ...buildExistingMedia(
        existingGame.gameScreenshots,
        existingGame.gameScreenshotPublicIds,
      )
        .filter((asset) => asset.publicId)
        .map((asset) => ({
          publicId: asset.publicId,
          resourceType: "image",
        })),

      ...buildExistingMedia(
        existingGame.gameClips,
        existingGame.gameClipPublicIds,
      )
        .filter((asset) => asset.publicId)
        .map((asset) => ({
          publicId: asset.publicId,
          resourceType: "video",
        })),
    ];

    let newAssets = [];

    if (isMultipart) {
      // COVER IMAGE

      const coverFile = files.coverImage?.[0];

      if (coverFile) {
        const uploadedCover = await uploadGameAsset(
          coverFile,
          "games/covers",
          "image",
          uploadedAssets,
        );

        gameData.coverImage = uploadedCover.url;
        gameData.coverImagePublicId = uploadedCover.publicId;
      } else if (
        req.body.removeCoverImage === "true" ||
        req.body.removeCoverImage === true
      ) {
        gameData.coverImage = "";
        gameData.coverImagePublicId = "";
      } else {
        delete gameData.coverImage;
        delete gameData.coverImagePublicId;
      }

      // SCREENSHOTS

      const existingScreenshots = buildExistingMedia(
        existingGame.gameScreenshots,
        existingGame.gameScreenshotPublicIds,
      );

      const keepScreenshots =
        req.body.keepGameScreenshots !== undefined
          ? parseArrayField(
              req.body.keepGameScreenshots,
              "kept screenshots",
            )
          : existingScreenshots.map((asset) => asset.url);

      const retainedScreenshots = getRetainedMedia(
        existingScreenshots,
        keepScreenshots,
        "screenshot",
      );

      const uploadedScreenshots = await uploadMultipleGameAssets(
        files.gameScreenshots || [],
        "games/screenshots",
        "image",
        uploadedAssets,
      );

      const finalScreenshots = [
        ...retainedScreenshots,
        ...uploadedScreenshots.map((asset) => ({
          url: asset.url,
          publicId: asset.publicId,
        })),
      ];

      gameData.gameScreenshots = finalScreenshots.map(
        (asset) => asset.url,
      );

      gameData.gameScreenshotPublicIds = finalScreenshots.map(
        (asset) => asset.publicId,
      );

      // VIDEO CLIPS

      const existingClips = buildExistingMedia(
        existingGame.gameClips,
        existingGame.gameClipPublicIds,
      );

      const keepClips =
        req.body.keepGameClips !== undefined
          ? parseArrayField(
              req.body.keepGameClips,
              "kept clips",
            )
          : existingClips.map((asset) => asset.url);

      const retainedClips = getRetainedMedia(
        existingClips,
        keepClips,
        "clip",
      );

      const uploadedClips = await uploadMultipleGameAssets(
        files.gameClips || [],
        "games/clips",
        "video",
        uploadedAssets,
      );

      const finalClips = [
        ...retainedClips,
        ...uploadedClips.map((asset) => ({
          url: asset.url,
          publicId: asset.publicId,
        })),
      ];

      gameData.gameClips = finalClips.map(
        (asset) => asset.url,
      );

      gameData.gameClipPublicIds = finalClips.map(
        (asset) => asset.publicId,
      );

      delete gameData.removeCoverImage;
      delete gameData.keepGameScreenshots;
      delete gameData.keepGameClips;

      // Collect the final media references for old-asset cleanup.
      newAssets = [
        ...(gameData.coverImagePublicId
          ? [
              {
                publicId: gameData.coverImagePublicId,
                resourceType: "image",
              },
            ]
          : []),

        ...finalScreenshots
          .filter((asset) => asset.publicId)
          .map((asset) => ({
            publicId: asset.publicId,
            resourceType: "image",
          })),

        ...finalClips
          .filter((asset) => asset.publicId)
          .map((asset) => ({
            publicId: asset.publicId,
            resourceType: "video",
          })),
      ];
    } else {
      // JSON updates remain supported for availability and other fields.

      if (
        Object.prototype.hasOwnProperty.call(gameData, "coverImage")
      ) {
        if (gameData.coverImage === existingGame.coverImage) {
          gameData.coverImagePublicId =
            existingGame.coverImagePublicId || "";
        } else {
          gameData.coverImagePublicId = "";
        }
      }

      if (
        Object.prototype.hasOwnProperty.call(
          gameData,
          "gameScreenshots",
        )
      ) {
        const requestedScreenshots = parseArrayField(
          gameData.gameScreenshots,
          "gameScreenshots",
        );

        const retainedScreenshots = getRetainedMedia(
          buildExistingMedia(
            existingGame.gameScreenshots,
            existingGame.gameScreenshotPublicIds,
          ),
          requestedScreenshots,
          "screenshot",
        );

        gameData.gameScreenshotPublicIds = retainedScreenshots.map(
          (asset) => asset.publicId,
        );

        gameData.gameScreenshots = requestedScreenshots;
      }

      if (
        Object.prototype.hasOwnProperty.call(
          gameData,
          "gameClips",
        )
      ) {
        const requestedClips = parseArrayField(
          gameData.gameClips,
          "gameClips",
        );

        const retainedClips = getRetainedMedia(
          buildExistingMedia(
            existingGame.gameClips,
            existingGame.gameClipPublicIds,
          ),
          requestedClips,
          "clip",
        );

        gameData.gameClipPublicIds = retainedClips.map(
          (asset) => asset.publicId,
        );

        gameData.gameClips = requestedClips;
      }

      newAssets = [
        ...(gameData.coverImagePublicId !== undefined
          ? gameData.coverImagePublicId
            ? [
                {
                  publicId: gameData.coverImagePublicId,
                  resourceType: "image",
                },
              ]
            : []
          : existingGame.coverImagePublicId
            ? [
                {
                  publicId: existingGame.coverImagePublicId,
                  resourceType: "image",
                },
              ]
            : []),

        ...(
          gameData.gameScreenshotPublicIds ??
          existingGame.gameScreenshotPublicIds ??
          []
        )
          .filter(Boolean)
          .map((publicId) => ({
            publicId,
            resourceType: "image",
          })),

        ...(
          gameData.gameClipPublicIds ??
          existingGame.gameClipPublicIds ??
          []
        )
          .filter(Boolean)
          .map((publicId) => ({
            publicId,
            resourceType: "video",
          })),
      ];
    }

    const updatedGame = await updateGameService(
      req.params.id,
      gameData,
    );

    // Only delete old Cloudinary assets after the DB update succeeds.
    await deleteRemovedAssets(oldAssets, newAssets);

    res.status(200).json(updatedGame);
  } catch (error) {
    await cleanupUploadedAssets(uploadedAssets);

    res.status(404).json({
      message: error.message,
    });
  }
};

export const deleteGameById = async (req, res) => {
  try {
    const result = await deleteGameService(req.params.id);

    res.status(200).json(result);
  } catch (error) {
    res.status(404).json({
      message: error.message,
    });
  }
};

export const getDeletedGames = async (req, res) => {
  try {
    const games = await getDeletedGamesService();

    res.status(200).json(games);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

export const restoreGame = async (req, res) => {
  try {
    const game = await restoreGameService(req.params.id);

    res.status(200).json(game);
  } catch (error) {
    res.status(404).json({
      message: error.message,
    });
  }
};
