const mongoose = require("mongoose");
const { mongoUri } = require("./env");

const connectDB = async () => {
  await mongoose.connect(mongoUri);
  console.log("MongoDB connected");

  mongoose.connection.on("error", (error) => {
    console.error("MongoDB connection error:", error.message);
  });
  mongoose.connection.on("disconnected", () => {
    console.warn("MongoDB disconnected");
  });
};

module.exports = connectDB;
