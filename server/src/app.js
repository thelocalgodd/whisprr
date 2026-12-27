const express = require("express");
const cors = require("cors");
const compression = require("compression");
const config = require("./config/env");
const { middleware, rateLimiters } = require("./middleware/security");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const corsOptions = {
  origin: config.corsOrigins,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

const app = express();

if (config.nodeEnv === "production") app.set("trust proxy", 1);

app.use(middleware.requestId);
app.use(middleware.requestLogger);
app.use(middleware.helmet);
app.use(cors(corsOptions));
app.use(compression());
app.use(rateLimiters.general);
app.use(express.json({ limit: "100kb" }));
app.use(middleware.mongoSanitize);
app.use(middleware.hpp);

app.get("/health", (req, res) => {
  res.json({ status: "healthy", timestamp: new Date().toISOString() });
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/counselors", require("./routes/counselors"));
app.use("/api/messages", require("./routes/messages"));
app.use("/api/groups", require("./routes/groups"));
app.use("/api/calls", require("./routes/calls"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/moderation", require("./routes/moderation"));
app.use("/api/resources", require("./routes/resources"));
app.use("/api/notifications", require("./routes/notifications"));
app.use("/api/chatbot", require("./routes/chatbot"));

app.use(notFound);
app.use(errorHandler);

module.exports = { app, corsOptions };
