// View: choose a device, learn shared steering and explore the modes without starting a room.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AccountSignIn } from "./accountSignIn.jsx";
import { GameBoard } from "./gameBoard.jsx";
import { PushMark } from "./pushMark.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { modeName } from "./modeCopy.js";
import { titleBoard, previews, previewBoard } from "./homeScenes.js";
import "./homeView.css";

function TitleBoard() {
  const stage = useRef(null);
  const [board, setBoard] = useState(null);

  useEffect(function watchSizeACB() {
    const observer = new ResizeObserver(function resizeACB([entry]) {
      const { width, height } = entry.contentRect;
      if (width && height) setBoard(titleBoard(width, height));
    });
    observer.observe(stage.current);
    return function stopACB() { observer.disconnect(); };
  }, []);

  return (
    <div ref={stage} className="home-stage" aria-hidden="true">
      {board && <GameBoard key={board.columns + ":" + board.rows} {...board} />}
    </div>
  );
}

const PREVIEW_TICK_MS = 350;

function ModePreview() {
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(0);
  const mode = previews[index];

  // Advance only the poses. GameBoard handles the in-between frames at display speed.
  useEffect(function playACB() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer;
    function updateMotionACB() {
      clearInterval(timer);
      if (reduced.matches) {
        setStep(mode.still ?? 0);
        return;
      }
      timer = setInterval(function nextPoseACB() {
        setStep(function advanceACB(current) { return (current + 1) % 16; });
      }, PREVIEW_TICK_MS);
    }
    updateMotionACB();
    reduced.addEventListener("change", updateMotionACB);
    return function stopACB() {
      clearInterval(timer);
      reduced.removeEventListener("change", updateMotionACB);
    };
  }, [mode]);

  function previousACB() {
    setIndex(index === 0 ? previews.length - 1 : index - 1);
    setStep(0);
  }

  function nextACB() {
    setIndex(index === previews.length - 1 ? 0 : index + 1);
    setStep(0);
  }

  return (
    <>
      <div aria-live="polite" aria-atomic="true" className="home-caption">
        <span className="numbers">Mode {index + 1} of {previews.length}</span>
        <h2 id="home-guide-title">{modeName(mode.id)}</h2>
        <p>{mode.rule}</p>
      </div>
      <GameBoard key={mode.id} {...previewBoard(mode, Math.min(step, 12))} tickMs={PREVIEW_TICK_MS} label={mode.rule} />
      <div className="home-controls">
        <button className="button button-secondary" type="button" onClick={previousACB}>← Previous</button>
        <button className="button button-secondary" type="button" onClick={nextACB}>Next →</button>
      </div>
    </>
  );
}

export function HomeView(props) {
  const dialog = useRef(null);
  const [guide, setGuide] = useState(null);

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
    <main className="home">
      <TitleBoard />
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
