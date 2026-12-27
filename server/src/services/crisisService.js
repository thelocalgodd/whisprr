const User = require("../models/User");
const Notification = require("../models/Notification");
const crisisResources = require("../config/crisisResources");
const { detectCrisis } = require("./crisisDetector");

const ADMIN_ROOM = "admin";

/**
 * Creates one stored notification for each admin and a live event for
 * connected admins. The alert never contains the user's text.
 * Returns the number of admins who received a stored notification.
 */
const raiseAlert = async ({ io, user, source, severity, messageId }) => {
  const admins = await User.find({
    role: "admin",
    isActive: true,
    isBanned: false,
  }).select("_id");

  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await Notification.insertMany(
    admins.map((admin) => ({
      recipient: admin._id,
      type: "crisis_alert",
      title: "Crisis alert",
      message: `Possible crisis from ${user.username} (${source}, ${severity})`,
      data: {
        messageId,
        additionalInfo: { userId: user._id, source, severity },
      },
      priority: "urgent",
      category: "security",
      expiresAt,
    }))
  );

  io?.to(ADMIN_ROOM).emit("crisis:detected", {
    messageId,
    userId: user._id,
    source,
    severity,
  });

  return admins.length;
};

/**
 * Reports a detected crisis. A failed alert must not hide the helplines,
 * so the failure is logged and shown as zero alerted admins.
 */
const respondToCrisis = async (details) => {
  let alertedAdmins = 0;
  try {
    alertedAdmins = await raiseAlert(details);
  } catch (error) {
    console.error("Crisis alert failed:", error.message);
  }
  return {
    severity: details.severity,
    alertedAdmins,
    resources: crisisResources,
  };
};

/** Checks text that is not a stored message. Returns null if nothing matches. */
const screenText = async ({ text, ...context }) => {
  const { detected, severity } = detectCrisis(text);
  return detected ? respondToCrisis({ ...context, severity }) : null;
};

module.exports = { ADMIN_ROOM, detectCrisis, respondToCrisis, screenText };
