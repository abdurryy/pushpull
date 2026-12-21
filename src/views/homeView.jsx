// View: choose a device, learn shared steering and explore the modes without starting a room.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AccountSignIn } from "./accountSignIn.jsx";
import { GameBoard } from "./gameBoard.jsx";
import { APPLE_ART, pickupColors } from "./pickupArt.js";
import { PushMark } from "./pushMark.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { modeName } from "./modeCopy.js";
import { titleBoard, previews, previewBoard } from "./homeScenes.js";
import { animateTitle } from "./homeBoard.js";
import "./homeView.css";

const PREVIEW_TICK_MS = 350;

// A native cursor stays under the pointer even if the board drops a frame.
function snakeCursor(style, colour) {
  const ink = style.getPropertyValue("--color-ink");
  const white = style.getPropertyValue("--color-surface");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
    <path d="M2 2L25 10Q27 11 25 12L16 16L12 25Q11 27 10 25Z"
      fill="${style.getPropertyValue(colour)}" stroke="${white}" stroke-width="2" stroke-linejoin="round"/>
    <g fill="${white}"><circle cx="9.5" cy="14" r="3"/><circle cx="14" cy="9.5" r="3"/></g>
    <g fill="${ink}"><circle cx="9" cy="13.5" r="1.6"/><circle cx="13.5" cy="9" r="1.6"/></g>
  </svg>`;
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '") 2 2';
}

// Keep the fruit behind the canvas so the snout can close over it without covering the eyes.
function TitleApples({ board }) {
  function drawShapeCB({ d, fill, stroke, width }) {
    return <path key={d} d={d} fill={fill ? "var(" + pickupColors[fill] + ")" : "none"}
      stroke={stroke && "var(" + pickupColors[stroke] + ")"} strokeWidth={width} />;
  }

  function drawAppleCB({ x, y }) {
    return (
      <g key={x + ":" + y} transform={"translate(" + x * 32 + " " + y * 32 + ")"}>
        <g className="home-apple">{APPLE_ART.map(drawShapeCB)}</g>
        {board.biting && <path className="home-bite" d="M5 5l-4-4M27 5l4-4M5 27l-4 4M27 27l4 4" strokeWidth="3" />}
      </g>
    );
  }

  return (
    <svg className="home-fruit" viewBox={"0 0 " + board.columns * 32 + " " + board.rows * 32}
      strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <pattern id="home-grid" width="32" height="32" patternUnits="userSpaceOnUse">
          <rect width="32" height="32" fill="none" stroke="var(--color-board-dot)" strokeWidth="0.8" opacity="0.32" />
          <circle cx="16" cy="16" r="1.44" fill="var(--color-board-dot)" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#home-grid)" />
      {board.fruit.map(drawAppleCB)}
    </svg>
  );
}

function TitleBoard({ paused }) {
  const stage = useRef(null);
  const orange = useRef(null);
  const blue = useRef(null);
  const previous = useRef(null);
  const memories = useRef([{ faces: {} }, { faces: {} }]);
  const [size, setSize] = useState(null);
  const step = useSceneStep(0, paused);

  useEffect(function watchSizeACB() {
    const observer = new ResizeObserver(function resizeACB([entry]) {
      const { width, height } = entry.contentRect;
      if (width && height) setSize({ width, height });
    });
    observer.observe(stage.current);
    return function stopACB() { observer.disconnect(); };
  }, []);

  const board = useMemo(function buildBoardCB() {
    return size && { ...titleBoard(size.width, size.height, step), width: size.width };
  }, [size, step]);

  useLayoutEffect(function moveACB() {
    if (!board) return;
    const last = previous.current;
    previous.current = board;
    const sameTrack = last?.columns === board.columns && last.rows === board.rows;
    return animateTitle([orange.current, blue.current], memories.current, board, sameTrack ? last : board, PREVIEW_TICK_MS, paused);
  }, [board, paused]);

  return (
    <div ref={stage} className="home-stage" aria-hidden="true">
      {board && (
        <div className="home-track">
          <TitleApples board={board} />
          <canvas ref={orange} />
          <canvas ref={blue} />
        </div>
      )}
    </div>
  );
}

function useSceneStep(still = 0, paused = false) {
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

function ModeBoard({ mode }) {
  const step = useSceneStep(mode.still);
  const board = previewBoard(mode, Math.min(step % 16, 12));
  return <GameBoard {...board} tickMs={PREVIEW_TICK_MS} label={mode.rule} />;
}

function ModePreview() {
  const [index, setIndex] = useState(0);
  const mode = previews[index];

  function previousACB() {
    setIndex(index === 0 ? previews.length - 1 : index - 1);
  }

  function nextACB() {
    setIndex(index === previews.length - 1 ? 0 : index + 1);
  }

  return (
    <>
      <div aria-live="polite" aria-atomic="true" className="home-caption">
        <span className="numbers">Mode {index + 1} of {previews.length}</span>
        <h2 id="home-guide-title">{modeName(mode.id)}</h2>
        <p>{mode.rule}</p>
      </div>
      <ModeBoard key={mode.id} mode={mode} />
      <div className="home-controls">
        <button className="button button-secondary" type="button" onClick={previousACB}>← Previous</button>
        <button className="button button-secondary" type="button" onClick={nextACB}>Next →</button>
      </div>
    </>
  );
}

export function HomeView(props) {
  const home = useRef(null);
  const dialog = useRef(null);
  const [guide, setGuide] = useState(null);

  useEffect(function setCursorsACB() {
    const element = home.current;
    const style = getComputedStyle(element);
    element.style.setProperty("--home-cursor", snakeCursor(style, "--color-ink"));
    element.style.setProperty("--home-push", snakeCursor(style, "--color-team-a"));
    element.style.setProperty("--home-pull", snakeCursor(style, "--color-team-b"));
  }, []);

  function howToPlayACB() {
    setGuide("setup");
    dialog.current.showModal();
  }

  function exploreACB() {
    setGuide("modes");
    if (!dialog.current.open) dialog.current.showModal();
  }

  function closeACB() {
    setGuide(null);
  }

  function renderAccountAction() {
    if (!props.authChecked) return <StatusMessage>Checking sign-in…</StatusMessage>;
    if (props.user) return <Link className="button button-secondary" to="/profile">View profile</Link>;
    return <AccountSignIn status={props.status} error={props.error} onSignIn={props.onSignIn} label="Sign in" secondary />;
  }

  return (
    <main className="home" ref={home}>
      <TitleBoard paused={guide !== null} />
      <header className="home-header">
        <PushMark variant="entry" />
        <button className="button button-secondary" type="button" onClick={howToPlayACB}>How to play</button>
        {renderAccountAction()}
      </header>

      <section className="home-start" aria-labelledby="home-title">
        <h1 id="home-title" translate="no">PUSH/PULL</h1>
        <p className="home-hook">Grab three friends and pair up.<br />Two phones steer each snake.</p>
        <nav className="home-choices" aria-label="Choose this device’s role">
          <Link className="button" to="/tv">Host on TV <span aria-hidden="true">→</span></Link>
          <Link className="button button-secondary" to="/play/login">Join on phone <span aria-hidden="true">→</span></Link>
        </nav>
      </section>

      <button className="button button-secondary home-explore" type="button" onClick={exploreACB}>
        Explore {previews.length} game modes <span aria-hidden="true">↗</span>
      </button>

      <dialog className="home-guide" ref={dialog} onClose={closeACB} aria-labelledby="home-guide-title">
        <form method="dialog"><button className="button button-secondary" type="submit">Close ×</button></form>
        {guide === "setup" && (
          <section className="home-steps">
            <h2 id="home-guide-title">How to play</h2>
            <ol>
              <li><strong>Host on one screen.</strong> Open Push/Pull on a TV or laptop, sign in and create a room.</li>
              <li><strong>Join on four phones.</strong> Scan the QR code or enter the room code. Sign in and pair up.</li>
              <li><strong>Steer together.</strong> You share a snake with your teammate. Pull opposite ways and you stop.</li>
            </ol>
            <button type="button" className="button" onClick={exploreACB}>Explore the modes →</button>
          </section>
        )}
        {guide === "modes" && <ModePreview />}
      </dialog>
    </main>
  );
}
