const express = require("express");
const { v4: uuidv4 } = require("uuid");
const { createTask } = require("../db/store");
const { generateEmbeddingForText } = require("../../supermemory/embed");
const { hashPassword } = require("../security/password");

const router = express.Router();
const FALLBACK_BASE_URL = `http://localhost:${Number(process.env.PORT) || 3001}`;

function getBaseUrl(req) {
  if (process.env.APP_BASE_URL) {
    return process.env.APP_BASE_URL;
  }

  const forwardedProto = req.headers["x-forwarded-proto"];
  const forwardedHost = req.headers["x-forwarded-host"];
  if (forwardedProto && forwardedHost) {
    const proto = String(forwardedProto).split(",")[0].trim();
    const host = String(forwardedHost).split(",")[0].trim();
    return `${proto}://${host}`;
  }

  const host = req.get("host");
  if (host) {
    return `${req.protocol}://${host}`;
  }

  return FALLBACK_BASE_URL;
}

router.post("/", async (req, res) => {
  try {
    const { description, actions, password } = req.body || {};
    if (!description || !Array.isArray(actions) || !`${password || ""}`.trim()) {
      return res.status(400).json({
        error:
          "Invalid payload. Expected { description: string, actions: Action[], password: string }",
      });
    }

    if (`${password}`.trim().length > 64) {
      return res.status(400).json({ error: "Password must be 64 characters or fewer" });
    }

    const id = uuidv4();
    const createdAt = new Date().toISOString();
    createTask({
      id,
      description,
      actions,
      createdAt,
      embedding: null,
      passwordHash: hashPassword(`${password}`.trim()),
    });

    generateEmbeddingForText({ id, text: description }).catch((err) => {
      console.error("Embedding generation failed:", err.message);
    });

    return res.status(201).json({
      id,
      shareUrl: `${getBaseUrl(req)}/replay/${id}`,
      passwordProtected: true,
    });
  } catch (error) {
    console.error("Failed to save recording:", error);
    return res.status(500).json({ error: "Failed to save recording" });
  }
});

module.exports = router;
