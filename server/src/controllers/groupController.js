const Group = require("../models/Group");
const User = require("../models/User");
const Message = require("../models/Message");
const AppError = require("../utils/AppError");
const messageService = require("../services/messageService");
const pickPaths = require("../utils/pickPaths");
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const {
  asyncHandler,
  readPagination,
  paginationResult,
  escapeRegex,
} = require("../utils/http");

const PERSON_FIELDS = "username profile role counselorInfo.isVerified";

/** Live group messages stop when a person leaves the group. */
const leaveGroupRoom = (req, groupId, userId) =>
  req.app
    .get("io")
    ?.in(messageService.userRoom(userId))
    .socketsLeave(messageService.groupRoom(groupId));

const createGroup = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    category,
    type = "public",
    maxMembers = 100,
    requiresApproval = false,
  } = req.body;

  if (req.user.role === "user" && type === "support-circle") {
    return res.status(403).json({
      error: "Only counselors and admins can create support circles",
    });
  }

  const group = new Group({
    name,
    description,
    category,
    type,
    creator: req.user._id,
    moderators: [req.user._id],
    members: [
      {
        user: req.user._id,
        role: "admin",
        joinedAt: new Date(),
      },
    ],
    statistics: { totalMembers: 1, lastActivity: new Date() },
    settings: {
      maxMembers,
      requiresApproval,
      isPublic: type === "public",
    },
  });

  await group.save();

  await User.updateOne(
    { _id: req.user._id },
    { $inc: { "statistics.totalGroupsJoined": 1 } }
  );

  const populatedGroup = await Group.findById(group._id)
    .populate("creator", "username profile role")
    .populate("members.user", "username profile role");

  res.status(201).json({
    message: "Group created successfully",
    group: populatedGroup,
  });
});

const getGroups = asyncHandler(async (req, res) => {
  const { category, type, search, sortBy = "recent", } = req.query;
  const { page, limit, skip } = readPagination(req.query, 20);

  const filter = {
    isActive: true,
    isArchived: false,
    "settings.isPublic": true,
    type: { $ne: "private" },
  };

  if (category && category !== "all") {
    filter.category = category;
  }

  if (type && type !== "all") {
    filter.type = { $eq: type, $ne: "private" };
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: pattern },
      { description: pattern },
      { tags: pattern },
    ];
  }

  let sortOptions = {};
  switch (sortBy) {
    case "popular":
      sortOptions = { "statistics.totalMembers": -1 };
      break;
    case "active":
      sortOptions = { "statistics.lastActivity": -1 };
      break;
    case "newest":
      sortOptions = { createdAt: -1 };
      break;
    default:
      sortOptions = { "statistics.lastActivity": -1 };
  }

  const groups = await Group.find(filter)
    .populate("creator", "username profile role counselorInfo.isVerified")
    .populate("moderators", "username profile role counselorInfo.isVerified")
    .sort(sortOptions)
    .skip(skip)
    .limit(limit)
    .select("-moderation -members");

  const total = await Group.countDocuments(filter);

  res.json({
    groups,
    pagination: paginationResult({ page, limit }, total),
  });
});

const getGroup = asyncHandler(async (req, res) => {
  const { groupId } = req.params;

  const group = await Group.findById(groupId);

  if (!group || !group.isActive) {
    return res.status(404).json({ error: "Group not found" });
  }

  const memberRole = group.getMemberRole(req.user._id);
  const isMember = memberRole !== null;
  const isAdmin = req.user.role === "admin";

  if (group.type === "private" && !isMember && !isAdmin) {
    throw new AppError(403, "This group is private");
  }

  await group.populate([
    { path: "creator", select: PERSON_FIELDS },
    { path: "moderators", select: PERSON_FIELDS },
    { path: "members.user", select: PERSON_FIELDS },
  ]);

  // Group membership is sensitive. Only members can see the member list.
  const visibleGroup = group.toObject();
  delete visibleGroup.moderation;
  if (!isMember && !isAdmin) delete visibleGroup.members;

  res.json({
    group: visibleGroup,
    membership: {
      isMember,
      role: memberRole,
      canPost:
        isMember &&
        (!group.settings.postingPermissions ||
          group.settings.postingPermissions === "all" ||
          (group.settings.postingPermissions === "counselors-only" &&
            req.user.role === "counselor") ||
          (group.settings.postingPermissions === "moderators-only" &&
            ["moderator", "admin"].includes(memberRole))),
    },
  });
});

