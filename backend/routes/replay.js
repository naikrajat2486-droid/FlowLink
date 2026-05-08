const express = require("express");
const { getTaskById } = require("../db/store");
const { verifyPassword } = require("../security/password");

const router = express.Router();

router.get("/:id", (req, res) => {
  try {
    const task = getTaskById(req.params.id);
    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }

    const providedPassword = req.query.password || req.headers["x-task-password"];
    if (task.password_protected && !verifyPassword(providedPassword, task.password_hash)) {
      return res.status(401).json({ error: "Invalid password for this task" });
    }

    return res.json({
      id: task.id,
      description: task.description,
      actions: task.actions,
      password_protected: task.password_protected,
      embedding: task.embedding,
      created_at: task.created_at,
    });
  } catch (error) {
    console.error("Failed to fetch replay script:", error);
    return res.status(500).json({ error: "Failed to fetch replay script" });
  }
});

module.exports = router;
