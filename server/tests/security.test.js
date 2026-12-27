const fs = require("fs");
const request = require("supertest");
const mongoose = require("mongoose");
const { app } = require("../src/server");
const User = require("../src/models/User");
const Group = require("../src/models/Group");
const Message = require("../src/models/Message");
const Resource = require("../src/models/Resource");
const { uploadPath } = require("../src/middleware/uploads");
const {
  PASSWORD,
  connect,
  disconnect,
  createAccounts,
  createUser,
  verifyCounselor,
} = require("./helpers");

const PUBLIC_ROUTES = [
  "GET /health",
  "POST /api/auth/register",
  "POST /api/auth/login",
  "POST /api/auth/refresh-token",
  "GET /api/counselors/",
  "GET /api/groups/",
  "GET /api/resources/",
  "GET /api/resources/:resourceId",
  "GET /api/resources/:resourceId/file",
  "GET /api/moderation/crisis-resources",
];

/** Reads every route from the Express router, so a new route is also checked. */
const listRoutes = () => {
  const prefixOf = (layer) =>
    layer.regexp.source
      .replace("^\\/", "/")
      .replace("\\/?(?=\\/|$)", "")
      .replaceAll("\\/", "/");
  const own = (layer, prefix) =>
    Object.keys(layer.route.methods).map((method) => ({
      method,
      name: `${method.toUpperCase()} ${prefix}${layer.route.path}`,
      url: (prefix + layer.route.path).replace(/:\w+/g, String(new mongoose.Types.ObjectId())),
    }));
  return app._router.stack.flatMap((layer) => {
    if (layer.route) return own(layer, "");
    if (layer.name !== "router") return [];
    return layer.handle.stack
      .filter((inner) => inner.route)
      .flatMap((inner) => own(inner, prefixOf(layer)));
  });
};

const as = (account) => ({ Authorization: `Bearer ${account.token}` });

