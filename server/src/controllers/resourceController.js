const Resource = require("../models/Resource");
const fs = require("fs").promises;
const path = require("path");
const { PDFDocument } = require("pdf-lib");
const { body } = require("express-validator");
const AppError = require("../utils/AppError");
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
  escapeRegex,
} = require("../utils/http");

const FILE_FOLDER = "resources";
const VISIBLE_TO = {
  user: ["public", "users-only"],
  counselor: ["public", "users-only", "counselors-only"],
};
const SORT_FIELDS = {
  popularity: "metadata.views",
  rating: "metadata.averageRating",
  title: "title",
  createdAt: "createdAt",
};

const upload = createUpload({
  folder: FILE_FOLDER,
  extensions: [
    ".jpeg", ".jpg", ".png", ".gif", ".pdf", ".doc", ".docx",
    ".mp4", ".mp3", ".wav", ".txt", ".ppt", ".pptx",
  ],
  maxSizeMb: 100,
});

/** Runs before the upload, so a rejected request stores no file. */
const requireAuthor = (req, res, next) => {
  if (req.user.role === "user") {
    throw new AppError(403, "Only counselors and admins can create resources");
  }
  next();
};

/**
 * Removes data about readers: who saved a resource and who rated it.
 * A saved "trauma" resource is sensitive information.
 */
const toPublic = (resource) => {
  const data = resource.toObject();
  const { bookmarks = [], ratings = [], ...metadata } = data.metadata || {};
  return {
    ...data,
    metadata: {
      ...metadata,
      totalBookmarks: bookmarks.length,
      totalRatings: ratings.length,
    },
  };
};

const parseObject = (value, name) => {
  if (!value) return {};
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    if (parsed && typeof parsed === "object") return parsed;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  throw new AppError(400, `Invalid ${name}`);
};

const isWebUrl = (value) => /^https?:$/.test(URL.parse(String(value))?.protocol);

/** The client cannot set file fields or send HTML embed code. */
const readContent = (value) => {
  const { text, externalUrl, duration, pages } = parseObject(value, "content");
  if (externalUrl && !isWebUrl(externalUrl)) {
    throw new AppError(400, "The external link must start with http or https");
  }
  const content = { text, externalUrl, duration, pages };
  return Object.fromEntries(
    Object.entries(content).filter(([, item]) => item !== undefined)
  );
};

const readFileContent = async (file) => {
  const content = {
    fileUrl: file.filename,
    fileName: path.basename(file.originalname),
  };
  if (file.mimetype === "application/pdf") {
    try {
      const pdf = await PDFDocument.load(await fs.readFile(file.path));
      content.pages = pdf.getPageCount();
    } catch (error) {
      console.error("PDF page count failed:", error.message);
    }
  }
  return content;
};

/** Throws unless the visitor can open the resource. */
const assertCanRead = (resource, user) => {
  const uploaderId = resource.uploadedBy?._id || resource.uploadedBy;
  if (user?.role === "admin" || (user && user._id.equals(uploaderId))) return;
  if (resource.status !== "approved") {
    throw new AppError(403, "Resource not available");
  }
  if (resource.visibility === "public") return;
  if (!user) throw new AppError(401, "Authentication required");
  if (!VISIBLE_TO[user.role].includes(resource.visibility)) {
    throw new AppError(403, "Access denied");
  }
};

/** Resources that a person can save or rate must be readable for them. */
const loadReadable = async (resourceId, user) => {
  const resource = await Resource.findById(resourceId);
  if (!resource || !resource.isActive) {
    throw new AppError(404, "Resource not found");
  }
  assertCanRead(resource, user);
  return resource;
};

const createResource = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    type,
    category,
    content,
    author,
    tags,
    targetAudience,
    language = "en",
    difficulty = "beginner",
    estimatedTime,
    externalUrl,
  } = req.body;

  const resource = await Resource.create({
    title,
    description,
    type,
    category,
    uploadedBy: req.user._id,
    status: req.user.role === "admin" ? "approved" : "pending-review",
    tags: tags ? String(tags).split(",") : [],
    targetAudience: targetAudience ? String(targetAudience).split(",") : [],
    language,
    difficulty,
    estimatedTime: parseInt(estimatedTime, 10) || undefined,
    author: parseObject(author, "author"),
    content: {
      ...readContent({ ...parseObject(content, "content"), ...(externalUrl && { externalUrl }) }),
      ...(req.file && (await readFileContent(req.file))),
    },
  });

  await resource.populate(
    "uploadedBy",
    "username profile role counselorInfo.isVerified"
  );
  res.status(201).json({
    message: "Resource created successfully",
    resource: toPublic(resource),
  });
});

