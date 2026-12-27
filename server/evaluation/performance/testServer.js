/**
 * Starts the real server in a child process with random secrets and a temporary
 * local database. The database is deleted at the end.
 */
const { spawn, execFileSync } = require("child_process");
const crypto = require("crypto");
const os = require("os");
const path = require("path");
const mongoose = require("mongoose");

const ROOT = path.join(__dirname, "../..");
const PORT = 5077;
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = "synthetic-pass-1";
const LOCAL_HOSTS = ["127.0.0.1", "localhost"];

const mongoUri = () => {
  const uri = new URL(process.env.MONGODB_URI_TEST || "mongodb://127.0.0.1:27017");
  if (!LOCAL_HOSTS.includes(uri.hostname)) throw new Error("Use a local database only");
  uri.pathname = `/whisprr_perf_${process.pid}`;
  return uri.toString();
};

const request = async (method, url, { token, body } = {}) => {
  const response = await fetch(`${BASE}${url}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`${method} ${url}: ${response.status} ${data.error}`);
  return data;
};

const waitUntilReady = async () => {
  for (let i = 0; i < 100; i += 1) {
    const ready = await fetch(`${BASE}/health`).then((r) => r.ok, () => false);
    if (ready) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("The server did not start");
};

const withServer = async (run) => {
  const uri = mongoUri();
  const secret = () => crypto.randomBytes(32).toString("hex");
  const env = {
    PATH: process.env.PATH,
    NODE_ENV: "production",
    PORT: String(PORT),
    MONGODB_URI: uri,
    JWT_SECRET: secret(),
    JWT_REFRESH_SECRET: secret(),
    ENCRYPTION_KEY: secret(),
    // Empty, so that no text leaves this computer.
    GROQ_API_KEY: "",
  };
  execFileSync("node", ["scripts/createAdmin.js"], {
    cwd: ROOT,
    env: { ...env, ADMIN_USERNAME: "perfadmin", ADMIN_PASSWORD: "synthetic-admin-1" },
  });
  const child = spawn("node", ["src/server.js"], { cwd: ROOT, env, stdio: "ignore" });
  try {
    await waitUntilReady();
    return await run();
  } finally {
    child.kill();
    const connection = await mongoose.createConnection(uri).asPromise();
    await connection.dropDatabase();
    await connection.close();
  }
};

const register = async (username) => {
  const { data } = await request("POST", "/api/auth/register", {
    body: { username, password: PASSWORD, role: "user" },
  });
  return { id: data.user._id, username, token: data.token };
};

const summarize = (samples) => {
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (p) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
  const round = (value) => Number(value.toFixed(1));
  return {
    samples: sorted.length,
    medianMs: round(at(0.5)),
    p95Ms: round(at(0.95)),
    maxMs: round(sorted.at(-1)),
  };
};

const environment = () => ({
  date: new Date().toISOString(),
  cpu: os.cpus()[0].model,
  memoryGb: Math.round(os.totalmem() / 2 ** 30),
  platform: `${os.platform()} ${os.release()}`,
  node: process.version,
  note: "Client, server and database on one computer. No network delay.",
});

module.exports = { BASE, PASSWORD, withServer, request, register, summarize, environment };
