const path = require("path");
const Database = require("better-sqlite3");

const dbPath = path.join(__dirname, "tasklink.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    description TEXT NOT NULL,
    actions_json TEXT NOT NULL,
    password_hash TEXT,
    embedding_json TEXT,
    created_at TEXT NOT NULL
  );
`);

const taskColumns = db.prepare("PRAGMA table_info(tasks)").all();
if (!taskColumns.some((column) => column.name === "password_hash")) {
  db.exec("ALTER TABLE tasks ADD COLUMN password_hash TEXT");
}

const insertTaskStmt = db.prepare(`
  INSERT INTO tasks (id, description, actions_json, password_hash, embedding_json, created_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const getTaskByIdStmt = db.prepare(`
  SELECT id, description, actions_json, password_hash, embedding_json, created_at
  FROM tasks
  WHERE id = ?
`);

const getAllTasksStmt = db.prepare(`
  SELECT id, description, actions_json, password_hash, embedding_json, created_at
  FROM tasks
  ORDER BY datetime(created_at) DESC
`);

const updateEmbeddingStmt = db.prepare(`
  UPDATE tasks
  SET embedding_json = ?
  WHERE id = ?
`);

function createTask({ id, description, actions, createdAt, embedding, passwordHash }) {
  insertTaskStmt.run(
    id,
    description,
    JSON.stringify(actions || []),
    passwordHash || null,
    embedding ? JSON.stringify(embedding) : null,
    createdAt
  );
}

function getTaskById(id) {
  const row = getTaskByIdStmt.get(id);
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    description: row.description,
    actions: JSON.parse(row.actions_json || "[]"),
    password_hash: row.password_hash || null,
    password_protected: Boolean(row.password_hash),
    embedding: row.embedding_json ? JSON.parse(row.embedding_json) : null,
    created_at: row.created_at,
  };
}

function listTasks() {
  return getAllTasksStmt.all().map((row) => ({
    id: row.id,
    description: row.description,
    actions: JSON.parse(row.actions_json || "[]"),
    password_protected: Boolean(row.password_hash),
    embedding: row.embedding_json ? JSON.parse(row.embedding_json) : null,
    created_at: row.created_at,
  }));
}

function updateTaskEmbedding(id, embedding) {
  updateEmbeddingStmt.run(JSON.stringify(embedding), id);
}

module.exports = {
  dbPath,
  createTask,
  getTaskById,
  listTasks,
  updateTaskEmbedding,
};
