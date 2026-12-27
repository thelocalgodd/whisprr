const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const config = require("../config/env");

const ALGORITHM = "HS256";

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const generateTokens = (user) => {
  const payload = {
    userId: user._id.toString(),
    version: user.security?.tokenVersion || 0,
  };

  return {
    accessToken: jwt.sign(payload, config.jwtSecret, {
      algorithm: ALGORITHM,
      expiresIn: config.jwtExpire,
    }),
    refreshToken: jwt.sign(payload, config.jwtRefreshSecret, {
      algorithm: ALGORITHM,
      expiresIn: config.jwtRefreshExpire,
      jwtid: crypto.randomUUID(),
    }),
  };
};

const verifyWith = (secret) => (token) => {
  try {
    return jwt.verify(token, secret, { algorithms: [ALGORITHM] });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null;
    throw error;
  }
};

const verifyToken = verifyWith(config.jwtSecret);
const verifyRefreshToken = verifyWith(config.jwtRefreshSecret);

const isBanActive = (user) =>
  user.isBanned && (!user.banExpiresAt || user.banExpiresAt > new Date());

/** Returns the active account for a decoded token, or null. */
const findTokenUser = async (decoded) => {
  if (!decoded) return null;
  const user = await User.findById(decoded.userId).select("-password");
  if (!user || !user.isActive) return null;
  if ((user.security?.tokenVersion || 0) !== decoded.version) return null;
  return user;
};

const readBearerToken = (req) => {
  const header = req.header("Authorization") || "";
  return header.startsWith("Bearer ") ? header.slice(7) : null;
};

const authenticate = async (req, res, next) => {
  const token = readBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  try {
    const user = await findTokenUser(verifyToken(token));
    if (!user) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }
    if (isBanActive(user)) {
      return res.status(403).json({
        error: "Account banned",
        reason: user.banReason,
        expiresAt: user.banExpiresAt,
      });
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

/** Sets req.user for a valid token. A missing token is accepted. */
const optionalAuth = (req, res, next) =>
  readBearerToken(req) ? authenticate(req, res, next) : next();

const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    next();
  };

/** Allows admins and approved counsellors. */
const requireStaff = (req, res, next) => {
  if (req.user.role === "admin") return next();
  if (req.user.role !== "counselor") {
    return res.status(403).json({ error: "Counselor access required" });
  }
  if (!req.user.counselorInfo?.isVerified) {
    return res.status(403).json({ error: "Counselor verification required" });
  }
  next();
};

module.exports = {
  hashToken,
  generateTokens,
  verifyToken,
  verifyRefreshToken,
  findTokenUser,
  isBanActive,
  authenticate,
  optionalAuth,
  authorize,
  requireStaff,
};
