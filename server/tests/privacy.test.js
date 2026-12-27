const request = require("supertest");
const { app } = require("../src/server");
const User = require("../src/models/User");
const Message = require("../src/models/Message");
const Resource = require("../src/models/Resource");
const { encryptText, decryptText } = require("../src/utils/messageCrypto");
const { connect, disconnect, createAccounts } = require("./helpers");

const DAY_MS = 24 * 60 * 60 * 1000;
const as = (account) => ({ Authorization: `Bearer ${account.token}` });

describe("Privacy", () => {
  let user, counselor, admin;

  beforeAll(connect);
  afterAll(disconnect);
  beforeEach(async () => {
    await Promise.all([User, Message, Resource].map((m) => m.deleteMany({})));
    ({ user, counselor, admin } = await createAccounts());
  });

  const send = (text) =>
    request(app)
      .post("/api/messages")
      .set(as(user))
      .send({ recipient: counselor.id, content: { text } })
      .expect(201);

  test("the database stores no readable text, also after an edit", async () => {
    const sent = await send("first synthetic text");
    await request(app)
      .put(`/api/messages/${sent.body.data._id}`)
      .set(as(user))
      .send({ text: "second synthetic text" })
      .expect(200);
    const raw = JSON.stringify(await Message.collection.find().toArray());
    expect(raw).not.toContain("synthetic text");

    const list = await request(app)
      .get(`/api/messages/${sent.body.data.conversationId}`)
      .set(as(counselor));
    expect(list.body.messages[0].content.text).toBe("second synthetic text");
    expect(JSON.stringify(list.body)).not.toContain("editHistory");
  });

  test("changed cipher text is rejected", () => {
    const cipher = encryptText("text");
    const last = cipher.at(-1) === "A" ? "B" : "A";
    expect(encryptText("text")).not.toBe(cipher);
    expect(decryptText(cipher)).toBe("text");
    expect(() => decryptText(cipher.slice(0, -4) + last.repeat(4))).toThrow();
  });

  test("a message expires after 30 days by a database index", async () => {
    await send("expiry");
    const [message] = await Message.find();
    expect(message.expiresAt - message.createdAt).toBeGreaterThan(29.99 * DAY_MS);
    expect(message.expiresAt - message.createdAt).toBeLessThan(30.01 * DAY_MS);
    const indexes = await Message.collection.indexes();
    expect(indexes.find((i) => i.key.expiresAt).expireAfterSeconds).toBe(0);
  });

  test("sign-in stores no IP address, device or readable token", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .set("User-Agent", "synthetic-agent")
      .send({ username: "testuser", password: "password123" })
      .expect(200);
    const raw = JSON.stringify(await User.collection.findOne({ username: "testuser" }));
    expect(raw).not.toMatch(/ipAddress|deviceInfo|synthetic-agent|127\.0\.0\.1/);
    expect(raw).not.toContain(login.body.data.refreshToken);
    expect(JSON.stringify(login.body)).not.toMatch(/"security"|"password"/);
  });

  test("admin replies contain no password hash or session data", async () => {
    const sent = await send("synthetic private text");
    await request(app)
      .post("/api/moderation/report")
      .set(as(counselor))
      .send({
        contentId: sent.body.data._id,
        contentType: "message",
        reason: "other",
        description: "Synthetic report text",
      })
      .expect(200);

    const details = await request(app).get(`/api/admin/users/${user.id}`).set(as(admin));
    const reports = await request(app).get("/api/admin/reports").set(as(admin));
    for (const { body } of [details, reports]) {
      expect(JSON.stringify(body)).not.toMatch(/"password"|"security"|\$2[aby]\$|encryptedText/);
    }
    expect(JSON.stringify(details.body)).not.toContain("synthetic private text");
    expect(reports.body.reports[0].content).toBe("synthetic private text");
  });

  test("a resource does not show who saved or rated it", async () => {
    const resource = await Resource.create({
      title: "Synthetic resource",
      description: "A synthetic resource",
      type: "article",
      category: "self-help",
      uploadedBy: counselor.id,
      status: "approved",
      metadata: { bookmarks: [user.id], ratings: [{ user: user.id, rating: 4 }] },
    });
    const { body } = await request(app).get(`/api/resources/${resource._id}`);
    expect(JSON.stringify(body)).not.toContain(user.id);
    expect(body.resource.metadata.totalBookmarks).toBe(1);
  });
});
