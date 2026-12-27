const { createServer } = require("http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");

const config = require("./config/env");
const connectDB = require("./config/database");
const { app, corsOptions } = require("./app");
const { registerSocketHandlers } = require("./websocket/socketHandlers");

const SHUTDOWN_TIMEOUT_MS = 10 * 1000;

const server = createServer(app);
const io = new Server(server, { cors: corsOptions });

app.set("io", io);
registerSocketHandlers(io);

const shutDown = async (signal, exitCode = 0) => {
  console.log(`${signal}: shutting down`);
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
  await io.close();
  await mongoose.connection.close();
  process.exit(exitCode);
};

const startServer = async () => {
  process.on("SIGTERM", () => shutDown("SIGTERM"));
  process.on("SIGINT", () => shutDown("SIGINT"));
  process.on("uncaughtException", (error) => {
    console.error("Uncaught exception:", error);
    shutDown("uncaughtException", 1);
  });

  await connectDB();
  server.listen(config.port, () => {
    console.log(`Whisprr API (prototype) listening on port ${config.port}`);
  });
};

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  });
}

module.exports = { app, server, io };
