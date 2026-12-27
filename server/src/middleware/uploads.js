const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const AppError = require("../utils/AppError");

const UPLOAD_ROOT = path.join(__dirname, "../../uploads");
const MB = 1024 * 1024;

/**
 * Files get a random name, so the disk holds no username or user ID.
 * No route serves the folder directly. Each download has a permission check.
 */
const createUpload = ({ folder, extensions, maxSizeMb }) => {
  const directory = path.join(UPLOAD_ROOT, folder);
  fs.mkdirSync(directory, { recursive: true });

  const extensionOf = (file) => path.extname(file.originalname).toLowerCase();

  return multer({
    storage: multer.diskStorage({
      destination: directory,
      filename: (req, file, done) =>
        done(null, `${crypto.randomUUID()}${extensionOf(file)}`),
    }),
    limits: { fileSize: maxSizeMb * MB },
    fileFilter: (req, file, done) =>
      extensions.includes(extensionOf(file))
        ? done(null, true)
        : done(new AppError(400, "File type not allowed")),
  });
};

/** basename() prevents a stored name from pointing outside the folder. */
const uploadPath = (folder, fileName) =>
  path.join(UPLOAD_ROOT, folder, path.basename(fileName));

const removeUpload = (folder, fileName) =>
  fs.promises.rm(uploadPath(folder, fileName), { force: true });

module.exports = { createUpload, uploadPath, removeUpload };
