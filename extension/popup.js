const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const statusEl = document.getElementById("status");
const resultEl = document.getElementById("result");
const descriptionInput = document.getElementById("description");
const taskPasswordInput = document.getElementById("taskPassword");
const debugEl = document.getElementById("debug");

async function getCurrentTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

function setStatus(msg) {
  if (statusEl) {
    statusEl.textContent = msg;
  }
}

function debugLog(msg) {
  if (!debugEl) {
    return;
  }
  const ts = new Date().toLocaleTimeString();
  debugEl.textContent = `[${ts}] ${msg}\n${debugEl.textContent}`.slice(0, 1800);
}

async function sendMessageToRecorder(tabId, message, allowInject = true) {
  try {
    debugLog(`sendMessage: ${message.type}`);
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (err) {
    debugLog(`sendMessage failed: ${err.message || err}`);
    if (!allowInject) {
      throw err;
    }

    // When extension is newly loaded, content script may not exist on open tabs yet.
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"],
    });
    debugLog("Injected content.js into active tab");

    return chrome.tabs.sendMessage(tabId, message);
  }
}

function canRecordOnUrl(url) {
  if (!url) return false;
  return url.startsWith("http://") || url.startsWith("https://");
}

function setRecordingUi(isRecording, actionCount = 0) {
  if (!startBtn || !stopBtn) return;
  // Keep Start enabled so user can always begin a fresh session.
  startBtn.disabled = false;
  stopBtn.disabled = !isRecording;
  if (isRecording) {
    setStatus(`Recording in progress (${actionCount} actions).`);
  } else {
    setStatus("Ready.");
  }
}

async function syncStateFromActiveTab() {
  try {
    const tab = await getCurrentTab();
    if (!tab?.id || !canRecordOnUrl(tab.url)) {
      setStatus("Open a normal website tab (http/https) to start recording.");
      return;
    }

    const state = await sendMessageToRecorder(tab.id, { type: "TASKLINK_GET_STATE" });
    if (state?.ok) {
      setRecordingUi(state.isRecording, state.actionCount || 0);
      debugLog(`State synced. recording=${state.isRecording}, actions=${state.actionCount || 0}`);
    }
  } catch (err) {
    debugLog(`State sync failed: ${err.message || err}`);
  }
}

if (startBtn && stopBtn && descriptionInput && taskPasswordInput) {
startBtn.addEventListener("click", async () => {
  try {
    const tab = await getCurrentTab();
    debugLog(`Start clicked on tab: ${tab?.url || "unknown"}`);
    if (!tab?.id || !canRecordOnUrl(tab.url)) {
      setStatus("Open a normal website tab (http/https) to start recording.");
      debugLog("Blocked: unsupported tab URL");
      return;
    }

    await sendMessageToRecorder(tab.id, { type: "TASKLINK_START_RECORDING" });
    setStatus("Recording started.");
    resultEl.textContent = "";
    setRecordingUi(true, 1);
  } catch (err) {
    setStatus("Failed to start recording. Refresh the page once and try again.");
    debugLog(`Start error: ${err.message || err}`);
    console.error(err);
  }
});

stopBtn.addEventListener("click", async () => {
  let didStop = false;
  try {
    const description = descriptionInput.value.trim();
    debugLog("Stop clicked");
    if (!description) {
      setStatus("Please enter a task description first.");
      debugLog("Blocked: empty description");
      return;
    }
    if (!taskPasswordInput.value.trim()) {
      setStatus("Please enter a required task password.");
      debugLog("Blocked: empty password");
      return;
    }

    const tab = await getCurrentTab();
    if (!tab?.id || !canRecordOnUrl(tab.url)) {
      setStatus("Open the recorded website tab before stopping.");
      debugLog("Blocked: unsupported tab URL on stop");
      return;
    }

    const response = await sendMessageToRecorder(
      tab.id,
      { type: "TASKLINK_STOP_RECORDING" },
      false
    );
    didStop = true;
    const actions = response?.actions || [];
    debugLog(`Captured actions: ${actions.length}`);

    setStatus(`Saving ${actions.length} actions...`);
    chrome.runtime.sendMessage(
      {
        type: "TASKLINK_SAVE_TASK",
        payload: {
          description,
          actions,
          password: taskPasswordInput.value.trim(),
        },
      },
      (saveResult) => {
        if (chrome.runtime.lastError) {
          const msg = chrome.runtime.lastError.message || "Extension runtime error";
          setStatus(`Save failed: ${msg}`);
          debugLog(`Save failed: ${msg}`);
          return;
        }
        if (!saveResult?.ok) {
          setStatus(`Save failed: ${saveResult?.error || "Unknown error"}`);
          debugLog(`Save failed: ${saveResult?.error || "Unknown error"}`);
          return;
        }

        const { id, shareUrl } = saveResult.result;
        setStatus("Saved successfully.");
        debugLog(`Saved task ${id}`);
        resultEl.innerHTML = `Task ID: <strong>${id}</strong><br/>Share URL: <a href="${shareUrl}" target="_blank">${shareUrl}</a><br/>Security: <strong>Password Protected</strong>`;
      }
    );
  } catch (err) {
    setStatus("Failed to stop and save recording.");
    debugLog(`Stop error: ${err.message || err}`);
    console.error(err);
  } finally {
    if (didStop) {
      setRecordingUi(false, 0);
      setTimeout(syncStateFromActiveTab, 200);
    } else {
      syncStateFromActiveTab();
    }
  }
});
}

setRecordingUi(false, 0);
debugLog("Popup loaded");
syncStateFromActiveTab();
