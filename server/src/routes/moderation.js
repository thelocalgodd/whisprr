const express = require("express");
const router = express.Router();

const {
  moderateMessage,
  getFlaggedContent,
  reportContent,
  blockUser,
  unblockUser,
  getBlockedUsers,
  panicButton,
  getCrisisResources,
  reportValidation,
} = require("../controllers/moderationController");

const { authenticate, requireStaff } = require("../middleware/auth");

router.get("/crisis-resources", getCrisisResources);

router.use(authenticate);
router.post("/messages/:messageId", requireStaff, moderateMessage);

router.get("/flagged", requireStaff, getFlaggedContent);

router.post("/report", reportValidation, reportContent);

router.post("/block/:userId", blockUser);

router.delete("/block/:userId", unblockUser);

router.get("/blocked", getBlockedUsers);

router.post("/panic", panicButton);


module.exports = router;
