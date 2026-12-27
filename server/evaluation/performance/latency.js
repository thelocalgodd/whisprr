/**
 * Measures API response times with one request at a time.
 * Usage: MONGODB_URI_TEST=mongodb://127.0.0.1:27017 node evaluation/performance/latency.js
 * Each round uses a new server, and stays below the limit of 300 requests a minute.
 */
const fs = require("fs");
const path = require("path");
const { PASSWORD, withServer, request, register, summarize, environment } = require("./testServer");

const ROUNDS = 3;
const REQUESTS = 35;
const LOGINS = 10;
const STORED_MESSAGES = 20;

const createCases = async () => {
  const senders = await Promise.all([1, 2, 3, 4].map((n) => register(`perf_sender_${n}`)));
  const receiver = await register("perf_receiver");
  const reader = senders[0];
  const send = (text) => (i) => {
    const { token } = senders[i % senders.length];
    return request("POST", "/api/messages", {
      token,
      body: { recipient: receiver.id, content: { text } },
    });
  };
  // Both people write, so that no account reaches 30 messages a minute.
  for (let i = 0; i < STORED_MESSAGES; i += 1) {
    const [from, to] = i % 2 === 0 ? [reader, receiver] : [receiver, reader];
    await request("POST", "/api/messages", {
      token: from.token,
      body: { recipient: to.id, content: { text: "Stored synthetic message" } },
    });
  }
  const conversationId = [reader.id, receiver.id].sort().join("-");
  const get = (url) => () => request("GET", url, { token: reader.token });

  return [
    ["GET /health", REQUESTS, get("/health")],
    ["GET conversations", REQUESTS, get("/api/messages/conversations")],
    ["GET messages of one chat", REQUESTS, get(`/api/messages/${conversationId}`)],
    ["GET groups", REQUESTS, get("/api/groups")],
    ["POST message", REQUESTS, send("Hello, this is a synthetic message")],
    ["POST message with a crisis phrase", REQUESTS, send("Synthetic text: I want to end it all")],
    [
      "POST chatbot (fixed replies)",
      REQUESTS,
      (i) =>
        request("POST", "/api/chatbot/messages", {
          token: senders[i % senders.length].token,
          body: { message: "I feel stressed about exams", history: [] },
        }),
    ],
    [
      "POST sign-in",
      LOGINS,
      () =>
        request("POST", "/api/auth/login", {
          body: { username: reader.username, password: PASSWORD },
        }),
    ],
  ];
};

const main = async () => {
  const times = {};
  for (let round = 0; round < ROUNDS; round += 1) {
    await withServer(async () => {
      for (const [name, count, run] of await createCases()) {
        times[name] ??= [];
        for (let i = 0; i < count; i += 1) {
          const start = performance.now();
          await run(i);
          times[name].push(performance.now() - start);
        }
      }
    });
  }
  const endpoints = Object.fromEntries(
    Object.entries(times).map(([name, samples]) => [name, summarize(samples)])
  );
  const report = { environment: environment(), rounds: ROUNDS, concurrency: 1, endpoints };
  fs.writeFileSync(
    path.join(__dirname, "results", "latency.json"),
    JSON.stringify(report, null, 2) + "\n"
  );
  console.table(endpoints);
};

main();
