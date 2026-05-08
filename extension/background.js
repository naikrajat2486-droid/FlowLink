const API_BASES = [
  "https://supply-superglue-employee.ngrok-free.dev",
  "http://localhost:3001",
];

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== "TASKLINK_SAVE_TASK") {
    return false;
  }

  saveTask(message.payload)
    .then((result) => sendResponse({ ok: true, result }))
    .catch((error) => sendResponse({ ok: false, error: error.message }));

  return true;
});

async function saveTask(payload) {
  let lastError = "Failed to save task";

  for (const baseUrl of API_BASES) {
    try {
      const resp = await fetch(`${baseUrl}/api/record`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        lastError = data.error || `Save failed (${resp.status})`;
        continue;
      }

      return data;
    } catch (error) {
      lastError = error.message || String(error);
    }
  }

  throw new Error(
    `Unable to reach TaskLink backend via ngrok or localhost. Last error: ${lastError}`
  );
}
