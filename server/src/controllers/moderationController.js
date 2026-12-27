const Message = require("../models/Message");
const User = require("../models/User");
const Group = require("../models/Group");
const Notification = require("../models/Notification");
const crisisResources = require("../config/crisisResources");
const AppError = require("../utils/AppError");
const validate = require("../middleware/validate");
const { body } = require("express-validator");
const { respondToCrisis, screenText } = require("../services/crisisService");
const messageService = require("../services/messageService");
const {
  asyncHandler,
  readPagination,
  paginationResult,
} = require("../utils/http");

const MODERATION_ACTIONS = ["approve", "delete", "hide", "warn", "escalate"];

const sendModerationWarning = (userId, reason) =>
  Notification.createNotification({
    recipient: userId,
    type: "moderation_warning",
    title: "Moderation warning",
    message: `A moderator reviewed your message. Reason: ${reason || "community guidelines"}`.slice(0, 500),
    category: "security",
    priority: "high",
  });

/** The notification has the message ID only. It does not copy the text. */
const escalateToAdmins = async (message) => {
  const admins = await User.find({ role: "admin", isActive: true }).select("_id");
  await Promise.all(
    admins.map((admin) =>
      Notification.createNotification({
        recipient: admin._id,
        type: "report_update",
        title: "Message escalated",
        message: "A moderator escalated a message for admin review.",
        data: { messageId: message._id },
        category: "security",
        priority: "high",
      })
    )
  );
};

const moderateMessage = asyncHandler(async (req, res) => {
  const { action, reason, notifyUser = true } = req.body;
  if (!MODERATION_ACTIONS.includes(action)) {
    throw new AppError(400, "Invalid moderation action");
  }

  const message = await Message.findById(req.params.messageId);
  if (!message) throw new AppError(404, "Message not found");
  if (req.user.role !== "admin" && message.sender.equals(req.user._id)) {
    throw new AppError(403, "You cannot moderate your own message");
  }

  message.moderation.action = action;
  message.moderation.moderatedBy = req.user._id;
  message.moderation.moderatedAt = new Date();
  if (reason) message.moderation.flagReason = reason;
  if (action === "hide") message.moderation.flagged = true;
  if (action === "delete") {
    message.isDeleted = true;
    message.deletedBy = req.user._id;
    message.deletedAt = new Date();
  }
  if (action !== "escalate") {
    message.reports.forEach((report) => {
      if (report.status === "pending") report.status = "reviewed";
    });
  }
  await message.save();

  if (action === "warn" && notifyUser) {
    await sendModerationWarning(message.sender, reason);
  }
  if (action === "escalate") await escalateToAdmins(message);

  res.json({
    message: "Message moderated successfully",
    action,
    moderatedMessage: {
      id: message._id,
      action: message.moderation.action,
      moderatedBy: message.moderation.moderatedBy,
      moderatedAt: message.moderation.moderatedAt,
    },
  });
});

const flaggedFilter = ({ type, severity, status = "pending" }) => {
  const crisis = { "crisis.detected": true };
  if (severity && severity !== "all") crisis["crisis.severity"] = severity;

  const flagged = { "moderation.flagged": true };
  const reported = { "reports.0": { $exists: true } };
  if (status === "pending") {
    flagged["moderation.action"] = "none";
    reported["reports.status"] = "pending";
  }

  switch (type) {
    case "crisis":
      return crisis;
    case "flagged":
      return flagged;
    case "reported":
      return reported;
    default:
      return { $or: [crisis, flagged, reported] };
  }
};

