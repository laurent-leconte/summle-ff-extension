import { solvePuzzle } from "../logic/solver.js";

// Sidebar controller for receiving puzzle data from the content script.
document.addEventListener("DOMContentLoaded", () => {
  const placeholder = document.querySelector(".sidebar__placeholder");
  const puzzleEl = document.getElementById("puzzle-string");
  const targetEl = document.getElementById("target-value");
  const solutionsEl = document.getElementById("solutions");
  const solutionsCountEl = document.getElementById("solutions-count");

  if (placeholder) {
    placeholder.textContent = "Sidebar is ready. Listening for puzzle data…";
  }

  const renderPuzzleString = (value) => {
    if (!puzzleEl) return;
    if (value === undefined || value === null || value === "") {
      puzzleEl.textContent = "No puzzle string found on this page.";
      return;
    }
    puzzleEl.textContent = String(value);
  };

  browser.runtime.onMessage.addListener((message) => {
    if (!message || message.type !== "PUZZ_DATA") {
      return;
    }
    const puzzString = message.puzzString;
    const target = message.target;
    renderPuzzleString(puzzString);
    if (targetEl) {
      targetEl.textContent = target ?? "Unknown";
    }

    const { shortest, totalSolutions } = solvePuzzle(puzzString, target);
    if (solutionsCountEl) {
      solutionsCountEl.textContent = Number.isFinite(totalSolutions)
        ? String(totalSolutions)
        : "0";
    }
    if (!solutionsEl) return;
    if (!shortest) {
      solutionsEl.textContent = target
        ? `No solution found for target ${target}.`
        : "No solution found (target unavailable).";
      return;
    }
    const lines = [
      `Steps: ${shortest.numSteps}`,
      `Formula: ${shortest.strFormula}`,
      `Sequence: ${shortest.explain(false).join(" | ")}`
    ];
    solutionsEl.textContent = lines.join("\n");
  });

  // If the sidebar opens after the page is loaded, request fresh data from the active tab.
  const requestLatestData = async () => {
    try {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) return;
      const response = await browser.tabs.sendMessage(tab.id, { type: "REQUEST_PUZZ_DATA" });
      if (response && response.type === "PUZZ_DATA") {
        const puzzString = response.puzzString;
        const target = response.target;
        renderPuzzleString(puzzString);
        if (targetEl) targetEl.textContent = target ?? "Unknown";
        const { shortest, totalSolutions } = solvePuzzle(puzzString, target);
        if (solutionsCountEl) {
          solutionsCountEl.textContent = Number.isFinite(totalSolutions)
            ? String(totalSolutions)
            : "0";
        }
        if (solutionsEl) {
          if (!shortest) {
            solutionsEl.textContent = target
              ? `No solution found for target ${target}.`
              : "No solution found (target unavailable).";
          } else {
            const lines = [
              `Steps: ${shortest.numSteps}`,
              `Formula: ${shortest.strFormula}`,
              `Sequence: ${shortest.explain(false).join(" | ")}`
            ];
            solutionsEl.textContent = lines.join("\n");
          }
        }
      }
    } catch (err) {
      console.error("[Summle Helper] Failed to request data from active tab", err);
    }
  };

  requestLatestData();
});
