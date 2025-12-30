// Static content script for summle.net pages.
// Extracts the current window.puzzString and forwards it to the sidebar.

const collectPuzzleData = () => {
  try {
    // In Firefox content scripts run in a separate realm; use wrappedJSObject to access page globals.
    const puzzleString =
      (window.wrappedJSObject && window.wrappedJSObject.puzzString) || window.puzzString;
    const target = (window.wrappedJSObject && window.wrappedJSObject.target) || window.target;
    return {
      type: "PUZZ_DATA",
      puzzString: puzzleString ?? null,
      target: typeof target === "number" ? target : null
    };
  } catch (err) {
    console.error("[Summle Helper] Failed to collect puzzle data:", err);
    return { type: "PUZZ_DATA", puzzString: null, target: null };
  }
};

const sendPuzzleData = () => {
  const payload = collectPuzzleData();
  try {
    browser.runtime.sendMessage(payload);
    console.debug("[Summle Helper] Sent puzzle data to sidebar:", {
      puzzString: payload.puzzString,
      target: payload.target
    });
  } catch (err) {
    console.error("[Summle Helper] Failed to send puzzle data:", err);
  }
};

browser.runtime.onMessage.addListener((message) => {
  if (!message || message.type !== "REQUEST_PUZZ_DATA") return;
  try {
    const payload = collectPuzzleData();
    return Promise.resolve(payload);
  } catch (err) {
    console.error("[Summle Helper] Failed to handle puzzle data request:", err);
    return Promise.resolve({ type: "PUZZ_DATA", puzzString: null, target: null });
  }
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", sendPuzzleData, { once: true });
} else {
  sendPuzzleData();
}

// Optional: if the page changes puzzle data dynamically, listen for updates.
// Keeping it lightweight for now; extend with MutationObserver if needed.
