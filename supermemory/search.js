const { listTasks } = require("../backend/db/store");
const { embedText } = require("./embed");

function cosineSimilarity(a = [], b = []) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || b.length === 0 || a.length !== b.length) {
    return -1;
  }

  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }

  if (magA === 0 || magB === 0) {
    return -1;
  }

  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

async function searchTasks(query, limit = 3) {
  const tasks = listTasks();
  const queryEmbedding = await embedText(query);

  const scored = tasks
    .filter((task) => Array.isArray(task.embedding) && task.embedding.length > 0)
    .map((task) => ({
      id: task.id,
      description: task.description,
      created_at: task.created_at,
      score: cosineSimilarity(queryEmbedding, task.embedding),
    }))
    .filter((item) => item.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored;
}

module.exports = {
  cosineSimilarity,
  searchTasks,
};
