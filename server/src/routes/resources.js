const express = require("express");
const router = express.Router();

const {
  createResource,
  getResources,
  getResource,
  updateResource,
  deleteResource,
  rateResource,
  bookmarkResource,
  getMyBookmarks,
  approveResource,
  rejectResource,
  getPendingResources,
  upload,
  requireAuthor,
  getResourceFile,
  createResourceValidation,
  ratingValidation,
} = require("../controllers/resourceController");

const { authenticate, authorize, optionalAuth } = require("../middleware/auth");
const { rateLimiters } = require("../middleware/security");

router.get("/", optionalAuth, getResources);
router.get("/my-bookmarks", authenticate, getMyBookmarks);
router.get("/pending", authenticate, authorize("admin"), getPendingResources);
router.get("/:resourceId", optionalAuth, getResource);
router.get("/:resourceId/file", optionalAuth, getResourceFile);

router.use(authenticate);

router.post(
  "/",
  requireAuthor,
  rateLimiters.upload,
  upload.single("file"),
  createResourceValidation,
  createResource
);
router.put("/:resourceId", updateResource);
router.delete("/:resourceId", deleteResource);
router.post("/:resourceId/rate", ratingValidation, rateResource);
router.post("/:resourceId/bookmark", bookmarkResource);
router.post("/:resourceId/approve", authorize("admin"), approveResource);
router.post("/:resourceId/reject", authorize("admin"), rejectResource);

module.exports = router;
