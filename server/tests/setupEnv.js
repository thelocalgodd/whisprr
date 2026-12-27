// Runs before each test file. All values are dummies for a local database.
const LOCAL_URI = process.env.MONGODB_URI_TEST || "mongodb://127.0.0.1:27017";

const { hostname } = new URL(LOCAL_URI);
if (!["127.0.0.1", "localhost"].includes(hostname)) {
  throw new Error("Tests delete data. MONGODB_URI_TEST must be a local database.");
}

const uri = new URL(LOCAL_URI);
uri.pathname = `/whisprr_test_${process.env.JEST_WORKER_ID || 1}`;

Object.assign(process.env, {
  NODE_ENV: "test",
  MONGODB_URI: uri.toString(),
  JWT_SECRET: "test-only-access-secret-0123456789abcdef",
  JWT_REFRESH_SECRET: "test-only-refresh-secret-0123456789abcdef",
  ENCRYPTION_KEY: "0f".repeat(32),
  GROQ_API_KEY: "",
  STUN_URLS: "",
});