const getFlaggedContent = asyncHandler(async (req, res) => {
  const pagination = readPagination(req.query);
  const filter = flaggedFilter(req.query);
  // Counsellors must not see reports about their own messages.
  if (req.user.role !== "admin") filter.sender = { $ne: req.user._id };

  const [messages, total] = await Promise.all([
    Message.find(filter)
      .populate("sender", "username role counselorInfo.isVerified")
      .populate("recipient", "username role")
      .populate("group", "name type")
      .populate("moderation.moderatedBy", "username")
      .sort({ createdAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit),
    Message.countDocuments(filter),
  ]);

  res.json({
    messages: messages.map((message) => ({
      ...message.toJSON(),
      reports: message.reports,
    })),
    pagination: paginationResult(pagination, total),
  });
});

const addReport =  (target, reporter, { reason, description }, label) => {
  if (target.some((r) => String(r.reportedBy) === String(reporter._id))) {
    throw new AppError(400, `You have already reported this ${label}`);
  }
  target.push({ reportedBy: reporter._id, reason, description });
};

const reportUser = async (reporter, userId, report) => {
  const user = await User.findById(userId);
  if (!user) throw new AppError(404, "User not found");
  if (String(user._id) === String(reporter._id)) {
    throw new AppError(400, "Cannot report yourself");
  }
  addReport(user.reports, reporter, report, "user");
  await user.save();
};

const reportGroup = async (reporter, groupId, report) => {
  const group = await Group.findById(groupId);
  if (!group || !group.isActive) throw new AppError(404, "Group not found");
  addReport(group.moderation.reports, reporter, report, "group");
  await group.save();
};

const reportContent = asyncHandler(async (req, res) => {
  const { contentId, contentType, reason, description } = req.body;
  const report = { reason, description };

  if (contentType === "message") {
    await messageService.reportMessage({
      user: req.user,
      messageId: contentId,
      ...report,
    });
  } else if (contentType === "user") {
    await reportUser(req.user, contentId, report);
  } else {
    await reportGroup(req.user, contentId, report);
  }

  const crisis = await screenText({
    text: description,
    io: req.app.get("io"),
    user: req.user,
    source: "report",
  });
  res.json({
    message: "Content reported successfully",
    reportId: contentId,
    crisis,
  });
});

const blockUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (userId === String(req.user._id)) {
    throw new AppError(400, "Cannot block yourself");
  }
  const target = await User.findById(userId);
  if (!target) throw new AppError(404, "User not found");
  if (req.user.privacy.blockList.some((id) => String(id) === userId)) {
    throw new AppError(400, "User is already blocked");
  }
  await User.updateOne(
    { _id: req.user._id },
    { $addToSet: { "privacy.blockList": target._id } }
  );
  res.json({
    message: "User blocked successfully",
    blockedUser: { id: target._id, username: target.username },
  });
});

const unblockUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (!req.user.privacy.blockList.some((id) => String(id) === userId)) {
    throw new AppError(400, "User is not blocked");
  }
  await User.updateOne(
    { _id: req.user._id },
    { $pull: { "privacy.blockList": userId } }
  );
  res.json({ message: "User unblocked successfully", unblockedUserId: userId });
});

const getBlockedUsers = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate(
    "privacy.blockList",
    "username profile.displayName profile.avatar"
  );
  res.json({ blockedUsers: user.privacy.blockList });
});

const describeAlert = (alertedAdmins) => {
  const { emergency, mentalHealth } = crisisResources.immediate;
  const result =
    alertedAdmins > 0
      ? `An alert was saved for ${alertedAdmins} administrator(s).`
      : "No administrator received an alert.";
  return `${result} Nobody watches alerts all the time. For help now, call ${mentalHealth} or ${emergency}.`;
};

const panicButton = asyncHandler(async (req, res) => {
  const crisis = await respondToCrisis({
    io: req.app.get("io"),
    user: req.user,
    source: "panic button",
    severity: "critical",
  });
  res.json({ message: describeAlert(crisis.alertedAdmins), ...crisis });
});

const getCrisisResources = (req, res) => {
  res.json({ resources: crisisResources });
};

const reportValidation = [
  body("contentId").isMongoId().withMessage("Invalid content ID"),
  body("contentType")
    .isIn(["message", "user", "group"])
    .withMessage("Invalid content type"),
  body("reason")
    .isIn([
      "harassment",
      "hate_speech",
      "inappropriate_content",
      "spam",
      "self_harm",
      "threatening_behavior",
      "other",
    ])
    .withMessage("Invalid report reason"),
  body("description")
    .isLength({ min: 10, max: 500 })
    .withMessage("Description must be 10-500 characters"),
  validate,
];

module.exports = {
  sendModerationWarning,
  moderateMessage,
  getFlaggedContent,
  reportContent,
  blockUser,
  unblockUser,
  getBlockedUsers,
  panicButton,
  getCrisisResources,
  reportValidation,
};
