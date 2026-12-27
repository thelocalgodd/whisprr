const mongoose = require("mongoose");
const Message = require("../models/Message");
const Group = require("../models/Group");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { encryptText } = require("../utils/messageCrypto");
const { detectCrisis, respondToCrisis } = require("./crisisService");

const MAX_TEXT_LENGTH = 4000;
const MAX_EDITS = 5;
const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;
const DELETE_WINDOW_MS = 60 * 60 * 1000;
const SEARCH_SCAN_LIMIT = 1000;
// Hidden and deleted messages never go to users.
const VISIBLE = { isDeleted: false, "moderation.action": { $ne: "hide" } };
const SENDER_FIELDS = "username profile role counselorInfo.isVerified";

const userRoom = (userId) => `user:${userId}`;
const groupRoom = (groupId) => `group:${groupId}`;
const conversationIdFor = (a, b) => [String(a), String(b)].sort().join("-");
const isSame = (a, b) => String(a) === String(b);

const assertId = (id, label) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new AppError(400, `Invalid ${label} ID`);
  }
};

const readText = (text) => {
  if (typeof text !== "string" || !text.trim()) {
    throw new AppError(400, "Message text is required");
  }
  if (text.length > MAX_TEXT_LENGTH) {
    throw new AppError(400, `Message too long (max ${MAX_TEXT_LENGTH} characters)`);
  }
  return text.trim();
};

const populateMessage = (query) =>
  query
    .populate("sender", SENDER_FIELDS)
    .populate("recipient", SENDER_FIELDS)
    .populate("group", "name type")
    .populate("metadata.replyTo", "sender content.encryptedText createdAt");

const isBlockedBetween = (sender, target) =>
  target.privacy.blockList.some((id) => isSame(id, sender._id)) ||
  sender.privacy.blockList.some((id) => isSame(id, target._id));

const loadRecipient = async (sender, recipientId) => {
  assertId(recipientId, "recipient");
  if (isSame(sender._id, recipientId)) {
    throw new AppError(400, "You cannot send a message to yourself");
  }
  const target = await User.findById(recipientId);
  if (!target || !target.isActive) {
    throw new AppError(404, "Recipient not found");
  }
  if (isBlockedBetween(sender, target)) {
    throw new AppError(403, "You cannot send messages to this user");
  }
  if (
    !target.privacy.allowDirectMessages &&
    target.role !== "counselor" &&
    sender.role !== "counselor"
  ) {
    throw new AppError(403, "User does not allow direct messages");
  }
  return target;
};

const canPost = (group, user) => {
  const role = group.getMemberRole(user._id);
  switch (group.settings.postingPermissions) {
    case "counselors-only":
      return user.role === "counselor";
    case "moderators-only":
      return ["moderator", "admin"].includes(role);
    default:
      return true;
  }
};

const loadGroupForMember = async (groupId, user) => {
  assertId(groupId, "group");
  const group = await Group.findById(groupId);
  if (!group || !group.isActive) throw new AppError(404, "Group not found");
  if (!group.isMember(user._id)) {
    throw new AppError(403, "You are not a member of this group");
  }
  return group;
};

const loadGroupForPosting = async (groupId, user) => {
  const group = await loadGroupForMember(groupId, user);
  if (group.isUserBanned(user._id)) {
    throw new AppError(403, "You are banned from this group");
  }
  const member = group.members.find((m) => isSame(m.user, user._id));
  if (member.isMuted && (!member.mutedUntil || member.mutedUntil > new Date())) {
    throw new AppError(403, "You are muted in this group");
  }
  if (!canPost(group, user)) {
    throw new AppError(403, "You do not have permission to post in this group");
  }
  return group;
};

/** Throws unless the user can read the conversation. Group IDs have no "-". */
const assertConversationAccess = async (conversationId, user) => {
  if (conversationId.includes("-")) {
    if (!conversationId.split("-").some((id) => isSame(id, user._id))) {
      throw new AppError(403, "Access denied to this conversation");
    }
    return;
  }
  await loadGroupForMember(conversationId, user);
};

const loadReadableMessage = async (messageId, user) => {
  assertId(messageId, "message");
  const message = await Message.findById(messageId);
  if (!message || message.isDeleted) {
    throw new AppError(404, "Message not found");
  }
  await assertConversationAccess(message.conversationId, user);
  return message;
};

const applyCrisisResult = (message, detection) => {
  if (!detection.detected) return;
  message.crisis.detected = true;
  message.crisis.severity = detection.severity;
};