const joinGroup = asyncHandler(async (req, res) => {
  const { groupId } = req.params;

  const group = await Group.findById(groupId);

  if (!group || !group.isActive) {
    return res.status(404).json({ error: "Group not found" });
  }

  if (group.isMember(req.user._id)) {
    return res.status(400).json({ error: "Already a member of this group" });
  }

  if (group.isUserBanned(req.user._id)) {
    return res.status(403).json({ error: "You are banned from this group" });
  }

  if (group.type === "private") {
    throw new AppError(403, "This group is private");
  }

  if (group.members.length >= group.settings.maxMembers) {
    return res
      .status(400)
      .json({ error: "Group has reached maximum capacity" });
  }

  if (!group.settings.allowedUserTypes.users && req.user.role === "user") {
    return res
      .status(403)
      .json({ error: "This group is restricted to counselors only" });
  }

  if (
    !group.settings.allowedUserTypes.counselors &&
    req.user.role === "counselor"
  ) {
    return res
      .status(403)
      .json({ error: "This group is restricted to users only" });
  }

  // The data model has no join requests, so do not claim that one was sent.
  if (group.settings.requiresApproval) {
    throw new AppError(403, "This group does not accept new members now");
  }

  await group.addMember(req.user._id);

  await User.updateOne(
    { _id: req.user._id },
    { $inc: { "statistics.totalGroupsJoined": 1 } }
  );

  req.app
    .get("io")
    ?.in(messageService.userRoom(req.user._id))
    .socketsJoin(messageService.groupRoom(groupId));

  res.json({ message: "Successfully joined the group" });
});

const leaveGroup = asyncHandler(async (req, res) => {
  const { groupId } = req.params;

  const group = await Group.findById(groupId);

  if (!group) {
    return res.status(404).json({ error: "Group not found" });
  }

  if (!group.isMember(req.user._id)) {
    return res.status(400).json({ error: "Not a member of this group" });
  }

  if (group.creator.toString() === req.user._id.toString()) {
    return res.status(400).json({
      error:
        "Group creator cannot leave. Transfer ownership or delete the group.",
    });
  }

  await group.removeMember(req.user._id);

  leaveGroupRoom(req, groupId, req.user._id);

  res.json({ message: "Successfully left the group" });
});

const updateGroup = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const updates = req.body;

  const group = await Group.findById(groupId);

  if (!group) {
    return res.status(404).json({ error: "Group not found" });
  }

  const memberRole = group.getMemberRole(req.user._id);

  if (
    !["admin", "moderator"].includes(memberRole) &&
    req.user.role !== "admin"
  ) {
    return res.status(403).json({ error: "Insufficient permissions" });
  }

  const allowedUpdates = [
    "name",
    "description",
    "category",
    "tags",
    "avatar",
    "coverImage",
    "settings.maxMembers",
    "settings.requiresApproval",
    "settings.allowedUserTypes",
    "settings.autoDelete",
    "settings.postingPermissions",
    "rules",
  ];

  const updateObject = pickPaths(updates, allowedUpdates);

  const updatedGroup = await Group.findByIdAndUpdate(groupId, updateObject, {
    returnDocument: "after",
    runValidators: true,
  })
    .populate("creator", "username profile role")
    .populate("moderators", "username profile role");

  res.json({
    message: "Group updated successfully",
    group: updatedGroup,
  });
});

const deleteGroup = asyncHandler(async (req, res) => {
  const { groupId } = req.params;

  const group = await Group.findById(groupId);

  if (!group) {
    return res.status(404).json({ error: "Group not found" });
  }

  if (
    group.creator.toString() !== req.user._id.toString() &&
    req.user.role !== "admin"
  ) {
    return res
      .status(403)
      .json({ error: "Only group creator or admin can delete the group" });
  }

  await Group.findByIdAndUpdate(groupId, {
    isActive: false,
    deletedAt: new Date(),
  });

  await Message.updateMany(
    { group: groupId },
    { isDeleted: true, deletedAt: new Date() }
  );

  res.json({ message: "Group deleted successfully" });
});

const manageMember = asyncHandler(async (req, res) => {
  const { groupId, userId } = req.params;
  const { action, role, reason, duration } = req.body;

  const group = await Group.findById(groupId);

  if (!group) {
    return res.status(404).json({ error: "Group not found" });
  }

  const requesterRole = group.getMemberRole(req.user._id);

  if (
    !["admin", "moderator"].includes(requesterRole) &&
    req.user.role !== "admin"
  ) {
    return res.status(403).json({ error: "Insufficient permissions" });
  }

  const targetUser = await User.findById(userId);
  if (!targetUser) {
    return res.status(404).json({ error: "User not found" });
  }

  if (group.creator.toString() === userId) {
    throw new AppError(403, "You cannot change the group creator");
  }

  const member = group.members.find((m) => m.user.toString() === userId);
  const isGroupAdmin = requesterRole === "admin" || req.user.role === "admin";

  if (["promote", "demote"].includes(action) && !isGroupAdmin) {
    throw new AppError(403, `Only admins can ${action} members`);
  }
  if (action !== "ban" && !member) {
    throw new AppError(404, "This user is not a member of the group");
  }

  switch (action) {
    case "promote":
      member.role = role;
      if (role === "moderator" && !group.moderators.includes(userId)) {
        group.moderators.push(userId);
      }
      break;

    case "demote":
      member.role = "member";
      group.moderators = group.moderators.filter(
        (m) => m.toString() !== userId
      );
      break;

    case "mute":
      member.isMuted = true;
      member.mutedUntil = duration
        ? new Date(Date.now() + duration * 60 * 1000)
        : undefined;
      break;

    case "unmute":
      member.isMuted = false;
      member.mutedUntil = undefined;
      break;

    case "kick":
      await group.removeMember(userId);
      leaveGroupRoom(req, groupId, userId);
      break;

    case "ban":
      await group.banUser(
        userId,
        req.user._id,
        reason,
        duration ? duration * 60 * 1000 : undefined
      );
      leaveGroupRoom(req, groupId, userId);
      break;

    default:
      return res.status(400).json({ error: "Invalid action" });
  }

  await group.save();

  res.json({
    message: `Member ${action} successful`,
    group: await Group.findById(groupId).populate(
      "members.user",
      "username profile role"
    ),
  });
});

