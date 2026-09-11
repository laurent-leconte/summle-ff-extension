import { solvePuzzle } from "../logic/solver.js";
import { evaluateExpression } from "../logic/calculator.js";

// Sidebar controller for receiving puzzle data from the content script.
document.addEventListener("DOMContentLoaded", () => {
  const statusLineText = document.getElementById("status-line-text");
  const solutionSection = document.getElementById("solution-section");
  const solutionStepsEl = solutionSection; // lines are direct children of the section
  const revealBtn = document.getElementById("reveal-btn");
  const refetchBtn = document.getElementById("refetch-btn");
  const consoleOutput = document.getElementById("console-output");
  const consoleInput = document.getElementById("console-input");
  const clearConsoleBtn = document.getElementById("clear-console");
  const stateDisplay = document.getElementById("state-display");
  const pendingIntervals = new Map();
  let currentSteps = [];
  let revealedCount = 0;
  let lastTarget = null;
  let initialTarget = null;

  const setStatusText = (text) => {
    if (!statusLineText) return;
    stopPendingAnimation(statusLineText);
    statusLineText.textContent = text;
  };

  const hideSolution = () => {
    if (solutionSection)
      solutionSection.classList.add("sidebar__section--hidden");
    if (solutionStepsEl) {
      const nodes = Array.from(solutionStepsEl.children).filter(
        (node) => !node.classList.contains("solution-header")
      );
      nodes.forEach((n) => n.remove());
    }
    currentSteps = [];
    revealedCount = 0;
  };

  const renderSolutionSteps = (steps) => {
    if (!solutionSection || !solutionStepsEl) return;
    currentSteps = Array.isArray(steps) ? steps.slice() : [];
    revealedCount = 0;

    // Remove previous lines but keep the header
    const nodes = Array.from(solutionStepsEl.children).filter(
      (node) => !node.classList.contains("solution-header")
    );
    nodes.forEach((n) => n.remove());

    if (currentSteps.length === 0) {
      const line = document.createElement("div");
      line.className = "solution-line";
      line.textContent = "No steps available.";
      solutionStepsEl.appendChild(line);
      if (revealBtn) revealBtn.disabled = true;
    } else {
      currentSteps.forEach(() => {
        const line = document.createElement("div");
        line.className = "solution-line empty";
        line.textContent = "?";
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
    if (
      !solutionStepsEl ||
      !currentSteps.length ||
      revealedCount >= currentSteps.length
    ) {
      if (revealBtn) revealBtn.disabled = true;
      return;
    }
    const lineEls = Array.from(
      solutionStepsEl.querySelectorAll(".solution-line")
    );
    if (revealedCount < lineEls.length) {
      const lineEl = lineEls[revealedCount];
      lineEl.classList.remove("empty");
      lineEl.classList.add("revealed");
      lineEl.textContent = currentSteps[revealedCount];
    }
    revealedCount += 1;
    if (revealBtn && revealedCount >= currentSteps.length) {
      revealBtn.disabled = true;
      revealBtn.textContent = "Solved!";
    }
  };

  const startPendingAnimation = (textEl, label) => {
    if (!textEl) return;
    const pendingLabel = label || textEl.dataset.label || textEl.textContent || "";
    textEl.dataset.label = pendingLabel;
    if (pendingIntervals.has(textEl)) {
      clearInterval(pendingIntervals.get(textEl));
    }
    let dots = 0;
    textEl.textContent = pendingLabel;
    const id = setInterval(() => {
      dots = (dots + 1) % 4;
      textEl.textContent = pendingLabel + ".".repeat(dots);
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

  const showFetchingStatus = () => {
    startPendingAnimation(statusLineText, "Fetching data");
  };

  const showSolvingStatus = () => {
    startPendingAnimation(statusLineText, "Solving puzzle");
  };

  const showErrorStatus = (message) => {
    setStatusText(message || "No puzzle data available.");
  };

  const showResultsStatus = (totalSolutions, steps) => {
    if (!Number.isFinite(totalSolutions) || !Number.isFinite(steps)) {
      setStatusText("No solutions found.");
      return;
    }
    setStatusText(`${totalSolutions} solutions; min steps: ${steps}`);
  };

  const handlePuzzleData = (puzzString, target) => {
    if (Number.isFinite(target)) {
      lastTarget = target;
      initialTarget = target;
      if (stateDisplay) stateDisplay.textContent = `state: ${lastTarget}`;
    }
    if (!puzzString) {
      showErrorStatus("No puzzle data available.");
      hideSolution();
      return;
    }

    showSolvingStatus();

    const { shortest, totalSolutions, explanation } = solvePuzzle(
      puzzString,
      target
    );
    if (!shortest || !Number.isFinite(totalSolutions) || totalSolutions === 0) {
      showErrorStatus(
        Number.isFinite(target)
          ? `No solutions found for target ${target}.`
          : "No solutions found (target unknown)."
      );
      hideSolution();
      return;
    }

    showResultsStatus(totalSolutions, shortest.numSteps);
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
    showFetchingStatus();
    try {
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (!tab?.id) {
        showErrorStatus("Open summle.net to fetch a puzzle.");
        return;
      }
      const response = await browser.tabs.sendMessage(tab.id, {
        type: "REQUEST_PUZZ_DATA",
      });
      if (response && response.type === "PUZZ_DATA") {
        handlePuzzleData(response.puzzString, response.target);
      } else {
        showErrorStatus("Could not retrieve puzzle data from this tab.");
      }
    } catch (err) {
      console.error(
        "[Summle Helper] Failed to request data from active tab",
        err
      );
      showErrorStatus(
        "Request to the page failed. Make sure summle.net is open."
      );
    }
  };

  // Initialize status line as pending and request the latest puzzle data.
  showFetchingStatus();
  requestLatestData();

  const appendConsoleLine = (text) => {
    if (!consoleOutput) return;
    const current = consoleOutput.value ? `${consoleOutput.value}\n` : "";
    consoleOutput.value = `${current}${text}`;
    consoleOutput.scrollTop = consoleOutput.scrollHeight;
  };

  const handleConsoleSubmit = () => {
    if (!consoleInput || !consoleOutput) return;
    const value = consoleInput.value.trim();
    if (!value) return;
    const { output, state: newState } = evaluateExpression(value, lastTarget);
    if (Number.isFinite(newState)) {
      lastTarget = newState;
      if (stateDisplay) stateDisplay.textContent = `state: ${lastTarget}`;
    }
    appendConsoleLine(String(output));
    consoleInput.value = "";
  };

  if (consoleInput) {
    consoleInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleConsoleSubmit();
      }
    });
  }
  if (consoleOutput && consoleInput) {
    consoleOutput.addEventListener("click", () => consoleInput.focus());
  }
  if (revealBtn) {
    revealBtn.addEventListener("click", revealNextStep);
  }
  if (refetchBtn) {
    refetchBtn.addEventListener("click", requestLatestData);
  }
  if (clearConsoleBtn) {
    clearConsoleBtn.addEventListener("click", () => {
      if (consoleOutput) consoleOutput.value = "";
      lastTarget = initialTarget;
      if (stateDisplay) {
        stateDisplay.textContent = Number.isFinite(lastTarget)
          ? `mem: ${lastTarget}`
          : "mem: —";
      }
      if (consoleInput) consoleInput.focus();
    });
  }
});
