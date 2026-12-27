const express = require("express");
const router = express.Router();

const {
  applyForVerification,
  getVerificationStatus,
  approveVerification,
  rejectVerification,
  getPendingVerifications,
  getCounselors,
  updateAvailability,
  updateSpecializations,
  getCounselorStats,
  upload,
  verificationValidation,
  specializationsValidation,
  availabilityValidation,
  requireApplicant,
  requireCounselor,
  getVerificationDocument,
} = require("../controllers/counselorController");

const { authenticate, authorize } = require("../middleware/auth");
const { rateLimiters } = require("../middleware/security");

router.get("/", getCounselors);

router.use(authenticate);

router.post(
  "/apply-verification",
  requireApplicant,
  rateLimiters.upload,
  upload.array("documents", 5),
  verificationValidation,
  applyForVerification
);
router.get("/verification-status", getVerificationStatus);
router.put(
  "/availability",
  requireCounselor,
  availabilityValidation,
  updateAvailability
);
router.put(
  "/specializations",
  requireCounselor,
  specializationsValidation,
  updateSpecializations
);
router.get("/stats", getCounselorStats);

router.get(
  "/pending-verifications",
  authorize("admin"),
  getPendingVerifications
);
router.post("/:counselorId/approve", authorize("admin"), approveVerification);
router.post("/:counselorId/reject", authorize("admin"), rejectVerification);
router.get(
  "/:counselorId/documents/:index",
  authorize("admin"),
  getVerificationDocument
);

module.exports = router;
