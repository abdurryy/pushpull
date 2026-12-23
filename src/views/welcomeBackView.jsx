// View: greets a player who has been here before but doesn't have a snake yet (#679).
import { SnakePortrait } from "./snakePortrait.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import "./boardBackdrop.css";
import "./welcomeBackView.css";

function color(id, name, pattern) { return { id, color: name, pattern }; }
// The snakes on each side of the player's own, from the left.
const CROWD = [
  { hat: color("crown", "yellow"), eyes: color("shades", "ink"), mouth: color("smile", "ink"), extra: color("chain", "yellow") },
  { hat: color("cowboy", "brown"), eyes: color("patch", "ink"), mouth: color("moustache", "ink"), skin: color("stripes", "white") },
  { hat: color("duck", "yellow"), eyes: color("cross", "ink"), mouth: color("oh", "ink"), skin: color("zigzag", "green") },
  { hat: color("mushroom", "red", "dots"), eyes: color("hearts", "red"), mouth: color("gum", "pink"), extra: color("headphones", "purple") },
];

// The player's own snake: still without a face, and with a question mark for a hat.
function UnknownSnake() {
  return (
    <svg className="snake-portrait welcome-unknown" viewBox="-10 -10 120 146" aria-hidden="true">
      <path d="M16 600V74A34 34 0 0 1 84 74V600Z" />
      <path className="welcome-hat" d="M25 40C23 19 32 5 50 5S77 19 75 40Q50 49 25 40Z" />
      <text x="50" y="33" textAnchor="middle" fontSize="23">?</text>
      <g className="welcome-face"><circle cx="34" cy="68" r="12.5" /><circle cx="66" cy="68" r="12.5" /><path d="M38 97H62" /></g>
      <circle cx="34" cy="62" r="6.8" /><circle cx="66" cy="62" r="6.8" />
    </svg>
  );
}

export function WelcomeBackView(props) {
  const pending = props.status === "loading";

  function renderSnakeCB(snake, index) {
    return <div className="welcome-snake" key={index}><SnakePortrait snake={snake} /></div>;
  }

  return (
    <main className="welcome">
      <div className="welcome-stage board-backdrop">
        {CROWD.map(renderSnakeCB)}
        <div className="welcome-snake"><UnknownSnake /></div>
      </div>
      <div className="welcome-text">
        <h1>Welcome back, {props.displayName}. Your snake needs a face.</h1>
        <p>Every player now has their own snake. Make yours to keep playing.</p>
        <p>
          The leaderboard starts over with a fairer score.
          {props.wins > 0 && " Your " + props.wins + (props.wins === 1 ? " win stays" : " wins stay") + " on your profile."}
        </p>
        <button className="button" type="button" onClick={props.onStart}>Make my snake</button>
        <button className="button button-text" type="button" onClick={props.onSignOut} disabled={pending} aria-busy={pending}>
          {pending ? "Signing out…" : "Not " + props.displayName + "? Sign out"}
        </button>
        {props.status === "error" && <StatusMessage kind="error">Signing out didn't work. Try again.</StatusMessage>}
      </div>
    </main>
  );
}
