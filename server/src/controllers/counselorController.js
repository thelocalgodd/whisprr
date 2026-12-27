const User = require('../models/User');
const AppError = require("../utils/AppError");
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const {
  createUpload,
  uploadPath,
  removeUpload,
} = require("../middleware/uploads");
const {
  asyncHandler,
  readPagination,
  paginationResult,
} = require("../utils/http");

const DOCUMENT_FOLDER = "verification";
const PUBLIC_FIELDS = [
  "username",
  "role",
  "profile",
  "counselorInfo.isVerified",
  "counselorInfo.specializations",
  "counselorInfo.availabilityStatus",
  "counselorInfo.rating",
  "counselorInfo.totalSessions",
].join(" ");

const upload = createUpload({
  folder: DOCUMENT_FOLDER,
  extensions: [".jpeg", ".jpg", ".png", ".pdf", ".doc", ".docx"],
  maxSizeMb: 10,
});

/** Runs before the upload, so a rejected request stores no file. */
const requireApplicant = (req, res, next) => {
  if (req.user.role === "user") {
    throw new AppError(
      403,
      "Only counselors and admins can apply for verification"
    );
  }
  next();
};

const removeDocuments = (names) =>
  Promise.all(names.map((name) => removeUpload(DOCUMENT_FOLDER, name)));

const submitVerification = async (user, files, body) => {
  if (user.role !== "counselor") {
    throw new AppError(400, "Only counselors can apply for verification");
  }
  const { verificationStatus } = user.counselorInfo;
  if (verificationStatus === "pending") {
    throw new AppError(400, "Verification application already pending");
  }
  if (verificationStatus === "approved") {
    throw new AppError(400, "Account already verified");
  }

  const oldDocuments = [...user.counselorInfo.verificationDocuments];
  user.counselorInfo.specializations = body.specializations;
  user.counselorInfo.certifications = (body.certifications || []).map(
    ({ name, issuer, dateObtained }) => ({ name, issuer, dateObtained })
  );
  user.counselorInfo.verificationStatus = "pending";
  user.counselorInfo.verificationDocuments = files.map((f) => f.filename);
  await user.save();
  await removeDocuments(oldDocuments);
};

const applyForVerification = asyncHandler(async (req, res) => {
  await submitVerification(req.user, req.files || [], req.body);
  res.json({
    message: "Verification application submitted successfully",
    verificationStatus: req.user.counselorInfo.verificationStatus,
  });
});

/** Admin only. The browser downloads the file and does not show it. */
const getVerificationDocument = asyncHandler(async (req, res) => {
  const counselor = await User.findById(req.params.counselorId);
  const fileName =
    counselor?.counselorInfo.verificationDocuments[Number(req.params.index)];
  if (!fileName) throw new AppError(404, "Document not found");
  res.download(uploadPath(DOCUMENT_FOLDER, fileName));
});

const getVerificationStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  if (user.role !== 'counselor') {
    return res.status(400).json({ error: 'Only counselors can check verification status' });
  }

  res.json({
    verificationStatus: user.counselorInfo.verificationStatus,
    isVerified: user.counselorInfo.isVerified,
    specializations: user.counselorInfo.specializations,
    certifications: user.counselorInfo.certifications,
    submittedAt: user.updatedAt
  });
});

const approveVerification = asyncHandler(async (req, res) => {
  const { counselorId } = req.params;

  const counselor = await User.findById(counselorId);

  if (!counselor || counselor.role !== 'counselor') {
    return res.status(404).json({ error: 'Counselor not found' });
  }

  if (counselor.counselorInfo.verificationStatus !== 'pending') {
    return res.status(400).json({ error: 'No pending verification for this counselor' });
  }

  counselor.counselorInfo.verificationStatus = 'approved';
  counselor.counselorInfo.isVerified = true;

  await counselor.save();

  res.json({
    message: 'Counselor verification approved',
    counselor: {
      id: counselor._id,
      username: counselor.username,
      verificationStatus: counselor.counselorInfo.verificationStatus,
      isVerified: counselor.counselorInfo.isVerified
    }
  });
});

const rejectVerification = asyncHandler(async (req, res) => {
  const { counselorId } = req.params;
  const { reason } = req.body;

  const counselor = await User.findById(counselorId);

  if (!counselor || counselor.role !== 'counselor') {
    return res.status(404).json({ error: 'Counselor not found' });
  }

  if (counselor.counselorInfo.verificationStatus !== 'pending') {
    return res.status(400).json({ error: 'No pending verification for this counselor' });
  }

  counselor.counselorInfo.verificationStatus = 'rejected';
  counselor.counselorInfo.isVerified = false;

  await counselor.save();

  res.json({
    message: 'Counselor verification rejected',
    reason,
    counselor: {
      id: counselor._id,
      username: counselor.username,
      verificationStatus: counselor.counselorInfo.verificationStatus,
      isVerified: counselor.counselorInfo.isVerified
    }
  });
});

const getPendingVerifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = readPagination(req.query, 10);

  const counselors = await User.find({
    role: 'counselor',
    'counselorInfo.verificationStatus': 'pending'
  })
  .select('username profile counselorInfo createdAt updatedAt')
  .sort({ updatedAt: -1 })
  .skip(skip)
  .limit(limit);

  const total = await User.countDocuments({
    role: 'counselor',
    'counselorInfo.verificationStatus': 'pending'
  });

  res.json({
    counselors,
    pagination: paginationResult({ page, limit }, total)
  });
});

const getCounselors = asyncHandler(async (req, res) => {
  const { verified, available, specialization, sortBy = 'rating' } = req.query;
  const { page, limit, skip } = readPagination(req.query, 20);
  
  const filter = {
    role: 'counselor',
    isActive: true,
    isBanned: false
  };

  if (verified === 'true') {
    filter['counselorInfo.isVerified'] = true;
  }

  if (available === 'true') {
    filter['counselorInfo.availabilityStatus'] = true;
  }

  if (specialization) {
    filter['counselorInfo.specializations'] = String(specialization);
  }

  let sortOptions = {};
  switch (sortBy) {
    case 'rating':
      sortOptions = { 'counselorInfo.rating': -1 };
      break;
    case 'sessions':
      sortOptions = { 'counselorInfo.totalSessions': -1 };
      break;
    case 'newest':
      sortOptions = { createdAt: -1 };
      break;
    default:
      sortOptions = { 'counselorInfo.rating': -1 };
  }

  const counselors = await User.find(filter)
    .select(PUBLIC_FIELDS)
    .sort(sortOptions)
    .skip(skip)
    .limit(limit);

  const total = await User.countDocuments(filter);

  res.json({
    counselors,
    pagination: paginationResult({ page, limit }, total)
  });
});

const updateAvailability = asyncHandler(async (req, res) => {
  const { available } = req.body;

  if (req.user.role !== 'counselor') {
    return res.status(400).json({ error: 'Only counselors can update availability' });
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { 'counselorInfo.availabilityStatus': available },
    { returnDocument: 'after' }
  ).select('counselorInfo.availabilityStatus');

  res.json({
    message: 'Availability updated successfully',
    availabilityStatus: user.counselorInfo.availabilityStatus
  });
});

const updateSpecializations = asyncHandler(async (req, res) => {
  const { specializations } = req.body;

  if (req.user.role !== 'counselor') {
    return res.status(400).json({ error: 'Only counselors can update specializations' });
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { 'counselorInfo.specializations': specializations },
    { returnDocument: 'after', runValidators: true }
  ).select('counselorInfo.specializations');

  res.json({
    message: 'Specializations updated successfully',
    specializations: user.counselorInfo.specializations
  });
});

const getCounselorStats = asyncHandler(async (req, res) => {
  if (req.user.role !== 'counselor') {
    return res.status(400).json({ error: 'Only counselors can access stats' });
  }

  const user = await User.findById(req.user._id)
    .select('counselorInfo statistics');

  res.json({
    stats: {
      totalSessions: user.counselorInfo.totalSessions,
      rating: user.counselorInfo.rating,
      isVerified: user.counselorInfo.isVerified,
      verificationStatus: user.counselorInfo.verificationStatus,
      availabilityStatus: user.counselorInfo.availabilityStatus,
      specializations: user.counselorInfo.specializations,
      totalMessages: user.statistics.totalMessages,
      helpfulVotes: user.statistics.helpfulVotes
    }
  });
});

/** A multipart form sends lists as JSON text. */
const parseJsonList = (value) => {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch (error) {
    if (error instanceof SyntaxError) return value; // isArray() rejects it
    throw error;
  }
};

const isTextList = (list) =>
  list.every((item) => typeof item === "string" && item.length <= 100);

const specializationsRule = () =>
  body("specializations")
    .customSanitizer(parseJsonList)
    .isArray({ min: 1, max: 20 })
    .withMessage("At least one specialization required")
    .bail()
    .custom(isTextList)
    .withMessage("Invalid specialization");

const removeInvalidUpload = (req, res, next) => {
  res.on("finish", () => {
    if (res.statusCode !== 400 || !req.files) return;
    removeDocuments(req.files.map((f) => f.filename)).catch((error) =>
      console.error("Upload cleanup failed:", error.message)
    );
  });
  next();
};

const verificationValidation = [
  removeInvalidUpload,
  specializationsRule(),
  body("certifications")
    .optional()
    .customSanitizer(parseJsonList)
    .isArray({ max: 20 })
    .withMessage("Certifications must be an array"),
  validate,
];

const specializationsValidation = [specializationsRule(), validate];

const availabilityValidation = [
  body("available").isBoolean({ strict: true }).withMessage("Availability must be true or false"),
  validate,
];

const requireCounselor = (req, res, next) => {
  if (req.user.role !== "counselor") {
    throw new AppError(400, "Only counselors can use this feature");
  }
  next();
};

module.exports = {
  applyForVerification,
  requireApplicant,
  getVerificationDocument,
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
  requireCounselor,
};
