let isRecording = false;
let actions = [];
const STORAGE_KEY = "TASKLINK_RECORDER_STATE";

function now() {
  return Date.now();
}

function pushAction(action) {
  if (!isRecording) {
    return;
  }
  actions.push({
    ...action,
    timestamp: now(),
  });
  persistState();
}

function persistState() {
  chrome.storage.local.set({
    [STORAGE_KEY]: {
      isRecording,
      actions,
    },
  });
}

function restoreState() {
  chrome.storage.local.get([STORAGE_KEY], (result) => {
    const state = result?.[STORAGE_KEY];
    if (!state) {
      return;
    }

    isRecording = Boolean(state.isRecording);
    actions = Array.isArray(state.actions) ? state.actions : [];
  });
}

function getUniqueSelector(element) {
  if (!element || element.nodeType !== Node.ELEMENT_NODE) {
    return "";
  }

  if (element.id) {
    return `#${CSS.escape(element.id)}`;
  }

  const testId = element.getAttribute("data-testid");
  if (testId) {
    return `[data-testid="${CSS.escape(testId)}"]`;
  }

  const classList = [...element.classList].filter(Boolean);
  if (classList.length > 0) {
    const classSelector = `${element.tagName.toLowerCase()}.${classList.map((c) => CSS.escape(c)).join(".")}`;
    const nth = getNthChildIndex(element);
    return `${classSelector}:nth-child(${nth})`;
  }

  return buildTagPath(element);
}

function getNthChildIndex(element) {
  let count = 1;
  let sibling = element;
  while (sibling.previousElementSibling) {
    count += 1;
    sibling = sibling.previousElementSibling;
  }
  return count;
}

function buildTagPath(element) {
  const parts = [];
  let current = element;
  while (current && current.nodeType === Node.ELEMENT_NODE && current !== document.body) {
    const part = `${current.tagName.toLowerCase()}:nth-child(${getNthChildIndex(current)})`;
    parts.unshift(part);
    current = current.parentElement;
  }
  return `body > ${parts.join(" > ")}`;
}

function getElementText(el) {
  return (el.innerText || el.textContent || "").trim().slice(0, 100);
}

function handleClick(event) {
  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }
  pushAction({
    type: "click",
    selector: getUniqueSelector(target),
    element: {
      tag: target.tagName.toLowerCase(),
      id: target.id || null,
      className: target.className || null,
      text: getElementText(target),
    },
  });
}

function handleInput(event) {
  const target = event.target;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) {
    return;
  }
  pushAction({
    type: "input",
    selector: getUniqueSelector(target),
    value: target.value,
  });
}

function handleSubmit(event) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) {
    return;
  }
  pushAction({
    type: "submit",
    selector: getUniqueSelector(form),
  });
}

function recordNavigate(url) {
  pushAction({
    type: "navigate",
    selector: "",
    url,
  });
}

function patchHistory() {
  const originalPushState = history.pushState;
  const originalReplaceState = history.replaceState;

  history.pushState = function (...args) {
    const result = originalPushState.apply(this, args);
    recordNavigate(location.href);
    return result;
  };

  history.replaceState = function (...args) {
    const result = originalReplaceState.apply(this, args);
    recordNavigate(location.href);
    return result;
  };
}

window.addEventListener("click", handleClick, true);
window.addEventListener("input", handleInput, true);
window.addEventListener("change", handleInput, true);
window.addEventListener("submit", handleSubmit, true);
window.addEventListener("popstate", () => recordNavigate(location.href));
window.addEventListener("hashchange", () => recordNavigate(location.href));

patchHistory();

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) {
    return false;
  }

  if (message.type === "TASKLINK_START_RECORDING") {
    isRecording = true;
    actions = [];
    recordNavigate(location.href);
    persistState();
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === "TASKLINK_STOP_RECORDING") {
    isRecording = false;
    persistState();
    sendResponse({ ok: true, actions });
    return true;
  }

  if (message.type === "TASKLINK_GET_STATE") {
    sendResponse({ ok: true, isRecording, actionCount: actions.length });
    return true;
  }

  return false;
});

restoreState();
