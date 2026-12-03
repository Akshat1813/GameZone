import User from "../models/User.js";
import { changePasswordService } from "../services/changePasswordService.js";
import { getUserService } from "../services/getUserService.js";
import { loginUserService } from "../services/loginUserService.js";
import { registerUserService } from "../services/registerUserService.js";
import { updateUserService } from "../services/updateUserService.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/cloudinaryUpload.js";
import generateToken from "../utils/generateToken.js";

export const registerUser = async (req, res) => {
  try {
    const data = await registerUserService(req.body);
    // console.log(data);
    res.status(201).json(data);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const loginUser = async (req, res) => {
  try {
    const data = await loginUserService(req.body);

    res.status(200).json(data);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getUser = async (req, res) => {
  try {
    const user = await getUserService(req.user.id);
    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const updateUser = async (req, res) => {
  try {
    const user = await updateUserService(req.user.id, req.body);
    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


export const updateProfilePicture = async (req, res) => {
  let uploadedAsset;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a profile picture",
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const oldPublicId = user.profilePicturePublicId;

    uploadedAsset = await uploadToCloudinary(
      req.file.buffer,
      "profile-pictures",
    );

    user.profilePicture = uploadedAsset.url;
    user.profilePicturePublicId = uploadedAsset.publicId;

    await user.save();

    // Delete the previous Cloudinary image only after saving the new one.
    if (oldPublicId) {
      try {
        await deleteFromCloudinary(oldPublicId);
      } catch (deleteError) {
        console.error(
          "Failed to delete previous profile picture:",
          deleteError.message,
        );
      }
    }

    return res.status(200).json(user);
  } catch (error) {
    // Clean up the newly uploaded image if saving the user failed.
    if (uploadedAsset?.publicId) {
      try {
        await deleteFromCloudinary(uploadedAsset.publicId);
      } catch (deleteError) {
        console.error(
          "Failed to clean up uploaded profile picture:",
          deleteError.message,
        );
      }
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


export const changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const user = await changePasswordService(
      req.user.id,
      oldPassword,
      newPassword,
    );
    res.status(200).json({ messsage: "Password changed successfully" });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
