const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
const mongoSanitize = require("express-mongo-sanitize");
const hpp = require("hpp");
const crypto = require("crypto");

const MINUTE = 60 * 1000;

// Counters stay in memory only. Nothing here stores an IP address on disk.
const createLimiter = ({ windowMs, limit, message, ...options }) =>
  rateLimit({
    windowMs,
    limit,
    message: { error: message },
    standardHeaders: true,
    legacyHeaders: false,
    ...options,
  });

// Use these limiters after authenticate.
const byUser = { keyGenerator: (req) => req.user._id.toString() };

const rateLimiters = {
  general: createLimiter({
    windowMs: MINUTE,
    limit: 300,
    message: "Too many requests, please try again later",
  }),
  auth: createLimiter({
    windowMs: 15 * MINUTE,
    limit: 20,
    message: "Too many failed attempts, please try again later",
    skipSuccessfulRequests: true,
  }),
  message: createLimiter({
    windowMs: MINUTE,
    limit: 30,
    message: "Message rate limit exceeded, please slow down",
    ...byUser,
  }),
  chatbot: createLimiter({
    windowMs: MINUTE,
    limit: 15,
    message: "Chatbot rate limit exceeded, please slow down",
    ...byUser,
  }),
  upload: createLimiter({
    windowMs: 60 * MINUTE,
    limit: 10,
    message: "Upload rate limit exceeded, please try again later",
    ...byUser,
  }),
  call: createLimiter({
    windowMs: 60 * MINUTE,
    limit: 20,
    message: "Call rate limit exceeded, please try again later",
    ...byUser,
  }),
};

const requestId = (req, res, next) => {
  req.requestId = crypto.randomUUID();
  res.setHeader("X-Request-ID", req.requestId);
  next();
};

/**
 * Logs failed requests. The log has no IP address, user, body or query,
 * because queries and bodies can contain message text.
 */
const requestLogger = (req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    if (res.statusCode < 500) return;
    console.error(
      `${req.requestId} ${req.method} ${req.route?.path || "unmatched"} ${res.statusCode} ${Date.now() - start}ms`
    );
  });
  next();
};

module.exports = {
  rateLimiters,
  middleware: {
    helmet: helmet(),
    mongoSanitize: mongoSanitize(),
    hpp: hpp(),
    requestId,
    requestLogger,
  },
};
