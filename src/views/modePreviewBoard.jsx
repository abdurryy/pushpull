// View component: a mode played as a short scripted scene on the live game board. The home page and the TV
// mode picker both show it, so the snakes glide at the screen's frame rate instead of stepping like a GIF (#614).
import { useEffect, useState } from "react";
import { GameBoard } from "./gameBoard.jsx";
import { OVERVIEW_STEPS, previewBoard } from "./homeScenes.js";

export const PREVIEW_TICK_MS = 350;

// Counts the scene's poses. Under reduced motion it stays on the mode's still pose.
export function useSceneStep(still = 0, paused = false) {
  const [step, setStep] = useState(0);

  // Advance only the poses. GameBoard handles the in-between frames at display speed.
  useEffect(function playACB() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer;
    function updateMotionACB() {
      clearInterval(timer);
      if (reduced.matches) {
        setStep(still);
        return;
      }
      if (paused) return;
      timer = setInterval(function nextPoseACB() {
        setStep(function advanceACB(current) { return current + 1; });
      }, PREVIEW_TICK_MS);
    }
    updateMotionACB();
    reduced.addEventListener("change", updateMotionACB);
    return function stopACB() {
      clearInterval(timer);
      reduced.removeEventListener("change", updateMotionACB);
    };
  }, [still, paused]);
  return step;
}

// mode is one entry of `previews` in homeScenes.js. label is what a screen reader hears for the board: by default
// the rule, but a screen that already shows the rule as text passes a description of the scene instead (#617).
export function ModePreviewBoard({ mode, label }) {
  const step = useSceneStep(mode.still);
  const board = previewBoard(mode, Math.min(step % OVERVIEW_STEPS, 12));
  return <GameBoard {...board} tickMs={PREVIEW_TICK_MS} label={label || mode.rule} />;
}
