module.exports = {
  testEnvironment: "node",
  setupFiles: ["<rootDir>/tests/setupEnv.js"],
  collectCoverageFrom: ["src/**/*.js"],
  testTimeout: 15000,
};
