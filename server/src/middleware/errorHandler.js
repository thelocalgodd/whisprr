const multer = require("multer");
const AppError = require("../utils/AppError");

const notFound = (req, res) => {
  res.status(404).json({ error: "Route not found" });
};

const describe = (error) => {
  if (error instanceof AppError) return [error.status, error.message];
  if (error instanceof multer.MulterError) return [400, error.message];
  if (error.name === "ValidationError") return [400, "Validation error"];
  if (error.name === "CastError") return [400, "Invalid ID format"];
  if (error.code === 11000) return [400, "This value already exists"];
  if (error.type === "entity.too.large") return [413, "Request entity too large"];
  if (error.type === "entity.parse.failed") return [400, "Invalid JSON"];
  return [500, "Internal server error"];
};

// Express identifies an error handler by its four parameters.
const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  const [status, message] = describe(error);
  if (status === 500) {
    console.error(`${req.requestId} unhandled error:`, error.stack);
  }
  res.status(status).json({
    error: message,
    requestId: req.requestId,
    crisis: error.crisis,
  });
};

module.exports = { notFound, errorHandler };
