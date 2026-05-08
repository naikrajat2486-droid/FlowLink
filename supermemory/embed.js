const OpenAI = require("openai");
const { updateTaskEmbedding } = require("../backend/db/store");

const EMBEDDING_MODEL = "text-embedding-3-small";

function getClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new OpenAI({ apiKey });
}

async function embedText(text) {
  const client = getClient();
  if (!client) {
    throw new Error("OPENAI_API_KEY is not set");
  }

  const response = await client.embeddings.create({
    model: EMBEDDING_MODEL,
    input: text,
  });

  return response.data[0].embedding;
}

async function generateEmbeddingForText({ id, text }) {
  if (!text || !id) {
    return null;
  }

  try {
    const embedding = await embedText(text);
    updateTaskEmbedding(id, embedding);
    return embedding;
  } catch (error) {
    console.warn("[TaskLink] Embedding generation skipped:", error.message);
    return null;
  }
}

module.exports = {
  embedText,
  generateEmbeddingForText,
};
