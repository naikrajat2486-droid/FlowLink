const crypto = require("crypto");

function hashPassword(password) {
  const trimmed = `${password || ""}`.trim();
  if (!trimmed) {
    return null;
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(trimmed, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash) {
    return true;
  }

  const trimmed = `${password || ""}`.trim();
  if (!trimmed) {
    return false;
  }

  const [salt, originalHash] = String(storedHash).split(":");
  if (!salt || !originalHash) {
    return false;
  }

  const candidateHash = crypto.scryptSync(trimmed, salt, 64).toString("hex");
  const originalBuffer = Buffer.from(originalHash, "hex");
  const candidateBuffer = Buffer.from(candidateHash, "hex");
  if (originalBuffer.length !== candidateBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(originalBuffer, candidateBuffer);
}

module.exports = {
  hashPassword,
  verifyPassword,
};
