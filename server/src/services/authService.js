const User = require("../models/User");
const AppError = require("../utils/AppError");
const {
  generateTokens,
  hashToken,
  verifyRefreshToken,
  isBanActive,
} = require("../middleware/auth");

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72; // bcrypt ignores the bytes after this limit
const MAX_SESSIONS = 10;

const assertPassword = (password) => {
  if (
    typeof password !== "string" ||
    password.length < MIN_PASSWORD_LENGTH ||
    Buffer.byteLength(password) > MAX_PASSWORD_BYTES
  ) {
    throw new AppError(
      400,
      `Password must have ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_BYTES} characters`
    );
  }
};

const publicUser = (user) => ({
  _id: user._id,
  username: user.username,
  role: user.role,
  profile: user.profile,
  counselorInfo: user.role === "counselor" ? user.counselorInfo : undefined,
});

/** Stores only a hash of the refresh token. No IP address or device data. */
const openSession = async (user) => {
  const tokens = generateTokens(user);
  user.status.lastSeen = new Date();
  user.security.sessions.push({ tokenHash: hashToken(tokens.refreshToken) });
  if (user.security.sessions.length > MAX_SESSIONS) {
    user.security.sessions = user.security.sessions.slice(-MAX_SESSIONS);
  }
  await user.save();
  return {
    user: publicUser(user),
    token: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  };
};

const register = async ({ username, password, role = "user" }) => {
  assertPassword(password);
  if (await User.exists({ username })) {
    throw new AppError(400, "Username already exists");
  }
  return openSession(new User({ username, password, role }));
};

const login = async ({ username, password }) => {
  if (typeof username !== "string" || typeof password !== "string") {
    throw new AppError(400, "Username and password are required");
  }
  const user = await User.findOne({ username, isActive: true });
  if (!user) throw new AppError(401, "Invalid credentials");
  if (user.isAccountLocked) {
    throw new AppError(423, "Account locked due to multiple failed attempts");
  }
  if (!(await user.comparePassword(password))) {
    await user.incrementLoginAttempts();
    throw new AppError(401, "Invalid credentials");
  }
  if (isBanActive(user)) throw new AppError(403, "Account banned");

  user.security.loginAttempts = 0;
  user.security.lockUntil = undefined;
  return openSession(user);
};

const refresh = async (refreshToken) => {
  if (typeof refreshToken !== "string") {
    throw new AppError(400, "Refresh token required");
  }
  const decoded = verifyRefreshToken(refreshToken);
  const user = decoded && (await User.findById(decoded.userId));
  const tokenHash = hashToken(refreshToken);
  const session = user?.security.sessions.find((s) => s.tokenHash === tokenHash);

  if (
    !session ||
    !user.isActive ||
    isBanActive(user) ||
    user.security.tokenVersion !== decoded.version
  ) {
    throw new AppError(401, "Invalid refresh token");
  }
  user.security.sessions.pull(session._id);
  return openSession(user);
};

const logout = (user, refreshToken) =>
  typeof refreshToken === "string"
    ? User.updateOne(
        { _id: user._id },
        { $pull: { "security.sessions": { tokenHash: hashToken(refreshToken) } } }
      )
    : null;

/** Ends all sessions and makes all access tokens invalid. */
const revokeAll = (userId) =>
  User.updateOne(
    { _id: userId },
    { $set: { "security.sessions": [] }, $inc: { "security.tokenVersion": 1 } }
  );

const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId);
  if (
    typeof currentPassword !== "string" ||
    !(await user.comparePassword(currentPassword))
  ) {
    throw new AppError(400, "Current password is incorrect");
  }
  assertPassword(newPassword);
  user.password = newPassword;
  user.security.sessions = [];
  user.security.tokenVersion += 1;
  return openSession(user);
};

module.exports = {
  register,
  login,
  refresh,
  logout,
  revokeAll,
  changePassword,
};
