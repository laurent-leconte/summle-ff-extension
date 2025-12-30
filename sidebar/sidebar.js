import { solvePuzzle } from "../logic/solver.js";

// Sidebar controller for receiving puzzle data from the content script.
document.addEventListener("DOMContentLoaded", () => {
  const statusResults = document.getElementById("status-results");
  const fetchRow = document.getElementById("status-fetch-text")?.parentElement;
  const solveRow = document.getElementById("solve-row");
  const fetchBullet = document.getElementById("status-fetch-bullet");
  const solveBullet = document.getElementById("status-solve-bullet");
  const fetchText = document.getElementById("status-fetch-text");
  const solveText = document.getElementById("status-solve-text");
  const solutionSection = document.getElementById("solution-section");
  const solutionStepsEl = document.getElementById("solution-steps");
  const revealBtn = document.getElementById("reveal-btn");
  const pendingIntervals = new Map();
  let currentSteps = [];
  let revealedCount = 0;

  const setResults = (text) => {
    if (statusResults) statusResults.textContent = text;
  };

  const hideSolution = () => {
    if (solutionSection) solutionSection.classList.add("sidebar__section--hidden");
    if (solutionStepsEl) solutionStepsEl.textContent = "";
  };

  const renderSolutionSteps = (steps) => {
    if (!solutionSection || !solutionStepsEl) return;
    currentSteps = Array.isArray(steps) ? steps.slice() : [];
    revealedCount = 0;
    solutionStepsEl.innerHTML = "";

    if (currentSteps.length === 0) {
      const line = document.createElement("div");
      line.className = "solution-step-line";
      line.textContent = "No steps available.";
      solutionStepsEl.appendChild(line);
      if (revealBtn) revealBtn.disabled = true;
    } else {
      currentSteps.forEach(() => {
        const line = document.createElement("div");
        line.className = "solution-step-line empty";
        line.textContent = "…";
        solutionStepsEl.appendChild(line);
      });
      if (revealBtn) {
        revealBtn.disabled = false;
        revealBtn.textContent = "Hint";
      }
    }

    solutionSection.classList.remove("sidebar__section--hidden");
  };

  const revealNextStep = () => {
    if (!solutionStepsEl || !currentSteps.length || revealedCount >= currentSteps.length) {
      if (revealBtn) revealBtn.disabled = true;
      return;
    }
    const lineEls = Array.from(solutionStepsEl.querySelectorAll(".solution-step-line"));
    if (revealedCount < lineEls.length) {
      const lineEl = lineEls[revealedCount];
      lineEl.classList.remove("empty");
      lineEl.textContent = currentSteps[revealedCount];
    }
    revealedCount += 1;
    if (revealBtn && revealedCount >= currentSteps.length) {
      revealBtn.disabled = true;
      revealBtn.textContent = "All hints shown";
    }
  };

  const startPendingAnimation = (textEl) => {
    if (!textEl) return;
    const label = textEl.dataset.label || textEl.textContent || "";
    if (pendingIntervals.has(textEl)) {
      clearInterval(pendingIntervals.get(textEl));
    }
    let dots = 0;
    textEl.textContent = label;
    const id = setInterval(() => {
      dots = (dots + 1) % 4;
      textEl.textContent = label + ".".repeat(dots);
    }, 450);
    pendingIntervals.set(textEl, id);
  };

  const stopPendingAnimation = (textEl) => {
    if (!textEl) return;
    const label = textEl.dataset.label || textEl.textContent || "";
    if (pendingIntervals.has(textEl)) {
      clearInterval(pendingIntervals.get(textEl));
      pendingIntervals.delete(textEl);
    }
    textEl.textContent = label;
  };

  const markDone = (rowEl, bulletEl, textEl) => {
    if (rowEl) rowEl.classList.add("status-row--done");
    if (bulletEl) bulletEl.textContent = "✓";
    if (textEl) stopPendingAnimation(textEl);
  };

  const markError = (rowEl, bulletEl, textEl, message) => {
    if (rowEl) {
      rowEl.classList.remove("status-row--done");
      rowEl.classList.add("status-row--error");
    }
    if (bulletEl) bulletEl.textContent = "!";
    if (textEl) {
      stopPendingAnimation(textEl);
      textEl.textContent = message || textEl.dataset.label || "Error";
    }
  };

  const markPending = (rowEl, bulletEl, textEl) => {
    if (rowEl) {
      rowEl.classList.remove("status-row--done", "status-row--error");
    }
    if (bulletEl) bulletEl.textContent = "•";
    if (textEl) startPendingAnimation(textEl);
  };

  const handlePuzzleData = (puzzString, target) => {
    if (!puzzString) {
      markError(fetchRow, fetchBullet, fetchText, "No puzzle data");
      markPending(solveRow, solveBullet, solveText);
      setResults("No puzzle data available.");
      hideSolution();
      return;
    }

    markDone(fetchRow, fetchBullet, fetchText);
    markPending(solveRow, solveBullet, solveText);
    if (solveRow) solveRow.classList.remove("status-row--hidden");

    const { shortest, totalSolutions, explanation } = solvePuzzle(puzzString, target);
    if (!shortest || !Number.isFinite(totalSolutions) || totalSolutions === 0) {
      markError(solveRow, solveBullet, solveText, "No solution found");
      setResults(
        Number.isFinite(target)
          ? `No solutions found for target ${target}.`
          : "No solutions found (target unknown)."
      );
      hideSolution();
      return;
    }

    markDone(solveRow, solveBullet, solveText);
    setResults(`Solutions: ${totalSolutions} • Min steps: ${shortest.numSteps}`);
    // Render solution details
    const explanationSteps = Array.isArray(explanation) ? explanation : [];
    renderSolutionSteps(explanationSteps);
  };

  browser.runtime.onMessage.addListener((message) => {
    if (!message || message.type !== "PUZZ_DATA") {
      return;
    }
    handlePuzzleData(message.puzzString, message.target);
  });

  // If the sidebar opens after the page is loaded, request fresh data from the active tab.
  const requestLatestData = async () => {
    markPending(fetchRow, fetchBullet, fetchText);
    if (solveRow) solveRow.classList.add("status-row--hidden");
    markPending(solveRow, solveBullet, solveText);
    setResults("Waiting for puzzle data…");
    try {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        markError(fetchRow, fetchBullet, fetchText, "No active tab");
        setResults("Open summle.net to fetch a puzzle.");
        return;
      }
      const response = await browser.tabs.sendMessage(tab.id, { type: "REQUEST_PUZZ_DATA" });
      if (response && response.type === "PUZZ_DATA") {
        markDone(fetchRow, fetchBullet, fetchText);
        if (solveRow) solveRow.classList.remove("status-row--hidden");
        handlePuzzleData(response.puzzString, response.target);
      } else {
        markError(fetchRow, fetchBullet, fetchText, "No puzzle data");
        setResults("Could not retrieve puzzle data from this tab.");
      }
    } catch (err) {
      console.error("[Summle Helper] Failed to request data from active tab", err);
      markError(fetchRow, fetchBullet, fetchText, "Request failed");
      setResults("Request to the page failed. Make sure summle.net is open.");
    }
  };

  // Initialize fetch row as pending with animation; solve row hidden until fetch completes.
  markPending(fetchRow, fetchBullet, fetchText);
  if (solveRow) solveRow.classList.add("status-row--hidden");
  requestLatestData();

  if (revealBtn) {
    revealBtn.addEventListener("click", revealNextStep);
  }
});
