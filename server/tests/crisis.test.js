const request = require("supertest");
const { app } = require("../src/server");
const User = require("../src/models/User");
const Group = require("../src/models/Group");
const Message = require("../src/models/Message");
const Notification = require("../src/models/Notification");
const Session = require("../src/models/Session");
const { detectCrisis } = require("../src/services/crisisDetector");
const { connect, disconnect, createAccounts } = require("./helpers");

const CRISIS_TEXT = "Synthetic test sentence: I want to end it all";
const as = (account) => ({ Authorization: `Bearer ${account.token}` });

describe("Crisis handling", () => {
  let user, counselor, admin;

  beforeAll(connect);
  afterAll(disconnect);
  beforeEach(async () => {
    await Promise.all(
      [User, Group, Message, Notification, Session].map((m) => m.deleteMany({}))
    );
    ({ user, counselor, admin } = await createAccounts());
  });

  const expectAlert = async (crisis) => {
    expect(crisis.resources.immediate).toEqual({
      emergency: "112",
      mentalHealth: "0800 678 678",
    });
    expect(crisis.alertedAdmins).toBe(1);
    const alerts = await Notification.find({ recipient: admin.id, type: "crisis_alert" });
    expect(alerts).toHaveLength(1);
    expect(JSON.stringify(alerts)).not.toContain("end it all");
  };

  const post = (url, body) => request(app).post(url).set(as(user)).send(body);

  test("the detector finds the five baseline phrases", () => {
    ["suicide", "kill myself", "end it all", "harm myself", "self-harm"].forEach(
      (phrase) => expect(detectCrisis(`x ${phrase.toUpperCase()} x`).detected).toBe(true)
    );
    expect(detectCrisis("I had a quiet day").detected).toBe(false);
  });

  test("private message", async () => {
    const { body } = await post("/api/messages", {
      recipient: counselor.id,
      content: { text: CRISIS_TEXT },
    }).expect(201);
    await expectAlert(body.crisis);
  });

  test("group message", async () => {
    const group = await Group.create({
      name: "Synthetic group",
      description: "A synthetic group",
      category: "anxiety",
      creator: user.id,
      members: [{ user: user.id, role: "admin" }],
    });
    const { body } = await post(`/api/groups/${group._id}/messages`, {
      content: { text: CRISIS_TEXT },
    }).expect(201);
    await expectAlert(body.crisis);
  });

  test("edited message", async () => {
    const sent = await post("/api/messages", {
      recipient: counselor.id,
      content: { text: "Hello" },
    });
    expect(sent.body.crisis).toBeNull();
    const { body } = await request(app)
      .put(`/api/messages/${sent.body.data._id}`)
      .set(as(user))
      .send({ text: CRISIS_TEXT })
      .expect(200);
    await expectAlert(body.crisis);
  });

  test("chatbot message", async () => {
    const { body } = await post("/api/chatbot/messages", { message: CRISIS_TEXT }).expect(200);
    expect(body.source).toBe("crisis");
    expect(body.reply).toContain("0800 678 678");
    await expectAlert(body.crisis);
  });

  test("report text", async () => {
    const { body } = await post("/api/moderation/report", {
      contentId: counselor.id,
      contentType: "user",
      reason: "other",
      description: CRISIS_TEXT,
    }).expect(200);
    await expectAlert(body.crisis);
  });

  test("profile text", async () => {
    const { body } = await request(app)
      .put("/api/auth/profile")
      .set(as(user))
      .send({ profile: { bio: CRISIS_TEXT } })
      .expect(200);
    await expectAlert(body.crisis);
  });

  test("call feedback", async () => {
    const session = await Session.create({
      participants: [user.id, counselor.id],
      counselor: counselor.id,
      type: "counseling",
      status: "ended",
    });
    const { body } = await post(`/api/calls/${session._id}/feedback`, {
      rating: 3,
      comment: CRISIS_TEXT,
    }).expect(200);
    await expectAlert(body.crisis);
  });

  test("panic button without an administrator does not claim an alert", async () => {
    await User.deleteMany({ role: "admin" });
    const { body } = await post("/api/moderation/panic", {}).expect(200);
    expect(body.alertedAdmins).toBe(0);
    expect(body.message).toContain("No administrator received an alert");
    expect(body.message).toContain("112");
  });
});
