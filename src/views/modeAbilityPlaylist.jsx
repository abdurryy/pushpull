// View component (TV): the Browse modes board with a playlist of three short clips (#657, design D). The mode's usual
// preview plays first, then how to use each of its two abilities. Picking a clip replays it, Pause stops it.
// Which clip plays and how far it has come is UI-only state, which the course allows in a View. Nothing here touches
// the room: the clips are drawn from homeScenes.js and never send an input.
import { useEffect, useState } from "react";
import { GameBoard } from "./gameBoard.jsx";
import { HomeModeArt } from "./homeModeArt.jsx";
import { ACTION_STEP, CLIP_STEPS, abilityBoard, abilityThumbnail, clipResult, previewBoard } from "./homeScenes.js";
import { PREVIEW_TICK_MS } from "./modePreviewBoard.jsx";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
// The usual preview: twelve moves, then a short hold, as on Home (ModePreviewBoard).
const OVERVIEW_STEPS = 16;
// Team A's two players, so the board shows both of them aiming the same way.
const TEAMMATES = { a: [{ name: "Ada" }, { name: "Max" }] };
// What to do, for each ability (#657). An ability without a line here uses its own short call.
const HOW_TO = {
  dash: "Both steer right. Tap Dash to move an extra tile.",
  hook: "Aim together at the apple four tiles ahead. Tap Hook to pull it in.",
  reach: "Drive straight past the flag. Tap Reach to collect it.",
};

// True while the player asks for reduced motion, and follows the setting if it changes.
function useReducedMotion() {
  const [reduced, setReduced] = useState(function readMotionACB() { return window.matchMedia(REDUCED_MOTION).matches; });
  useEffect(function followMotionACB() {
    const media = window.matchMedia(REDUCED_MOTION);
    function updateACB() { setReduced(media.matches); }
    media.addEventListener("change", updateACB);
    return function stopACB() { media.removeEventListener("change", updateACB); };
  }, []);
  return reduced;
}

// With reduced motion the board shows one still picture of the ability, which stays (boardPainter.js, "hold").
function holdEffectsCB(effect) {
  return { ...effect, hold: true };
}

// mode is a catalogue entry with its abilities, scene is its entry in `previews`, label describes the usual preview.
export function ModeAbilityPlaylist({ mode, scene, label }) {
  const reduced = useReducedMotion();
  const [position, setPosition] = useState({ clip: 0, step: 0, plays: 0 });
  const [paused, setPaused] = useState(false);
  const [shownMode, setShownMode] = useState(mode.id);

  // Another mode starts again on Overview, playing, with no clip or pause carried over. Resetting here (React's
  // pattern for state that follows a prop) keeps the buttons in place, so keyboard focus stays where it was.
  if (shownMode !== mode.id) {
    setShownMode(mode.id);
    setPosition(function restartCB(current) { return { clip: 0, step: 0, plays: current.plays + 1 }; });
    setPaused(false);
  }
  const clips = [{ id: "overview", label: "Overview", call: "How a round works" }, ...mode.abilities];
  const clipCount = clips.length;
  const clip = clips[position.clip];
  const isOverview = position.clip === 0;
  const steps = isOverview ? OVERVIEW_STEPS : CLIP_STEPS;

  // One tick every PREVIEW_TICK_MS. At the end of a clip the next one starts, and after the last comes Overview again.
  // With reduced motion or while paused nothing moves on by itself.
  useEffect(function playACB() {
    if (reduced || paused) return undefined;
    function nextTickACB() {
      setPosition(function advanceACB(current) {
        const length = current.clip === 0 ? OVERVIEW_STEPS : CLIP_STEPS;
        if (current.step + 1 < length) return { ...current, step: current.step + 1 };
        return { clip: (current.clip + 1) % clipCount, step: 0, plays: current.plays + 1 };
      });
    }
    const timer = setInterval(nextTickACB, PREVIEW_TICK_MS);
    return function stopACB() { clearInterval(timer); };
  }, [reduced, paused, clipCount]);

  function togglePauseACB() {
    setPaused(!paused);
  }

  function boardNow() {
    if (isOverview) return previewBoard(scene, reduced ? scene.still ?? 0 : Math.min(position.step, 12));
    const board = abilityBoard(mode.id, clip.id, reduced ? ACTION_STEP : position.step);
    return reduced ? { ...board, effects: board.effects.map(holdEffectsCB) } : board;
  }

  function instruction() {
    if (!isOverview) return HOW_TO[clip.id] ?? clip.call + ".";
    const first = clips[1].label;
    return reduced ? "A normal round. Pick " + first + " to see how it works." : "A normal round. " + first + " is next.";
  }

  function renderClipCB(item, index) {
    const active = index === position.clip;
    // The ability's button "taps" on the tick before it lands, so viewers see when to press.
    const pressing = active && !reduced && !isOverview && position.step === ACTION_STEP - 1;
    function pickACB() {
      // Picking a clip always starts it from its setup, even the one already playing.
      setPosition(function startCB(current) { return { clip: index, step: 0, plays: current.plays + 1 }; });
      setPaused(false);
    }
    return (
      <li key={item.id}>
        <button className="mode-picker-clip" type="button" aria-pressed={active} data-press={pressing} onClick={pickACB}>
          <span className="mode-picker-clip-picture" aria-hidden="true">
            {index === 0 ? <HomeModeArt mode={mode.id} /> : <GameBoard {...abilityThumbnail(item.id)} tickMs={PREVIEW_TICK_MS} />}
          </span>
          <span className="mode-picker-clip-text">
            <strong>
              {index > 0 && <span className="icon mode-picker-clip-icon" translate="no" aria-hidden="true">{item.icon}</span>}
              {item.label}
            </strong>
            <span>{item.call}</span>
          </span>
          {active && !reduced && (
            <span className="mode-picker-clip-bar" aria-hidden="true">
              <span style={{ transform: "scaleX(" + (position.step + 1) / steps + ")" }} />
            </span>
          )}
        </button>
      </li>
    );
  }

  // A new key for every clip that starts, so the board begins fresh instead of sliding from the last clip.
  return (
    <>
      <div className="mode-picker-board mode-picker-stage">
        <GameBoard key={clip.id + ":" + position.plays} {...boardNow()} tickMs={PREVIEW_TICK_MS}
          inputPlayers={isOverview ? undefined : TEAMMATES} label={isOverview ? label : clipResult(mode.id, clip.id)} />
      </div>
      <div className="mode-picker-howto">
        <p>{instruction()}</p>
        {!reduced && (
          <button className="button button-secondary" type="button" onClick={togglePauseACB}>
            <span className="icon" translate="no" aria-hidden="true">{paused ? "play_arrow" : "pause"}</span>
            {paused ? "Play" : "Pause"}
          </button>
        )}
      </div>
      <ul className="mode-picker-clips" aria-label={"How to play " + mode.label}>{clips.map(renderClipCB)}</ul>
    </>
  );
}
