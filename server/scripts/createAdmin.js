#!/usr/bin/env node
/**
 * Creates one administrator. The API refuses to register admins.
 * Usage: ADMIN_USERNAME=name ADMIN_PASSWORD=... npm run create-admin
 */
const mongoose = require("mongoose");
const connectDB = require("../src/config/database");
const User = require("../src/models/User");

const MIN_PASSWORD_LENGTH = 12;

const createAdmin = async () => {
  const { ADMIN_USERNAME: username, ADMIN_PASSWORD: password } = process.env;
  if (!username || !password || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `Set ADMIN_USERNAME and ADMIN_PASSWORD (at least ${MIN_PASSWORD_LENGTH} characters)`
    );
  }
  await connectDB();
  if (await User.exists({ username })) {
    throw new Error("This username already exists. No account was changed.");
  }
  await User.create({ username, password, role: "admin" });
  console.log(`Administrator "${username}" created`);
};

createAdmin()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.connection.close());
