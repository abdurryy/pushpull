// View: choose a device and browse gameplay without changing the room's mode.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./homeView.css";
import { AccountSignIn } from "./accountSignIn.jsx";
import { ImageSkeleton } from "./imageSkeleton.jsx";
import { modeArt } from "./modeArt.js";
import { modeName } from "./modeCopy.js";
import { PushMark } from "./pushMark.jsx";
import { StatusMessage } from "./statusMessage.jsx";

const previews = Object.keys(modeArt);

// Both teams look at the same apple. Rotate the second snake, keeping its letter upright.
function Snake({ team }) {
  const flipped = team === "B";
  return (
    <g className={flipped ? "home-blue" : "home-orange"} transform={flipped ? "rotate(180 240 60)" : undefined}>
      <path d="M22 48V41Q22 22 42 22H60Q80 22 80 43V76Q80 97 101 97H120Q139 97 139 77V70Q139 51 158 51H181"
        fill="none" stroke="currentColor" strokeWidth="40" strokeLinecap="round" />
      <path d="M35 17l5 5-5 5m10-10 5 5-5 5M75 53l5 5 5-5m-10 10 5 5 5-5m49 17 5-5 5 5"
        stroke="var(--color-surface)" strokeOpacity=".4" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <text x="109" y="105" textAnchor="middle" transform={flipped ? "rotate(180 109 97)" : undefined}>{team}</text>
      <rect x="149" y="26" width="57" height="50" rx="25" fill="currentColor" />
      <circle cx="181" cy="38" r="13" fill="var(--color-surface)" />
      <circle cx="181" cy="64" r="13" fill="var(--color-surface)" />
      <circle cx="186" cy="42" r="7" fill="var(--color-ink)" />
      <circle cx="187" cy="63" r="7" fill="var(--color-ink)" />
    </g>
  );
}

function SnakeRace() {
  return (
    <svg className="home-race" viewBox="0 0 480 120" aria-hidden="true">
      <Snake team="A" />
      <Snake team="B" />
      <g stroke="var(--color-ink)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M240 52q1-12-9-18" fill="none" />
        <path d="M240 48q0-16 17-16-1 16-17 16" fill="var(--color-success)" />
        <path d="M240 53c-29-17-30 38 0 29 30 9 29-46 0-29Z" fill="var(--color-apple)" />
        <path d="M227 63q0-4 4-5" stroke="var(--color-surface)" />
        <path d="M210 27l-6-9m14 4-2-12m54 83 6 9m-14-4 2 12" />
      </g>
    </svg>
  );
}

function ModePreview() {
  const [index, setIndex] = useState(0);
  const [still, setStill] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const id = previews[index];
  const name = modeName(id);
  const art = modeArt[id];

  function previousACB() {
    setIndex(index === 0 ? previews.length - 1 : index - 1);
  }

  function nextACB() {
    setIndex(index === previews.length - 1 ? 0 : index + 1);
  }

  function toggleMotionACB() {
    setStill(!still);
  }

  function retryACB() {
    setAttempt(attempt + 1);
  }

  const unavailable = (
    <StatusMessage kind="error" onRetry={retryACB}>Preview unavailable.</StatusMessage>
  );
  const stillImage = (
    <ImageSkeleton className="home-screen" src={art.src} alt={art.alt} fallback={unavailable} />
  );

  return (
    <section className="home-tv" aria-label="Game previews">
      <ImageSkeleton
        key={attempt}
        className="home-screen"
        src={still ? art.src : art.clip}
        stillSrc={art.src}
        alt={name + " game board with Team A and Team B."}
        fallback={still ? unavailable : stillImage}
      />
      <div className="home-panel">
        <div aria-live="polite" aria-atomic="true">
          <span className="numbers">Mode {index + 1} of {previews.length}</span>
          <h2>{name}</h2>
        </div>
        <div className="home-controls">
          <button type="button" className="button button-secondary home-motion" onClick={toggleMotionACB}
            aria-label={still ? "Play previews" : "Show still images"}>
            <span className="icon" translate="no" aria-hidden="true">{still ? "play_arrow" : "pause"}</span>
            <span className="home-control-label">{still ? "Play" : "Still"}</span>
          </button>
          <button type="button" className="button button-secondary" onClick={previousACB} aria-label="Previous mode">
            <span className="icon" translate="no" aria-hidden="true">arrow_back</span>
            <span className="home-control-label">Prev</span>
          </button>
          <button type="button" className="button button-secondary" onClick={nextACB} aria-label="Next mode">
            <span className="icon" translate="no" aria-hidden="true">arrow_forward</span>
            <span className="home-control-label">Next</span>
          </button>
        </div>
      </div>
    </section>
  );
}

export function HomeView(props) {
  const [iconsReady, setIconsReady] = useState(false);

  // Keep short labels if the icon font is blocked instead of printing names like "arrow_forward".
  useEffect(function loadIconsACB() {
    const styles = getComputedStyle(document.documentElement);
    const font = styles.getPropertyValue("--text-body") + " " + styles.getPropertyValue("--font-icons");
    document.fonts.load(font).then(function loadedACB(faces) {
      setIconsReady(faces.length > 0);
    }).catch(function failedACB() {
      setIconsReady(false);
    });
  }, []);

  function renderAccountAction() {
    if (!props.authChecked) {
      return <StatusMessage>Checking sign-in…</StatusMessage>;
    }
    if (props.user) {
      return (
        <Link className="button button-secondary" to="/profile">
          <span className="icon" translate="no" aria-hidden="true">account_circle</span>
          View profile
        </Link>
      );
    }
    return <AccountSignIn status={props.status} error={props.error} onSignIn={props.onSignIn} label="Sign in" secondary />;
  }

  return (
    <main className={iconsReady ? "home" : "home home-text-only"}>
      <header className="home-header">
        <div className="home-logo" translate="no">
          <PushMark variant="entry" />
          PUSH/PULL
        </div>
        <div className="home-account">{renderAccountAction()}</div>
      </header>

      <div className="home-hero">
        <section className="home-intro" aria-labelledby="home-title">
          <SnakeRace />
          <h1 id="home-title">Four friends.<br />Two snakes.</h1>
          <p>Two phones steer each snake. Can you agree before you hit the wall?</p>
          <nav className="home-choices" aria-label="Choose this device’s role">
            <Link className="button" to="/tv">
              <span className="icon" translate="no" aria-hidden="true">tv</span>
              Host on TV
            </Link>
            <Link className="button button-secondary" to="/play/login">
              <span className="icon" translate="no" aria-hidden="true">smartphone</span>
              Join on phone
            </Link>
          </nav>
        </section>
        <ModePreview />
      </div>
    </main>
  );
}
