const crypto = require("crypto");
const { encryptionKey } = require("../config/env");

const PREFIX = "v2:";
const IV_BYTES = 12;
const TAG_BYTES = 16;

/**
 * Encryption at rest with AES-256-GCM. The server holds the key, so this is
 * not end-to-end encryption: the server can read every message.
 */
const encryptText = (plainText) => {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey, iv);
  const body = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
};

const decryptText = (stored) => {
  if (!stored.startsWith(PREFIX)) {
    throw new Error("Unsupported message encryption format");
  }
  const raw = Buffer.from(stored.slice(PREFIX.length), "base64");
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    encryptionKey,
    raw.subarray(0, IV_BYTES)
  );
  decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([
    decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)),
    decipher.final(),
  ]).toString("utf8");
};

module.exports = { encryptText, decryptText };