/** Every stored chat message (REST, group and socket) is created here. */
const createMessage = async ({ io, sender, recipient, group, text, replyTo }) => {
  if (!recipient && !group) {
    throw new AppError(400, "Recipient or group required");
  }
  if (recipient && group) {
    throw new AppError(400, "Cannot send to both recipient and group");
  }
  const cleanText = readText(text);

  const detection = detectCrisis(cleanText);
  const source = group ? "group message" : "private message";
  const target = await (recipient
    ? loadRecipient(sender, recipient)
    : loadGroupForPosting(group, sender)
  ).catch(async (error) => {
    // A refused message, for example after a block, must still show helplines.
    if (detection.detected) {
      error.crisis = await respondToCrisis({
        io,
        user: sender,
        source: `refused ${source}`,
        severity: detection.severity,
      });
    }
    throw error;
  });
  const conversationId = recipient
    ? conversationIdFor(sender._id, target._id)
    : String(target._id);

  if (replyTo) {
    const original = await loadReadableMessage(replyTo, sender);
    if (original.conversationId !== conversationId) {
      throw new AppError(400, "The reply is for a different conversation");
    }
  }

  const message = new Message({
    sender: sender._id,
    recipient: recipient ? target._id : undefined,
    group: group ? target._id : undefined,
    conversationId,
    content: { text: cleanText },
    metadata: { replyTo: replyTo || undefined },
  });
  applyCrisisResult(message, detection);
  await message.save();

  if (group) {
    await Group.updateOne(
      { _id: target._id },
      {
        $inc: { "statistics.totalMessages": 1 },
        $set: { "statistics.lastActivity": new Date() },
      }
    );
  }
  await User.updateOne(
    { _id: sender._id },
    { $inc: { "statistics.totalMessages": 1 } }
  );

  const saved = await populateMessage(Message.findById(message._id));
  const rooms = group
    ? groupRoom(target._id)
    : [userRoom(sender._id), userRoom(target._id)];
  io?.to(rooms).emit("message:new", { message: saved });

  const crisis = detection.detected
    ? await respondToCrisis({
        io,
        user: sender,
        source,
        severity: detection.severity,
        messageId: message._id,
      })
    : null;

  return { message: saved, crisis, detectedKeywords: detection.phrases };
};

const editMessage = async ({ io, user, messageId, text }) => {
  const cleanText = readText(text);
  const message = await loadReadableMessage(messageId, user);

  if (!isSame(message.sender, user._id)) {
    throw new AppError(403, "You can only edit your own messages");
  }
  if (Date.now() - message.createdAt > EDIT_WINDOW_MS) {
    throw new AppError(403, "Messages can only be edited within 24 hours");
  }
  if (message.metadata.editHistory.length >= MAX_EDITS) {
    throw new AppError(403, "Maximum edit limit reached");
  }

  message.metadata.editHistory.push({
    encryptedContent: encryptText(message.decrypt()),
    editedAt: new Date(),
  });
  message.content.text = cleanText;
  message.metadata.edited = true;
  message.metadata.editedAt = new Date();

  const detection = detectCrisis(cleanText);
  applyCrisisResult(message, detection);
  await message.save();

  const crisis = detection.detected
    ? await respondToCrisis({
        io,
        user,
        source: "edited message",
        severity: detection.severity,
        messageId: message._id,
      })
    : null;

  return {
    message: await populateMessage(Message.findById(message._id)),
    crisis,
  };
};

const deleteMessage = async ({ user, messageId, deleteForEveryone }) => {
  const message = await loadReadableMessage(messageId, user);
  if (!isSame(message.sender, user._id)) {
    throw new AppError(403, "You can only delete your own messages");
  }
  if (!deleteForEveryone) {
    await message.deleteOne();
    return;
  }
  if (Date.now() - message.createdAt > DELETE_WINDOW_MS) {
    throw new AppError(
      403,
      "Messages can only be deleted for everyone within 1 hour"
    );
  }
  message.isDeleted = true;
  message.deletedBy = user._id;
  message.deletedAt = new Date();
  message.content.text = "This message was deleted";
  message.metadata.editHistory = [];
  await message.save();
};

