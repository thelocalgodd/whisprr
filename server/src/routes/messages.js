const express = require("express");
const {
  sendMessage,
  getMessages,
  editMessage,
  deleteMessage,
  reactToMessage,
  reportMessage,
  searchMessages,
  getConversations,
} = require("../controllers/messageController");
const { authenticate } = require("../middleware/auth");
const { rateLimiters } = require("../middleware/security");

const router = express.Router();

router.use(authenticate);
router.post("/", rateLimiters.message, sendMessage);
router.get("/conversations", getConversations);
router.get("/search", searchMessages);
router.get("/:conversationId", getMessages);
router.put("/:messageId", rateLimiters.message, editMessage);
router.delete("/:messageId", deleteMessage);
router.post("/:messageId/react", reactToMessage);
router.post("/:messageId/report", reportMessage);

module.exports = router;
