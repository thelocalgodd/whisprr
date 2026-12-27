const express = require("express");
const {
  registerValidation,
  register,
  login,
  refreshToken,
  logout,
  logoutAll,
  changePassword,
  getProfile,
  updateProfile,
} = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");
const { rateLimiters } = require("../middleware/security");

const router = express.Router();

router.post("/register", rateLimiters.auth, registerValidation, register);
router.post("/login", rateLimiters.auth, login);
router.post("/refresh-token", rateLimiters.auth, refreshToken);

router.use(authenticate);
router.post("/logout", logout);
router.post("/logout-all", logoutAll);
router.post("/change-password", rateLimiters.auth, changePassword);
router.get("/profile", getProfile);
router.put("/profile", updateProfile);

module.exports = router;