const listMessages = async ({ user, conversationId, pagination, before, after }) => {
  await assertConversationAccess(conversationId, user);

  const filter = { conversationId, ...VISIBLE };
  if (before || after) {
    filter.createdAt = {
      ...(before && { $lt: new Date(before) }),
      ...(after && { $gt: new Date(after) }),
    };
  }

  const [messages, total] = await Promise.all([
    populateMessage(Message.find(filter))
      .sort({ createdAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit),
    Message.countDocuments(filter),
  ]);

  await Message.updateMany(
    { conversationId, recipient: user._id, "status.read": false },
    { $set: { "status.read": true, "status.readAt": new Date() } }
  );

  return { messages: messages.reverse(), total };
};

const listPrivateConversations = async (user, { skip, limit }) => {
  const latest = await Message.aggregate([
    {
      $match: {
        ...VISIBLE,
        recipient: { $exists: true },
        $or: [{ sender: user._id }, { recipient: user._id }],
      },
    },
    { $sort: { createdAt: -1 } },
    { $group: { _id: "$conversationId", messageId: { $first: "$_id" }, at: { $first: "$createdAt" } } },
    { $sort: { at: -1 } },
    { $skip: skip },
    { $limit: limit },
  ]);
  const messages = await populateMessage(
    Message.find({ _id: { $in: latest.map((item) => item.messageId) } })
  );

  return messages.map((message) => ({
    _id: message.conversationId,
    type: "private",
    participants: [message.sender, message.recipient].filter(Boolean),
    lastMessage: message,
  }));
};

const listGroupConversations = async (user, { skip, limit }) => {
  const groups = await Group.find({ "members.user": user._id, isActive: true })
    .select("name type description statistics")
    .sort({ "statistics.lastActivity": -1 })
    .skip(skip)
    .limit(limit);

  return Promise.all(
    groups.map(async (group) => ({
      _id: String(group._id),
      type: "group",
      name: group.name,
      group,
      participants: [],
      lastMessage: await populateMessage(
        Message.findOne({ group: group._id, ...VISIBLE }).sort({
          createdAt: -1,
        })
      ),
    }))
  );
};

const listConversations = async ({ user, type, pagination }) => {
  const lists = await Promise.all([
    type === "group" ? [] : listPrivateConversations(user, pagination),
    type === "private" ? [] : listGroupConversations(user, pagination),
  ]);
  const activity = (item) => Number(item.lastMessage?.createdAt || 0);

  return lists
    .flat()
    .sort((a, b) => activity(b) - activity(a))
    .slice(0, pagination.limit);
};

/**
 * Message text is encrypted, so MongoDB cannot search it. The server decrypts
 * the most recent messages of the user and compares the text.
 */
const searchMessages = async ({ user, query, conversationId, pagination }) => {
  if (typeof query !== "string" || !query.trim()) {
    throw new AppError(400, "Search query is required");
  }
  const filter = { ...VISIBLE };
  if (conversationId) {
    await assertConversationAccess(conversationId, user);
    filter.conversationId = conversationId;
  } else {
    const groups = await Group.find({ "members.user": user._id }).select("_id");
    filter.$or = [
      { sender: user._id },
      { recipient: user._id },
      { group: { $in: groups.map((group) => group._id) } },
    ];
  }

  const recent = await populateMessage(Message.find(filter))
    .sort({ createdAt: -1 })
    .limit(SEARCH_SCAN_LIMIT);
  const wanted = query.trim().toLowerCase();
  const matches = recent.filter((message) =>
    message.decrypt().toLowerCase().includes(wanted)
  );

  return {
    messages: matches.slice(pagination.skip, pagination.skip + pagination.limit),
    total: matches.length,
  };
};

const reactToMessage = async ({ user, messageId, emoji }) => {
  if (typeof emoji !== "string" || !emoji || emoji.length > 16) {
    throw new AppError(400, "Invalid reaction");
  }
  const message = await loadReadableMessage(messageId, user);
  const existing = message.reactions.find((r) => isSame(r.user, user._id));

  if (!existing) {
    message.reactions.push({ user: user._id, emoji });
  } else if (existing.emoji === emoji) {
    message.reactions.pull(existing._id);
  } else {
    existing.emoji = emoji;
    existing.timestamp = new Date();
  }
  await message.save();
  return message.reactions;
};

const reportMessage = async ({ user, messageId, reason, description }) => {
  const message = await loadReadableMessage(messageId, user);
  if (isSame(message.sender, user._id)) {
    throw new AppError(400, "Cannot report your own content");
  }
  if (message.reports.some((r) => isSame(r.reportedBy, user._id))) {
    throw new AppError(400, "You have already reported this message");
  }
  message.reports.push({ reportedBy: user._id, reason, description });
  await message.save();
};

const markMessageRead = async ({ user, messageId }) => {
  const message = await loadReadableMessage(messageId, user);
  if (isSame(message.sender, user._id)) return null;
  return message.markAsRead();
};

module.exports = {
  userRoom,
  groupRoom,
  assertConversationAccess,
  loadGroupForMember,
  createMessage,
  editMessage,
  deleteMessage,
  listMessages,
  listConversations,
  searchMessages,
  reactToMessage,
  reportMessage,
  markMessageRead,
};
