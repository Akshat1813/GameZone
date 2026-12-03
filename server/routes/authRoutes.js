import express from "express";
import { registerUser, loginUser, getUser, updateUser, changePassword, updateProfilePicture } from "../controllers/authController.js";
import { auth } from "../middlewares/authMiddleware.js";
import uploadProfilePicture from "../middlewares/uploadMiddleware.js";

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/me", auth, getUser);
router.put("/me", auth, updateUser);
router.post(
  "/me/profile-picture",
  auth,
  uploadProfilePicture.single("profilePicture"),
  updateProfilePicture,
);
router.put("/me/change-password", auth, changePassword);
export default router;