const getResources = asyncHandler(async (req, res) => {
  const { category, type, difficulty, language, search, tags, sortBy = "createdAt", sortOrder = "desc", } = req.query;
  const { page, limit, skip } = readPagination(req.query, 20);

  const filter = {
    status: "approved",
    isActive: true,
  };

  // Admins can see all approved resources.
  if (!req.user) {
    filter.visibility = "public";
  } else if (req.user.role !== "admin") {
    filter.visibility = { $in: VISIBLE_TO[req.user.role] };
  }

  if (category && category !== "all") {
    filter.category = category;
  }

  if (type && type !== "all") {
    filter.type = type;
  }

  if (difficulty && difficulty !== "all") {
    filter.difficulty = difficulty;
  }

  if (language && language !== "all") {
    filter.language = language;
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { title: pattern },
      { description: pattern },
      { tags: pattern },
    ];
  }

  if (tags) {
    const tagArray = tags.split(",").map((tag) => tag.trim());
    filter.tags = { $in: tagArray };
  }

  const sortField = Object.hasOwn(SORT_FIELDS, sortBy)
    ? SORT_FIELDS[sortBy]
    : SORT_FIELDS.createdAt;
  const sortOptions = { [sortField]: sortOrder === "asc" ? 1 : -1 };

  const resources = await Resource.find(filter)
    .populate("uploadedBy", "username profile role counselorInfo.isVerified")
    .populate("approvedBy", "username profile")
    .sort(sortOptions)
    .skip(skip)
    .limit(limit)
    .select("-content.text"); // Don't send full text content in list view

  const total = await Resource.countDocuments(filter);

  res.json({
    resources: resources.map(toPublic),
    pagination: paginationResult({ page, limit }, total),
  });
});

const getResource = asyncHandler(async (req, res) => {
  const { resourceId } = req.params;

  const resource = await Resource.findById(resourceId)
    .populate("uploadedBy", "username profile role counselorInfo.isVerified")
    .populate("approvedBy", "username profile")
    .populate(
      "relatedResources",
      "title type category difficulty estimatedTime metadata.averageRating"
    );

  if (!resource || !resource.isActive) {
    return res.status(404).json({ error: "Resource not found" });
  }
  assertCanRead(resource, req.user);

  // Increment view count
  await Resource.findByIdAndUpdate(resourceId, {
    $inc: { "metadata.views": 1 },
  });

  res.json({ resource: toPublic(resource) });
});

const getResourceFile = asyncHandler(async (req, res) => {
  const resource = await loadReadable(req.params.resourceId, req.user);
  const { fileUrl, fileName } = resource.content;
  if (!fileUrl) throw new AppError(404, "This resource has no file");
  res.download(uploadPath(FILE_FOLDER, fileUrl), fileName || fileUrl);
});

const updateResource = asyncHandler(async (req, res) => {
  const { resourceId } = req.params;
  const updates = req.body;

  const resource = await Resource.findById(resourceId);

  if (!resource) {
    return res.status(404).json({ error: "Resource not found" });
  }

  if (
    resource.uploadedBy.toString() !== req.user._id.toString() &&
    req.user.role !== "admin"
  ) {
    return res
      .status(403)
      .json({ error: "Not authorized to update this resource" });
  }

  const allowedUpdates = [
    "title",
    "description",
    "category",
    "content",
    "tags",
    "targetAudience",
    "difficulty",
    "estimatedTime",
    "author",
    "accessibility",
    "relatedResources",
  ];

  if (req.user.role === "admin") {
    allowedUpdates.push("status", "visibility", "approvedBy");
  }

  const updateObject = {};
  Object.keys(updates).forEach((key) => {
    if (allowedUpdates.includes(key)) {
      if (key === "tags" && typeof updates[key] === "string") {
        updateObject[key] = updates[key].split(",").map((tag) => tag.trim());
      } else if (
        key === "targetAudience" &&
        typeof updates[key] === "string"
      ) {
        updateObject[key] = updates[key].split(",");
      } else {
        updateObject[key] = updates[key];
      }
    }
  });

  if (updateObject.content) {
    const { fileUrl, fileName } = resource.content;
    const [major, minor, patch] = (resource.version.number || "1.0.0")
      .split(".")
      .map(Number);
    const number = `${major}.${minor}.${patch + 1}`;

    updateObject.content = {
      ...readContent(updateObject.content),
      ...(fileUrl && { fileUrl, fileName }),
    };
    updateObject["version.number"] = number;
    updateObject["version.lastUpdated"] = new Date();
    updateObject.$push = {
      "version.changeLog": {
        version: number,
        changes: "Content updated",
        date: new Date(),
      },
    };
  }

  // If non-admin updates, reset to pending review
  if (req.user.role !== "admin" && Object.keys(updateObject).length > 0) {
    updateObject.status = "pending-review";
  }

  const updatedResource = await Resource.findByIdAndUpdate(
    resourceId,
    updateObject,
    { returnDocument: "after", runValidators: true }
  ).populate("uploadedBy", "username profile role");

  res.json({
    message: "Resource updated successfully",
    resource: toPublic(updatedResource),
  });
});

