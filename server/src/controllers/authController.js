const User = require("../models/User");
const authService = require("../services/authService");
const { screenText } = require("../services/crisisService");
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const { asyncHandler } = require("../utils/http");
const pickPaths = require("../utils/pickPaths");

const EDITABLE_FIELDS = [
  "profile.displayName",
  "profile.bio",
  "profile.pronouns",
  "profile.timezone",
  "profile.languages",
  "preferences.theme",
  "preferences.language",
  "preferences.fontSize",
  "privacy.showOnlineStatus",
  "privacy.allowDirectMessages",
];

const register = asyncHandler(async (req, res) => {
  const { username, password, role } = req.body;
  const data = await authService.register({ username, password, role });
  res.status(201).json({
    success: true,
    message: "User registered successfully",
    data,
  });
});

const login = asyncHandler(async (req, res) => {
  const data = await authService.login(req.body);
  res.json({ success: true, message: "Login successful", data });
});

const refreshToken = asyncHandler(async (req, res) => {
  const data = await authService.refresh(req.body.refreshToken);
  res.json({ success: true, data });
});

const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.user, req.body?.refreshToken);
  res.json({ success: true, message: "Logged out successfully" });
});

const logoutAll = asyncHandler(async (req, res) => {
  await authService.revokeAll(req.user._id);
  res.json({ success: true, message: "Logged out from all devices" });
});

const changePassword = asyncHandler(async (req, res) => {
  const data = await authService.changePassword(req.user._id, req.body);
  res.json({ success: true, message: "Password changed successfully", data });
});

const getProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user });
});

const updateProfile = asyncHandler(async (req, res) => {
  const updates = pickPaths(req.body, EDITABLE_FIELDS);
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { returnDocument: "after", runValidators: true }
  );
  const crisis = await screenText({
    text: [updates["profile.displayName"], updates["profile.bio"]]
      .filter(Boolean)
      .join("\n"),
    io: req.app.get("io"),
    user: req.user,
    source: "profile text",
  });
  res.json({
    success: true,
    message: "Profile updated successfully",
    data: user,
    crisis,
  });
});

const registerValidation = [
  body("username")
    .matches(/^[A-Za-z0-9_-]{3,30}$/)
    .withMessage(
      "Username must have 3 to 30 letters, digits, hyphens or underscores"
    ),
  body("role").optional().isIn(["user", "counselor"]).withMessage("Invalid role"),
  validate,
];

module.exports = {
  registerValidation,
  register,
  login,
  refreshToken,
  logout,
  logoutAll,
  changePassword,
  getProfile,
  updateProfile,
};