const getMyGroups = asyncHandler(async (req, res) => {
  const { role } = req.query;
  const { page, limit, skip } = readPagination(req.query, 20);

  const filter = {
    "members.user": req.user._id,
    isActive: true,
  };

  if (role) {
    filter["members.role"] = role;
  }

  const groups = await Group.find(filter)
    .populate("creator", "username profile role")
    .populate("moderators", "username profile role")
    .sort({ "statistics.lastActivity": -1 })
    .skip(skip)
    .limit(limit);

  const groupsWithRole = groups.map((group) => {
    const memberInfo = group.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );
    const details = group.toObject();
    delete details.moderation;
    return {
      ...details,
      memberRole: memberInfo ? memberInfo.role : null,
      joinedAt: memberInfo ? memberInfo.joinedAt : null,
    };
  });

  const total = await Group.countDocuments(filter);

  res.json({
    groups: groupsWithRole,
    pagination: paginationResult({ page, limit }, total),
  });
});

const scheduleSession = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const { title, description, startTime, endTime, maxParticipants } =
    req.body;

  const group = await Group.findById(groupId);

  if (!group) {
    return res.status(404).json({ error: "Group not found" });
  }

  const memberRole = group.getMemberRole(req.user._id);

  if (
    !["admin", "moderator"].includes(memberRole) &&
    req.user.role !== "counselor"
  ) {
    return res.status(403).json({
      error: "Only moderators and counselors can schedule sessions",
    });
  }

  const session = {
    title,
    description,
    startTime: new Date(startTime),
    endTime: new Date(endTime),
    host: req.user._id,
    maxParticipants: maxParticipants || group.settings.maxMembers,
    registeredParticipants: [],
    status: "upcoming",
  };

  group.schedule.sessions.push(session);
  group.schedule.isScheduled = true;

  await group.save();

  res.json({
    message: "Session scheduled successfully",
    session: group.schedule.sessions[group.schedule.sessions.length - 1],
  });
});

const createGroupValidation = [
  body("name")
    .isLength({ min: 3, max: 100 })
    .trim()
    .withMessage("Group name must be 3-100 characters"),
  body("description")
    .isLength({ min: 10, max: 500 })
    .trim()
    .withMessage("Description must be 10-500 characters"),
  body("category")
    .isIn([
      "anxiety",
      "depression",
      "relationships",
      "trauma",
      "addiction",
      "grief",
      "self-esteem",
      "stress",
      "other",
    ])
    .withMessage("Invalid category"),
  body("type")
    .optional()
    .isIn(["public", "private", "support-circle"])
    .withMessage("Invalid group type"),
  validate,
];

const getGroupMessages = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const pagination = readPagination(req.query, 50);
  // This also returns 404 for a private conversation ID.
  await messageService.loadGroupForMember(groupId, req.user);
  const { messages, total } = await messageService.listMessages({
    user: req.user,
    conversationId: groupId,
    pagination,
  });

  res.json({
    success: true,
    data: { messages, pagination: paginationResult(pagination, total) },
  });
});

const sendGroupMessage = asyncHandler(async (req, res) => {
  const { message, crisis } = await messageService.createMessage({
    io: req.app.get("io"),
    sender: req.user,
    group: req.params.groupId,
    text: req.body.content?.text,
    replyTo: req.body.replyTo,
  });

  res.status(201).json({
    success: true,
    message: "Message sent successfully",
    data: message,
    crisis,
  });
});

module.exports = {
  createGroup,
  getGroups,
  getGroup,
  joinGroup,
  leaveGroup,
  updateGroup,
  deleteGroup,
  manageMember,
  getMyGroups,
  scheduleSession,
  getGroupMessages,
  sendGroupMessage,
  createGroupValidation,
};
