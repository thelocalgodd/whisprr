const request = require("supertest");
const { app } = require("../src/server");
const User = require("../src/models/User");
const Message = require("../src/models/Message");
const Notification = require("../src/models/Notification");
const { connect, disconnect, createAccounts, verifyCounselor } = require("./helpers");

const as = (account) => ({ Authorization: `Bearer ${account.token}` });

describe("Report and block", () => {
  let user, counselor, admin;

  beforeAll(connect);
  afterAll(disconnect);
  beforeEach(async () => {
    await Promise.all([User, Message, Notification].map((m) => m.deleteMany({})));
    ({ user, counselor, admin } = await createAccounts());
    await verifyCounselor(counselor.id);
  });

  const send = (from, to, text) =>
    request(app)
      .post("/api/messages")
      .set(as(from))
      .send({ recipient: to.id, content: { text } });

  const reportCounselorMessage = async () => {
    const sent = await send(counselor, user, "A rude synthetic message");
    const messageId = sent.body.data._id;
    await request(app)
      .post("/api/moderation/report")
      .set(as(user))
      .send({
        contentId: messageId,
        contentType: "message",
        reason: "harassment",
        description: "Synthetic report text",
      })
      .expect(200);
    return messageId;
  };

  const flaggedFor = async (account) => {
    const { body } = await request(app)
      .get("/api/moderation/flagged")
      .set(as(account))
      .expect(200);
    return body.messages;
  };

  test("people in the chat cannot see that a message has a report", async () => {
    await reportCounselorMessage();
    const id = [user.id, counselor.id].sort().join("-");
    const { body } = await request(app)
      .get(`/api/messages/${id}`)
      .set(as(counselor))
      .expect(200);
    expect(body.messages).toHaveLength(1);
    expect(JSON.stringify(body)).not.toContain("Synthetic report text");
    expect(body.messages[0].reports).toBeUndefined();
  });

  test("an administrator sees the report", async () => {
    await reportCounselorMessage();
    const [message] = await flaggedFor(admin);
    expect(message.reports[0]).toMatchObject({
      reason: "harassment",
      description: "Synthetic report text",
      status: "pending",
    });
  });

  test("a counsellor cannot see or close a report about their own message", async () => {
    const messageId = await reportCounselorMessage();
    expect(await flaggedFor(counselor)).toHaveLength(0);
    await request(app)
      .post(`/api/moderation/messages/${messageId}`)
      .set(as(counselor))
      .send({ action: "approve" })
      .expect(403);
  });

  test("a review closes the report", async () => {
    const messageId = await reportCounselorMessage();
    await request(app)
      .post(`/api/moderation/messages/${messageId}`)
      .set(as(admin))
      .send({ action: "approve" })
      .expect(200);
    expect(await flaggedFor(admin)).toHaveLength(0);
  });

  test("an escalated report stays open", async () => {
    const messageId = await reportCounselorMessage();
    await request(app)
      .post(`/api/moderation/messages/${messageId}`)
      .set(as(admin))
      .send({ action: "escalate" })
      .expect(200);
    expect(await flaggedFor(admin)).toHaveLength(1);
  });

  test("a block stops messages in both directions until it is removed", async () => {
    const url = `/api/moderation/block/${counselor.id}`;
    await request(app).post(url).set(as(user)).expect(200);
    await send(counselor, user, "Hello").expect(403);
    await send(user, counselor, "Hello").expect(403);
    await request(app).delete(url).set(as(user)).expect(200);
    await send(counselor, user, "Hello").expect(201);
  });

  test("a blocked person in crisis still gets the helplines and an alert", async () => {
    await request(app)
      .post(`/api/moderation/block/${user.id}`)
      .set(as(counselor))
      .expect(200);
    const { body } = await send(user, counselor, "Synthetic: I want to end it all").expect(403);
    expect(body.crisis.resources.immediate.mentalHealth).toBe("0800 678 678");
    expect(body.crisis.alertedAdmins).toBe(1);
    expect(await Message.countDocuments()).toBe(0);
  });
});
