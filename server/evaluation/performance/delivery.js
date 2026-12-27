/**
 * Measures the time from send to receipt, and counts lost messages.
 * 1. Socket.IO events. The server supports them, but the browser apps do not use them.
 * 2. Polling every 4 seconds, as in the browser app (client/src/hooks/use-chat.ts).
 * Usage: MONGODB_URI_TEST=mongodb://127.0.0.1:27017 node evaluation/performance/delivery.js
 */
const fs = require("fs");
const path = require("path");
const { io } = require("socket.io-client");
const { BASE, withServer, request, register, summarize, environment } = require("./testServer");

const POLL_MS = 4000;
const TIMEOUT_MS = 10000;
const SOCKET = { pairs: 4, messages: 25 };
const POLLING = { pairs: 20, messages: 3 };

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const createPairs = (count, prefix) =>
  Promise.all(
    Array.from({ length: count }, async (_, i) => ({
      sender: await register(`${prefix}_s${i}`),
      receiver: await register(`${prefix}_r${i}`),
    }))
  );

const connect = async ({ token }) => {
  const socket = io(BASE, { auth: { token }, transports: ["websocket"] });
  await new Promise((resolve, reject) => {
    socket.once("connected", resolve);
    socket.once("connect_error", reject);
  });
  return socket;
};

/** Resolves with the delay, or with null if the message does not arrive. */
const sendBySocket = (from, to, recipient, text) =>
  new Promise((resolve) => {
    const finish = (value) => {
      clearTimeout(timer);
      to.off("message:new", onMessage);
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), TIMEOUT_MS);
    const onMessage = ({ message }) => {
      if (message.content.text === text) finish(performance.now() - start);
    };
    to.on("message:new", onMessage);
    const start = performance.now();
    from.emit("message:send", { recipient, content: { text } });
  });

const measureSocket = async () => {
  const pairs = await createPairs(SOCKET.pairs, "socket");
  const results = await Promise.all(
    pairs.map(async ({ sender, receiver }) => {
      const [from, to] = await Promise.all([connect(sender), connect(receiver)]);
      const delays = [];
      for (let i = 0; i < SOCKET.messages; i += 1) {
        delays.push(await sendBySocket(from, to, receiver.id, `Synthetic ${i}`));
      }
      from.close();
      to.close();
      return delays;
    })
  );
  return results.flat();
};

const measurePollingPair = async ({ sender, receiver }) => {
  const url = `/api/messages/${[sender.id, receiver.id].sort().join("-")}`;
  const sentAt = new Map();
  const delays = new Map();
  let isDone = false;

  const poll = async () => {
    await wait(Math.random() * POLL_MS);
    while (!isDone) {
      const { messages } = await request("GET", url, { token: receiver.token });
      messages.forEach(({ content: { text } }) => {
        if (!delays.has(text)) delays.set(text, performance.now() - sentAt.get(text));
      });
      if (delays.size === POLLING.messages) return;
      await wait(POLL_MS);
    }
  };
  const polling = poll();
  for (let i = 0; i < POLLING.messages; i += 1) {
    await wait(Math.random() * POLL_MS);
    const text = `Synthetic ${i}`;
    sentAt.set(text, performance.now());
    await request("POST", "/api/messages", {
      token: sender.token,
      body: { recipient: receiver.id, content: { text } },
    });
  }
  await Promise.race([polling, wait(TIMEOUT_MS)]);
  isDone = true;
  return Array.from({ length: POLLING.messages }, (_, i) => delays.get(`Synthetic ${i}`) ?? null);
};

const measurePolling = async () => {
  const pairs = await createPairs(POLLING.pairs, "poll");
  return (await Promise.all(pairs.map(measurePollingPair))).flat();
};

const describe = (delays) => {
  const received = delays.filter((delay) => delay !== null);
  return { sent: delays.length, lost: delays.length - received.length, ...summarize(received) };
};

const main = async () => {
  const socket = describe(await withServer(measureSocket));
  const polling = describe(await withServer(measurePolling));
  const report = {
    environment: environment(),
    socket: { concurrentPairs: SOCKET.pairs, ...socket },
    polling: { concurrentPairs: POLLING.pairs, intervalMs: POLL_MS, ...polling },
  };
  fs.writeFileSync(
    path.join(__dirname, "results", "delivery.json"),
    JSON.stringify(report, null, 2) + "\n"
  );
  console.table({ socket, polling });
};

main();