describe("Access control", () => {
  let user, counselor, admin;

  beforeAll(connect);
  afterAll(disconnect);
  beforeEach(async () => {
    await Promise.all([User, Group, Message, Resource].map((m) => m.deleteMany({})));
    ({ user, counselor, admin } = await createAccounts());
  });

  const routes = listRoutes();

  test("the route list is complete", () => {
    expect(routes.length).toBeGreaterThan(70);
    const names = routes.map((route) => route.name);
    PUBLIC_ROUTES.forEach((name) => expect(names).toContain(name));
  });

  test("every private route needs a token", async () => {
    const open = [];
    for (const { method, name, url } of routes) {
      if (PUBLIC_ROUTES.includes(name)) continue;
      const response = await request(app)[method](url);
      if (response.status !== 401) open.push(`${name} ${response.status}`);
    }
    expect(open).toEqual([]);
  });

  test("every admin route rejects a normal user", async () => {
    const open = [];
    for (const { method, name, url } of routes) {
      if (!name.includes("/api/admin/")) continue;
      const response = await request(app)[method](url).set(as(user));
      if (response.status !== 403) open.push(`${name} ${response.status}`);
    }
    expect(open).toEqual([]);
  });

  test("nobody can register as an administrator", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ username: "attacker", password: PASSWORD, role: "admin" })
      .expect(400);
    expect(await User.countDocuments({ username: "attacker" })).toBe(0);
  });

  test("registration ignores fields that give extra rights", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({
        username: "sneaky",
        password: PASSWORD,
        role: "counselor",
        counselorInfo: { isVerified: true },
      })
      .expect(201);
    const saved = await User.findOne({ username: "sneaky" });
    expect(saved.counselorInfo.isVerified).toBe(false);
  });

  test("the password reset route does not exist", async () => {
    await request(app).post("/api/auth/forgot-password").set(as(user)).send({}).expect(404);
  });

  test("a user can change profile text but not the role", async () => {
    await request(app)
      .put("/api/auth/profile")
      .set(as(user))
      .send({ role: "admin", profile: { bio: "Synthetic bio" } })
      .expect(200);
    const saved = await User.findById(user.id);
    expect(saved.profile.bio).toBe("Synthetic bio");
    expect(saved.role).toBe("user");
  });

  test("operators in the login body do not match a user", async () => {
    await request(app)
      .post("/api/auth/login")
      .send({ username: { $ne: null }, password: { $ne: null } })
      .expect(400);
  });

  test("an unverified counsellor cannot read flagged messages", async () => {
    await request(app).get("/api/moderation/flagged").set(as(counselor)).expect(403);
    await verifyCounselor(counselor.id);
    await request(app).get("/api/moderation/flagged").set(as(counselor)).expect(200);
  });

  test("logout-all, a password change and a ban end access", async () => {
    await request(app).post("/api/auth/logout-all").set(as(user)).expect(200);
    await request(app).get("/api/auth/profile").set(as(user)).expect(401);

    const second = await createUser("second");
    await request(app)
      .post("/api/auth/change-password")
      .set(as(second))
      .send({ currentPassword: PASSWORD, newPassword: "another-password" })
      .expect(200);
    await request(app).get("/api/auth/profile").set(as(second)).expect(401);
    await request(app)
      .post("/api/auth/login")
      .send({ username: "second", password: "another-password" })
      .expect(200);

    const third = await createUser("third");
    await request(app)
      .post(`/api/admin/users/${third.id}/ban`)
      .set(as(admin))
      .send({ reason: "Synthetic ban reason", permanent: true })
      .expect(200);
    await request(app).get("/api/auth/profile").set(as(third)).expect(401);
    await request(app)
      .post("/api/auth/login")
      .send({ username: "third", password: PASSWORD })
      .expect(403);
  });

  test("a refresh token works once", async () => {
    const send = () =>
      request(app)
        .post("/api/auth/refresh-token")
        .send({ refreshToken: user.refreshToken });
    await send().expect(200);
    await send().expect(401);
  });

  test("five wrong passwords lock the account", async () => {
    const login = (password) =>
      request(app).post("/api/auth/login").send({ username: "testuser", password });
    for (let i = 0; i < 5; i += 1) await login("wrong-password").expect(401);
    await login(PASSWORD).expect(423);
  });

  test("group messages are for members only", async () => {
    const group = await Group.create({
      name: "Synthetic group",
      description: "A synthetic group",
      category: "anxiety",
      creator: counselor.id,
      members: [{ user: counselor.id, role: "admin" }],
    });
    const url = `/api/groups/${group._id}`;
    await request(app).get(`${url}/messages`).set(as(user)).expect(403);
    await request(app)
      .post(`${url}/messages`)
      .set(as(user))
      .send({ content: { text: "Hello" } })
      .expect(403);
    const details = await request(app).get(url).set(as(user)).expect(200);
    expect(details.body.group.members).toBeUndefined();

    await request(app).post(`${url}/join`).set(as(user)).expect(200);
    await request(app)
      .post(`${url}/messages`)
      .set(as(user))
      .send({ content: { text: "Hello" } })
      .expect(201);
    const list = await request(app).get(`${url}/messages`).set(as(counselor)).expect(200);
    expect(list.body.data.messages[0].content.text).toBe("Hello");
  });

  test("a private group is hidden from other users", async () => {
    const created = await request(app)
      .post("/api/groups")
      .set(as(counselor))
      .send({
        name: "Private group",
        description: "A private synthetic group",
        category: "grief",
        type: "private",
      })
      .expect(201);
    const url = `/api/groups/${created.body.group._id}`;
    await request(app).get(url).set(as(user)).expect(403);
    await request(app).post(`${url}/join`).set(as(user)).expect(403);
    const list = await request(app).get("/api/groups").expect(200);
    expect(list.body.groups).toHaveLength(0);
  });

  test("the public list has no private group, for any setting or filter", async () => {
    await Group.create({
      name: "Private group",
      description: "A private synthetic group",
      category: "stress",
      type: "private",
      creator: counselor.id,
      settings: { isPublic: true },
    });
    for (const query of ["", "?type=private", "?search=Private"]) {
      const list = await request(app).get(`/api/groups${query}`).expect(200);
      expect(list.body.groups).toHaveLength(0);
    }
  });

  test("my-groups and conversations contain only the user's own items", async () => {
    await Group.create({
      name: "Other group",
      description: "A synthetic group",
      category: "stress",
      creator: counselor.id,
      members: [{ user: counselor.id, role: "admin" }],
    });
    await request(app)
      .post("/api/messages")
      .set(as(counselor))
      .send({ recipient: admin.id, content: { text: "Private text" } })
      .expect(201);
    const groups = await request(app).get("/api/groups/my-groups").set(as(user));
    const conversations = await request(app).get("/api/messages/conversations").set(as(user));
    expect(groups.body.groups).toEqual([]);
    expect(conversations.body.conversations).toEqual([]);
  });

  test("a hidden message leaves the conversation", async () => {
    const sent = await request(app)
      .post("/api/messages")
      .set(as(user))
      .send({ recipient: counselor.id, content: { text: "Hide this" } });
    await request(app)
      .post(`/api/moderation/messages/${sent.body.data._id}`)
      .set(as(admin))
      .send({ action: "hide" })
      .expect(200);
    const list = await request(app)
      .get(`/api/messages/${sent.body.data.conversationId}`)
      .set(as(counselor));
    expect(list.body.messages).toEqual([]);
  });

  test("only an administrator can download a verification document", async () => {
    await request(app)
      .post("/api/counselors/apply-verification")
      .set(as(counselor))
      .field("specializations", JSON.stringify(["anxiety"]))
      .attach("documents", Buffer.from("synthetic"), "certificate.pdf")
      .expect(200);
    const [fileName] = (await User.findById(counselor.id)).counselorInfo.verificationDocuments;
    const url = `/api/counselors/${counselor.id}/documents/0`;

    await request(app).get(`/uploads/verification/${fileName}`).expect(404);
    await request(app).get(url).set(as(user)).expect(403);
    const file = await request(app).get(url).set(as(admin)).expect(200);
    expect(file.headers["content-disposition"]).toContain("attachment");

    const list = await request(app).get("/api/counselors");
    expect(JSON.stringify(list.body)).not.toContain(fileName);
    fs.unlinkSync(uploadPath("verification", fileName));
  });

  test("a client cannot point a resource at a file on the server", async () => {
    const created = await request(app)
      .post("/api/resources")
      .set(as(counselor))
      .send({
        title: "Synthetic resource",
        description: "A synthetic resource",
        type: "article",
        category: "self-help",
        content: { text: "Body", fileUrl: "../../package.json", embedCode: "<script>" },
      })
      .expect(201);
    expect(created.body.resource.content).toEqual({ text: "Body" });
    await request(app)
      .put(`/api/resources/${created.body.resource._id}`)
      .set(as(counselor))
      .send({ content: { text: "New", fileUrl: "../../package.json" } })
      .expect(200);
    await request(app)
      .get(`/api/resources/${created.body.resource._id}/file`)
      .set(as(counselor))
      .expect(404);
  });

  test("only http links are accepted for resources", async () => {
    await request(app)
      .post("/api/resources")
      .set(as(counselor))
      .send({
        title: "Synthetic resource",
        description: "A synthetic resource",
        type: "article",
        category: "self-help",
        externalUrl: "javascript:alert(1)",
      })
      .expect(400);
  });

  test("resources that wait for review stay hidden", async () => {
    await Resource.create({
      title: "Not reviewed",
      description: "A synthetic resource",
      type: "article",
      category: "self-help",
      uploadedBy: counselor.id,
    });
    const list = await request(app).get("/api/resources").set(as(user));
    expect(list.body.resources).toEqual([]);
  });
});
