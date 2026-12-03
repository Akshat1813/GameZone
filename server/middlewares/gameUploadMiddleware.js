
import multer from "multer";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_VIDEO_SIZE = 30 * 1024 * 1024;

const allowedImageTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const allowedVideoTypes = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (file.fieldname === "coverImage" || file.fieldname === "gameScreenshots") {
    if (allowedImageTypes.includes(file.mimetype)) {
      return cb(null, true);
    }

    return cb(
      new Error("Game images must be JPEG, PNG, or WebP"),
      false,
    );
  }

  if (file.fieldname === "gameClips") {
    if (allowedVideoTypes.includes(file.mimetype)) {
      return cb(null, true);
    }

    return cb(
      new Error("Game clips must be MP4, WebM, or MOV videos"),
      false,
    );
  }

  cb(new Error("Invalid game media field"), false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_VIDEO_SIZE,
    files: 9,
  },
}).fields([
  {
    name: "coverImage",
    maxCount: 1,
  },
  {
    name: "gameScreenshots",
    maxCount: 5,
  },
  {
    name: "gameClips",
    maxCount: 3,
  },
]);

const gameUploadMiddleware = (req, res, next) => {
  upload(req, res, (error) => {
    if (error) {
      return res.status(400).json({
        message: error.message,
      });
    }

    const files = Object.values(req.files || {}).flat();

    const oversizedImage = files.find(
      (file) =>
        file.fieldname !== "gameClips" &&
        file.size > MAX_IMAGE_SIZE,
    );

    if (oversizedImage) {
      return res.status(400).json({
        message: "Game images cannot exceed 5 MB each",
      });
    }

    next();
  });
};

export default gameUploadMiddleware;
