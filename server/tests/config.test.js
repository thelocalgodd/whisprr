const { spawnSync } = require("child_process");
const path = require("path");
const loadConfig = require("../src/config/loadConfig").loadConfig || require("../src/config/loadConfig");

const VALID = {
  MONGODB_URI: "mongodb://127.0.0.1:27017/dummy",
  JWT_SECRET: "a".repeat(40),
  JWT_REFRESH_SECRET: "b".repeat(40),
  ENCRYPTION_KEY: "ab".repeat(32),
};

describe("Configuration", () => {
  test("accepts valid values", () => {
    expect(loadConfig(VALID).encryptionKey).toHaveLength(32);
  });

  test.each(Object.keys(VALID))("fails when %s is missing", (name) => {
    expect(() => loadConfig({ ...VALID, [name]: undefined })).toThrow(name);
  });

  test("fails for short, equal or placeholder secrets", () => {
    expect(() => loadConfig({ ...VALID, JWT_SECRET: "short" })).toThrow("JWT_SECRET");
    expect(() =>
      loadConfig({ ...VALID, JWT_REFRESH_SECRET: VALID.JWT_SECRET })
    ).toThrow("JWT_REFRESH_SECRET");
    expect(() => loadConfig({ ...VALID, ENCRYPTION_KEY: "xyz" })).toThrow("ENCRYPTION_KEY");
  });

  test("does not put a secret value in the error", () => {
    const value = "visible-secret-value";
    expect.assertions(1);
    try {
      loadConfig({ ...VALID, JWT_SECRET: value });
    } catch (error) {
      expect(error.message).not.toContain(value);
    }
  });

  test("the server process stops when a secret is missing", () => {
    const result = spawnSync(process.execPath, ["src/server.js"], {
      cwd: path.join(__dirname, ".."),
      env: { PATH: process.env.PATH, ...VALID, JWT_SECRET: "" },
      encoding: "utf8",
      timeout: 10000,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("JWT_SECRET");
  });
});
