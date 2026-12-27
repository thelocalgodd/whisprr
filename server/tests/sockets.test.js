const { io: connectClient } = require("socket.io-client");
const { server } = require("../src/server");
const User = require("../src/models/User");
const Group = require("../src/models/Group");
const Message = require("../src/models/Message");
const Notification = require("../src/models/Notification");
const { connect, disconnect, createAccounts, createUser } = require("./helpers");

const QUIET_MS = 300;

const once = (socket, event) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`No ${event} event`)), 5000);
    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });

describe("Sockets", () => {
  let user, counselor, admin, stranger, url;
  let open = [];

  beforeAll(async () => {
    await connect();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    url = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    await disconnect();
  });
  beforeEach(async () => {
    await Promise.all([User, Group, Message, Notification].map((m) => m.deleteMany({})));
    ({ user, counselor, admin } = await createAccounts());
    stranger = await createUser("stranger");
  });
  afterEach(() => {
    jest.restoreAllMocks();
    open.forEach((socket) => socket.disconnect());
    open = [];
  });

  const start = (token) => {
    const socket = connectClient(url, {
      auth: { token },
      transports: ["websocket"],
      reconnection: false,
      forceNew: true,
    });
    open.push(socket);
    return socket;
  };
  const signIn = async (account) => {
    const socket = start(account.token);
    await once(socket, "connected");
    return socket;
  };
  const conversationId = () => [user.id, counselor.id].sort().join("-");

  test("a connection without a valid token is refused", async () => {
    const error = await once(start("invalid"), "connect_error");
    expect(error.message).toBe("Authentication failed");
  });

  test("another user cannot join or read a private conversation", async () => {
    const [a, b, c] = await Promise.all([user, counselor, stranger].map(signIn));
    c.emit("room:join", { roomId: conversationId(), roomType: "conversation" });
    expect((await once(c, "room:error")).message).toContain("Access denied");

    const received = [];
    c.onAny((event) => received.push(event));
    const delivered = once(b, "message:new");
    a.emit("message:send", { recipient: counselor.id, content: { text: "Private" } });
    expect((await delivered).message.content.text).toBe("Private");
    await new Promise((resolve) => setTimeout(resolve, QUIET_MS));
    expect(received).toEqual([]);
  });

  test("a user cannot join the admin room", async () => {
    const socket = await signIn(user);
    socket.emit("room:join", { roomId: "admin", roomType: "admin" });
    expect((await once(socket, "room:error")).message).toBe("Invalid room");
  });

  test("a crisis message alerts admins and sends helplines to the sender", async () => {
    const [sender, adminSocket] = await Promise.all([user, admin].map(signIn));
    const alert = once(adminSocket, "crisis:detected");
    const resources = once(sender, "crisis:resources");
    sender.emit("message:send", {
      recipient: counselor.id,
      content: { text: "Synthetic: I want to end it all" },
    });
    expect((await resources).resources.immediate.emergency).toBe("112");
    expect(await alert).toMatchObject({ userId: user.id, source: "private message" });
    expect(await Notification.countDocuments({ recipient: admin.id })).toBe(1);
  });

  test("the emergency event reaches admins", async () => {
    const [sender, adminSocket] = await Promise.all([user, admin].map(signIn));
    const alert = once(adminSocket, "crisis:detected");
    const reply = once(sender, "crisis:resources");
    sender.emit("emergency:alert", {});
    expect((await alert).source).toBe("panic button");
    expect((await reply).alertedAdmins).toBe(1);
  });

  test("invalid data gives an error event and does not stop the server", async () => {
    const socket = await signIn(user);
    socket.emit("message:send", null);
    expect((await once(socket, "message:error")).message).toBe("Recipient or group required");
    jest.spyOn(console, "error").mockImplementation(() => {});
    socket.emit("call:signal", { callId: "bad", target: user.id });
    await once(socket, "call:error");
    expect(socket.connected).toBe(true);
  });
});
