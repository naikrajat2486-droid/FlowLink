const path = require("path");
const express = require("express");
const cors = require("cors");
const { spawn } = require("child_process");
const { getTaskById, listTasks } = require("./db/store");
const recordRouter = require("./routes/record");
const replayRouter = require("./routes/replay");
const { searchTasks } = require("../supermemory/search");
const { verifyPassword } = require("./security/password");

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "tasklink-backend" });
});

app.use("/api/record", recordRouter);
app.use("/api/replay", replayRouter);

app.get("/api/search", async (req, res) => {
  try {
    const query = `${req.query.q || ""}`.trim();
    if (!query) {
      return res.status(400).json({ error: "Missing required query parameter q" });
    }

    const results = await searchTasks(query, 3);
    return res.json({ query, results });
  } catch (error) {
    console.error("Search failed:", error);
    return res.status(500).json({ error: "Search failed" });
  }
});

app.get("/api/tasks", (_req, res) => {
  try {
    const tasks = listTasks();
    res.json({ tasks });
  } catch (error) {
    console.error("Failed to list tasks:", error);
    res.status(500).json({ error: "Failed to list tasks" });
  }
});

app.get("/replay/:id", (req, res) => {
  const task = getTaskById(req.params.id);
  if (!task) {
    return res.status(404).send("<h1>Task not found</h1>");
  }

  return res.send(`
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>TaskLink Replay</title>
        <style>
          body { font-family: Arial, sans-serif; background: #f7f8fb; margin: 0; padding: 30px; }
          .card { max-width: 680px; margin: 0 auto; background: white; border-radius: 14px; padding: 24px; box-shadow: 0 8px 30px rgba(0,0,0,0.08); }
          h1 { margin-top: 0; font-size: 1.5rem; }
          p { color: #444; }
          button { background: #4f46e5; color: #fff; border: none; border-radius: 8px; padding: 12px 16px; cursor: pointer; font-size: 1rem; }
          button:disabled { background: #9ca3af; cursor: not-allowed; }
          #status { margin-top: 16px; font-family: monospace; white-space: pre-wrap; background: #111827; color: #e5e7eb; border-radius: 8px; padding: 12px; min-height: 56px; }
        </style>
      </head>
      <body>
        <div class="card">
          <h1>${escapeHtml(task.description)}</h1>
          <p>Task ID: <code>${task.id}</code></p>
          <p>Actions captured: <strong>${task.actions.length}</strong></p>
          ${task.password_protected ? '<p><strong>Password protected task</strong></p>' : ""}
          <input id="taskPassword" type="password" placeholder="Enter task password (if required)" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #d1d5db;border-radius:8px;margin-bottom:12px;" />
          <button id="runBtn">Run this task</button>
          <div id="status">Ready.</div>
        </div>
        <script>
          const runBtn = document.getElementById("runBtn");
          const status = document.getElementById("status");
          const passwordInput = document.getElementById("taskPassword");
          runBtn.addEventListener("click", async () => {
            runBtn.disabled = true;
            status.textContent = "Launching replay engine...";
            try {
              const resp = await fetch("/api/run/${task.id}", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ password: passwordInput.value }),
              });
              const data = await resp.json();
              if (!resp.ok) {
                throw new Error(data.error || "Run failed");
              }
              status.textContent = "Replay started in a visible browser window.\\n" + data.message;
            } catch (err) {
              status.textContent = "Error: " + err.message;
              runBtn.disabled = false;
            }
          });
        </script>
      </body>
    </html>
  `);
});

app.post("/api/run/:id", (req, res) => {
  const task = getTaskById(req.params.id);
  if (!task) {
    return res.status(404).json({ error: "Task not found" });
  }
  if (task.password_protected && !verifyPassword(req.body?.password, task.password_hash)) {
    return res.status(401).json({ error: "Invalid password for this task" });
  }

  const runnerPath = path.join(__dirname, "../replay-engine/runner.js");
  const child = spawn("node", [runnerPath], {
    cwd: path.join(__dirname, ".."),
    stdio: "inherit",
    env: {
      ...process.env,
      TASKLINK_SCRIPT: JSON.stringify(task.actions),
    },
  });

  child.on("error", (error) => {
    console.error("Replay process failed:", error);
  });

  return res.json({
    ok: true,
    message: "Replay engine started. Check backend terminal logs for step-by-step progress.",
  });
});

app.listen(PORT, () => {
  console.log(`TaskLink backend listening on http://localhost:${PORT}`);
});

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
