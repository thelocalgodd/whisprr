const MIN_SECRET_LENGTH = 32;
const REQUIRED = [
  "MONGODB_URI",
  "JWT_SECRET",
  "JWT_REFRESH_SECRET",
  "ENCRYPTION_KEY",
];

const parseList = (value, fallback) =>
  (value || fallback)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

/**
 * Reads and checks the environment. Error messages name the variable only.
 * They never contain the value.
 */
const loadConfig = (env) => {
  const problems = [];

  REQUIRED.forEach((name) => {
    if (!env[name]) {
      problems.push(`${name} is missing`);
    } else if (/^your_|change_in_production/i.test(env[name])) {
      problems.push(`${name} still has the example value`);
    }
  });

  ["JWT_SECRET", "JWT_REFRESH_SECRET"].forEach((name) => {
    if (env[name] && env[name].length < MIN_SECRET_LENGTH) {
      problems.push(`${name} must have at least ${MIN_SECRET_LENGTH} characters`);
    }
  });

  if (env.JWT_SECRET && env.JWT_SECRET === env.JWT_REFRESH_SECRET) {
    problems.push("JWT_SECRET and JWT_REFRESH_SECRET must be different");
  }

  if (env.ENCRYPTION_KEY && !/^[0-9a-f]{64}$/i.test(env.ENCRYPTION_KEY)) {
    problems.push("ENCRYPTION_KEY must be 64 hexadecimal characters");
  }

  if (problems.length > 0) {
    throw new Error(
      `Invalid environment:\n- ${problems.join("\n- ")}\nRun "npm run setup" to create a .env file.`
    );
  }

  return Object.freeze({
    nodeEnv: env.NODE_ENV || "development",
    port: Number(env.PORT) || 5000,
    mongoUri: env.MONGODB_URI,
    jwtSecret: env.JWT_SECRET,
    jwtRefreshSecret: env.JWT_REFRESH_SECRET,
    jwtExpire: env.JWT_EXPIRE || "1d",
    jwtRefreshExpire: env.JWT_REFRESH_EXPIRE || "30d",
    encryptionKey: Buffer.from(env.ENCRYPTION_KEY, "hex"),
    corsOrigins: [
      ...parseList(env.CLIENT_URL, "http://localhost:3000"),
      ...parseList(env.ADMIN_URL, "http://localhost:3001"),
    ],
    groqApiKey: env.GROQ_API_KEY || null,
    groqModel: env.GROQ_MODEL || "openai/gpt-oss-20b",
    // Empty by default, so that no third party sees caller IP addresses.
    stunUrls: parseList(env.STUN_URLS, ""),
  });
};

module.exports = { loadConfig };
