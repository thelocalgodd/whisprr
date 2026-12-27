const Group = require("../models/Group");
const Session = require("../models/Session");
const AppError = require("../utils/AppError");
const { verifyToken, findTokenUser, isBanActive } = require("../middleware/auth");
const messageService = require("../services/messageService");
const { ADMIN_ROOM, respondToCrisis } = require("../services/crisisService");

const { userRoom, groupRoom } = messageService;
const conversationRoom = (id) => `conversation:${id}`;
const callRoom = (id) => `call:${id}`;

const MESSAGE_WINDOW_MS = 60 * 1000;
const MESSAGES_PER_WINDOW = 30;
const CALL_ACTIONS = ["mute", "unmute", "video-on", "video-off"];

const authenticateSocket = async (socket, next) => {
  try {
    const user = await findTokenUser(verifyToken(socket.handshake.auth?.token));
    if (!user || isBanActive(user)) {
      return next(new Error("Authentication failed"));
    }
    socket.user = user;
    next();
  } catch (error) {
    console.error("Socket authentication error:", error.message);
    next(new Error("Authentication failed"));
  }
};

const assertCallParticipant = async (callId, userId) => {
  const isParticipant = await Session.exists({
    _id: callId,
    status: "active",
    participants: userId,
  });
  if (!isParticipant) {
    throw new AppError(403, "You are not a participant in this call");
  }
};

/** Checks membership and returns the Socket.IO room name. */
const authorizeRoom = async (user, { roomId, roomType }) => {
  const id = String(roomId);
  if (roomType === "conversation" && id.includes("-")) {
    await messageService.assertConversationAccess(id, user);
    return conversationRoom(id);
  }
  if (roomType === "group") {
    await messageService.loadGroupForMember(id, user);
    return groupRoom(id);
  }
  if (roomType === "call") {
    await assertCallParticipant(id, user._id);
    return callRoom(id);
  }
  throw new AppError(400, "Invalid room");
};

const assertMessageRate = (socket) => {
  const now = Date.now();
  const recent = (socket.data.sentAt || []).filter(
    (time) => now - time < MESSAGE_WINDOW_MS
  );
  if (recent.length >= MESSAGES_PER_WINDOW) {
    throw new AppError(429, "Message rate limit exceeded, please slow down");
  }
  socket.data.sentAt = [...recent, now];
};

const joinRoom = async (socket, io, data) => {
  socket.join(await authorizeRoom(socket.user, data));
  socket.emit("room:joined", { roomId: data.roomId, roomType: data.roomType });
};

const leaveRoom = async (socket, io, { roomId, roomType }) => {
  socket.leave(`${roomType}:${roomId}`);
  socket.emit("room:left", { roomId, roomType });
};

const sendMessage = async (socket, io, { recipient, group, content, replyTo }) => {
  assertMessageRate(socket);
  const { message, crisis } = await messageService.createMessage({
    io,
    sender: socket.user,
    recipient,
    group,
    text: content?.text,
    replyTo,
  });
  socket.emit("message:sent", { messageId: message._id });
  if (crisis) socket.emit("crisis:resources", crisis);
};

const sendTyping = async (socket, io, { conversationId, isTyping }) => {
  const id = String(conversationId);
  const room = id.includes("-") ? conversationRoom(id) : groupRoom(id);
  if (!socket.rooms.has(room)) {
    throw new AppError(403, "Join the conversation first");
  }
  socket.to(room).emit("user:typing", {
    userId: socket.user._id,
    username: socket.user.username,
    isTyping: Boolean(isTyping),
    conversationId: id,
  });
};

const readMessage = async (socket, io, { messageId }) => {
  const message = await messageService.markMessageRead({
    user: socket.user,
    messageId,
  });
  if (!message) return;
  io.to(userRoom(message.sender)).emit("message:read", {
    messageId,
    readBy: socket.user._id,
    readAt: message.status.readAt,
  });
};

const signalCall = async (socket, io, { type, target, signal, callId }) => {
  await assertCallParticipant(callId, socket.user._id);
  await assertCallParticipant(callId, target);
  io.to(userRoom(target)).emit("call:signal", {
    type,
    signal,
    callId,
    from: socket.user._id,
    fromUsername: socket.user.username,
  });
};

const controlCall = async (socket, io, { callId, action }) => {
  await assertCallParticipant(callId, socket.user._id);
  const room = callRoom(callId);
  const member = { userId: socket.user._id, username: socket.user.username };

  if (action === "join") {
    socket.join(room);
    socket.to(room).emit("call:user-joined", member);
  } else if (action === "leave") {
    socket.leave(room);
    socket.to(room).emit("call:user-left", member);
  } else if (CALL_ACTIONS.includes(action)) {
    socket.to(room).emit("call:user-update", { userId: member.userId, action });
  } else {
    throw new AppError(400, "Invalid call action");
  }
};

const raiseEmergency = async (socket, io) => {
  const crisis = await respondToCrisis({
    io,
    user: socket.user,
    source: "panic button",
    severity: "critical",
  });
  socket.emit("crisis:resources", crisis);
};

const EVENTS = {
  "room:join": joinRoom,
  "room:leave": leaveRoom,
  "message:send": sendMessage,
  "message:typing": sendTyping,
  "message:read": readMessage,
  "call:signal": signalCall,
  "call:control": controlCall,
  "emergency:alert": raiseEmergency,
};

const runHandler = async (event, handler, socket, io, data) => {
  try {
    await handler(socket, io, data ?? {});
  } catch (error) {
    const isExpected = error instanceof AppError;
    if (!isExpected) console.error(`Socket ${event} error:`, error.message);
    socket.emit(`${event.split(":")[0]}:error`, {
      message: isExpected ? error.message : "The request failed",
    });
  }
};

const registerSocketHandlers = (io) => {
  io.use(authenticateSocket);

  io.on("connection", async (socket) => {
    Object.entries(EVENTS).forEach(([event, handler]) => {
      socket.on(event, (data) => runHandler(event, handler, socket, io, data));
    });

    try {
      socket.join(userRoom(socket.user._id));
      if (socket.user.role === "admin") socket.join(ADMIN_ROOM);
      const groups = await Group.find({
        "members.user": socket.user._id,
        isActive: true,
      }).select("_id");
      groups.forEach((group) => socket.join(groupRoom(group._id)));
      socket.emit("connected", { userId: socket.user._id });
    } catch (error) {
      console.error("Socket connection error:", error.message);
      socket.disconnect(true);
    }
  });
};

module.exports = { registerSocketHandlers };
