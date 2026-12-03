
import {
  createPlatformService,
  getActivePlatformsService,
  getAllPlatformsService,
  getPlatformByIdService,
  updatePlatformService,
  deletePlatformService,
} from "../services/platformService.js";

const handleError = (res, error) => {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A platform with this name already exists",
    });
  }

  return res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || "Internal server error",
  });
};

export const createPlatform = async (req, res) => {
  try {
    const platform = await createPlatformService(req.body);

    return res.status(201).json({
      success: true,
      message: "Platform created successfully",
      data: platform,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getActivePlatforms = async (req, res) => {
  try {
    const platforms = await getActivePlatformsService();

    return res.status(200).json(platforms);
  } catch (error) {
    return handleError(res, error);
  }
};

export const getAllPlatforms = async (req, res) => {
  try {
    const platforms = await getAllPlatformsService();

    return res.status(200).json({
      success: true,
      count: platforms.length,
      data: platforms,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getPlatformById = async (req, res) => {
  try {
    const platform = await getPlatformByIdService(req.params.platformId);

    return res.status(200).json({
      success: true,
      data: platform,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updatePlatform = async (req, res) => {
  try {
    const platform = await updatePlatformService(
      req.params.platformId,
      req.body,
    );

    return res.status(200).json({
      success: true,
      message: "Platform updated successfully",
      data: platform,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const deletePlatform = async (req, res) => {
  try {
    const platform = await deletePlatformService(req.params.platformId);

    return res.status(200).json({
      success: true,
      message: "Platform deactivated successfully",
      data: platform,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
