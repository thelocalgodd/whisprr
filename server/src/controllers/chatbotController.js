const chatbotService = require("../services/chatbotService");
const { asyncHandler } = require("../utils/http");

const getStatus = (req, res) => {
  res.json({ aiEnabled: chatbotService.isAiEnabled() });
};

const sendMessage = asyncHandler(async (req, res) => {
  res.json(
    await chatbotService.reply({
      io: req.app.get("io"),
      user: req.user,
      message: req.body.message,
      history: req.body.history,
    })
  );
});

module.exports = { getStatus, sendMessage };
