const messageService = require("../services/messageService");
const {
  asyncHandler,
  readPagination,
  paginationResult,
} = require("../utils/http");

const getIo = (req) => req.app.get("io");

const sendMessage = asyncHandler(async (req, res) => {
  const { recipient, group, content, replyTo } = req.body;
  const result = await messageService.createMessage({
    io: getIo(req),
    sender: req.user,
    recipient,
    group,
    text: content?.text,
    replyTo,
  });

  res.status(201).json({
    message: "Message sent successfully",
    data: result.message,
    crisisDetected: Boolean(result.crisis),
    detectedKeywords: result.detectedKeywords,
    crisis: result.crisis,
  });
});

const getMessages = asyncHandler(async (req, res) => {
  const pagination = readPagination(req.query, 50);
  const { messages, total } = await messageService.listMessages({
    user: req.user,
    conversationId: req.params.conversationId,
    pagination,
    before: req.query.before,
    after: req.query.after,
  });
  res.json({ messages, pagination: paginationResult(pagination, total) });
});

const editMessage = asyncHandler(async (req, res) => {
  const { message, crisis } = await messageService.editMessage({
    io: getIo(req),
    user: req.user,
    messageId: req.params.messageId,
    text: req.body.text,
  });
  res.json({
    message: "Message edited successfully",
    data: message,
    crisisDetected: Boolean(crisis),
    crisis,
  });
});

const deleteMessage = asyncHandler(async (req, res) => {
  const deleteForEveryone = req.body?.deleteForEveryone === true;
  await messageService.deleteMessage({
    user: req.user,
    messageId: req.params.messageId,
    deleteForEveryone,
  });
  res.json({
    message: deleteForEveryone
      ? "Message deleted for everyone"
      : "Message deleted successfully",
  });
});

const reactToMessage = asyncHandler(async (req, res) => {
  const reactions = await messageService.reactToMessage({
    user: req.user,
    messageId: req.params.messageId,
    emoji: req.body.emoji,
  });
  res.json({ message: "Reaction updated successfully", reactions });
});

const reportMessage = asyncHandler(async (req, res) => {
  await messageService.reportMessage({
    user: req.user,
    messageId: req.params.messageId,
    reason: req.body.reason,
    description: req.body.description,
  });
  res.json({ message: "Message reported successfully" });
});

const searchMessages = asyncHandler(async (req, res) => {
  const pagination = readPagination(req.query);
  const { messages, total } = await messageService.searchMessages({
    user: req.user,
    query: req.query.query,
    conversationId: req.query.conversationId,
    pagination,
  });
  res.json({ messages, pagination: paginationResult(pagination, total) });
});

const getConversations = asyncHandler(async (req, res) => {
  const pagination = readPagination(req.query);
  const conversations = await messageService.listConversations({
    user: req.user,
    type: req.query.type,
    pagination,
  });
  res.json({
    conversations,
    pagination: { page: pagination.page, limit: pagination.limit },
  });
});

module.exports = {
  sendMessage,
  getMessages,
  editMessage,
  deleteMessage,
  reactToMessage,
  reportMessage,
  searchMessages,
  getConversations,
};
