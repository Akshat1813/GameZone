import {
  createStationService,
  deleteStationService,
  getAllStationsService,
  getStationByIdService,
  updateStationService,
  getAllStationsAdminService,
  restoreStationService,
} from "../services/stationService.js";

import Station from "../models/Station.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/cloudinaryUpload.js";

export const createStation = async (req, res) => {
  let uploadedAsset;

  try {
    const stationData = { ...req.body };

    // Multipart form data sends arrays as strings.
    if (typeof stationData.games === "string") {
      stationData.games = JSON.parse(stationData.games);
    }

    if (typeof stationData.accessories === "string") {
      stationData.accessories = JSON.parse(stationData.accessories);
    }

    if (req.file) {
      uploadedAsset = await uploadToCloudinary(
        req.file.buffer,
        "station-images",
      );

      stationData.image = uploadedAsset.url;
      stationData.imagePublicId = uploadedAsset.publicId;
    }

    const newStation = await createStationService(stationData);

    return res.status(201).json(newStation);
  } catch (error) {
    if (uploadedAsset?.publicId) {
      try {
        await deleteFromCloudinary(uploadedAsset.publicId);
      } catch (cleanupError) {
        console.error("Cloudinary cleanup failed:", cleanupError.message);
      }
    }

    return res.status(400).json({ message: error.message });
  }
};

export const getAllStations = async (req, res) => {
  try {
    const stations = await getAllStationsService();
    res.status(200).json(stations);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const getStationById = async (req, res) => {
  try {
    const station = await getStationByIdService(req.params.id);
    res.status(200).json(station);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const updateStation = async (req, res) => {
  let uploadedAsset;

  try {
    const stationData = { ...req.body };

    if (typeof stationData.games === "string") {
      stationData.games = JSON.parse(stationData.games);
    }
    if (typeof stationData.accessories === "string") {
      stationData.accessories = JSON.parse(stationData.accessories);
    }

    const existingStation = await Station.findById(req.params.id);

    if (!existingStation) {
      return res.status(404).json({ message: "Station not found" });
    }

    const oldPublicId = existingStation.imagePublicId;

    const shouldRemoveImage = stationData.removeImage === "true" && !req.file;

    if (req.file) {
      uploadedAsset = await uploadToCloudinary(
        req.file.buffer,
        "station-images",
      );

      stationData.image = uploadedAsset.url;
      stationData.imagePublicId = uploadedAsset.publicId;
    } else if (shouldRemoveImage) {
      stationData.image = "";
      stationData.imagePublicId = "";
    }

    const updatedStation = await updateStationService(
      req.params.id,
      stationData,
    );

    // Delete the previous Cloudinary image only after DB update succeeds.
    if ((uploadedAsset || shouldRemoveImage) && oldPublicId) {
      try {
        await deleteFromCloudinary(oldPublicId);
      } catch (cleanupError) {
        console.error(
          "Failed to delete previous station image:",
          cleanupError.message,
        );
      }
    }

    return res.status(200).json(updatedStation);
  } catch (error) {
    // Clean up the newly uploaded image if the station update fails.
    if (uploadedAsset?.publicId) {
      try {
        await deleteFromCloudinary(uploadedAsset.publicId);
      } catch (cleanupError) {
        console.error("Cloudinary cleanup failed:", cleanupError.message);
      }
    }

    return res.status(400).json({ message: error.message });
  }
};

export const deleteStation = async (req, res) => {
  try {
    const deletedStation = await deleteStationService(req.params.id);
    res.status(200).json(deletedStation);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Get all stations for admin
export const getAllStationsAdmin = async (req, res) => {
  try {
    const stations = await getAllStationsAdminService();
    res.status(200).json(stations);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Restore an inactive station
export const restoreStation = async (req, res) => {
  try {
    const restoredStation = await restoreStationService(req.params.id);
    res.status(200).json(restoredStation);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};
