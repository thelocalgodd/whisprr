const express = require("express");
const { getStatus, sendMessage } = require("../controllers/chatbotController");
const { authenticate } = require("../middleware/auth");
const { rateLimiters } = require("../middleware/security");

const router = express.Router();

router.use(authenticate);
router.get("/status", getStatus);
router.post("/messages", rateLimiters.chatbot, sendMessage);

module.exports = router;