const deleteResource = asyncHandler(async (req, res) => {
  const { resourceId } = req.params;

  const resource = await Resource.findById(resourceId);

  if (!resource) {
    return res.status(404).json({ error: "Resource not found" });
  }

  if (
    resource.uploadedBy.toString() !== req.user._id.toString() &&
    req.user.role !== "admin"
  ) {
    return res
      .status(403)
      .json({ error: "Not authorized to delete this resource" });
  }

  // Soft delete
  resource.isActive = false;
  resource.status = "archived";
  await resource.save();

  if (resource.content.fileUrl) {
    await removeUpload(FILE_FOLDER, resource.content.fileUrl);
  }

  res.json({ message: "Resource deleted successfully" });
});

const rateResource = asyncHandler(async (req, res) => {
  const { resourceId } = req.params;
  const { rating, comment } = req.body;
  const userId = req.user._id;

  const resource = await loadReadable(resourceId, req.user);

  if (resource.uploadedBy.toString() === userId.toString()) {
    return res.status(400).json({ error: "Cannot rate your own resource" });
  }

  await resource.addRating(userId, rating, comment);

  res.json({
    message: "Rating submitted successfully",
    averageRating: resource.metadata.averageRating,
    totalRatings: resource.metadata.ratings.length,
  });
});

const bookmarkResource = asyncHandler(async (req, res) => {
  const { resourceId } = req.params;
  const userId = req.user._id;

  const resource = await loadReadable(resourceId, req.user);

  await resource.toggleBookmark(userId);

  const isBookmarked = resource.metadata.bookmarks.includes(userId);

  res.json({
    message: isBookmarked ? "Resource bookmarked" : "Bookmark removed",
    bookmarked: isBookmarked,
    totalBookmarks: resource.metadata.bookmarks.length,
  });
});

const getMyBookmarks = asyncHandler(async (req, res) => {
  const { page, limit, skip } = readPagination(req.query, 20);
  const userId = req.user._id;

  const bookmarkedResources = await Resource.find({
    "metadata.bookmarks": userId,
    isActive: true,
    status: "approved",
  })
    .populate("uploadedBy", "username profile role")
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(limit)
    .select("-content.text");

  const total = await Resource.countDocuments({
    "metadata.bookmarks": userId,
    isActive: true,
    status: "approved",
  });

  res.json({
    bookmarks: bookmarkedResources.map(toPublic),
    pagination: paginationResult({ page, limit }, total),
  });
});

const approveResource = asyncHandler(async (req, res) => {
  const { resourceId } = req.params;
  const { visibility = "public" } = req.body;

  const resource = await Resource.findById(resourceId);

  if (!resource) {
    return res.status(404).json({ error: "Resource not found" });
  }

  resource.status = "approved";
  resource.approvedBy = req.user._id;
  resource.visibility = visibility;
  resource.publishedAt = new Date();

  await resource.save();

  res.json({
    message: "Resource approved successfully",
    resource: {
      id: resource._id,
      title: resource.title,
      status: resource.status,
      visibility: resource.visibility,
      approvedBy: req.user._id,
      publishedAt: resource.publishedAt,
    },
  });
});

const rejectResource = asyncHandler(async (req, res) => {
  const { resourceId } = req.params;
  const { reason } = req.body;

  const resource = await Resource.findById(resourceId);

  if (!resource) {
    return res.status(404).json({ error: "Resource not found" });
  }

  resource.status = "rejected";
  resource.approvedBy = req.user._id;

  await resource.save();

  res.json({
    message: "Resource rejected",
    reason,
    resource: {
      id: resource._id,
      title: resource.title,
      status: resource.status,
    },
  });
});

const getPendingResources = asyncHandler(async (req, res) => {
  const { page, limit, skip } = readPagination(req.query, 20);

  const resources = await Resource.find({
    status: "pending-review",
    isActive: true,
  })
    .populate("uploadedBy", "username profile role counselorInfo.isVerified")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Resource.countDocuments({
    status: "pending-review",
    isActive: true,
  });

  res.json({
    resources,
    pagination: paginationResult({ page, limit }, total),
  });
});

const createResourceValidation = [
  body("title")
    .isLength({ min: 5, max: 200 })
    .trim()
    .withMessage("Title must be 5-200 characters"),
  body("description")
    .isLength({ min: 10, max: 1000 })
    .trim()
    .withMessage("Description must be 10-1000 characters"),
  body("type")
    .isIn([
      "article",
      "video",
      "audio",
      "pdf",
      "exercise",
      "worksheet",
      "guide",
      "tool",
    ])
    .withMessage("Invalid resource type"),
  body("category")
    .isIn([
      "mental-health",
      "coping-strategies",
      "self-help",
      "crisis-support",
      "relationships",
      "mindfulness",
      "therapy-techniques",
      "educational",
    ])
    .withMessage("Invalid category"),
  body("difficulty")
    .optional()
    .isIn(["beginner", "intermediate", "advanced"])
    .withMessage("Invalid difficulty level"),
  validate,
];

const ratingValidation = [
  body("rating")
    .isInt({ min: 1, max: 5 })
    .withMessage("Rating must be between 1 and 5"),
  body("comment")
    .optional()
    .isLength({ max: 500 })
    .withMessage("Comment too long (max 500 characters)"),
  validate,
];

module.exports = {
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
};
