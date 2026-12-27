const os = require("os");
const mongoose = require("mongoose");
const User = require("../src/models/User");
const authService = require("../src/services/authService");
const { generateTokens } = require("../src/middleware/auth");

const PASSWORD = "password123";

/** Waits for the indexes, so that a test never races with an index build. */
const connect = async () => {
  // The driver loads "os" with import(), which Jest does not support.
  await mongoose.connect(process.env.MONGODB_URI, { runtimeAdapters: { os } });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
};

const disconnect = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
};

const createUser = async (username, role = "user") => {
  const { user, token, refreshToken } = await authService.register({
    username,
    password: PASSWORD,
    role,
  });
  return { id: user._id.toString(), token, refreshToken };
};

/** The API cannot create admins, so tests create them in the database. */
const createAdmin = async (username = "testadmin") => {
  const admin = await User.create({ username, password: PASSWORD, role: "admin" });
  return { id: admin._id.toString(), token: generateTokens(admin).accessToken };
};

const verifyCounselor = (id) =>
  User.updateOne(
    { _id: id },
    {
      "counselorInfo.isVerified": true,
      "counselorInfo.verificationStatus": "approved",
    }
  );

const createAccounts = async () => {
  const [user, counselor, admin] = await Promise.all([
    createUser("testuser"),
    createUser("testcounselor", "counselor"),
    createAdmin(),
  ]);
  return { user, counselor, admin };
};

module.exports = {
  PASSWORD,
  connect,
  disconnect,
  createUser,
  createAdmin,
  createAccounts,
  verifyCounselor,
};
