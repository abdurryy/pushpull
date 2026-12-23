// View component: the TV's floating scoreboard. Both teams' actions, names and scores around the round clock (#616).
import { formatTime } from "./scoreBar.jsx";
import { ScoreCell } from "./scoreCell.jsx";
import "./tvScoreboard.css";

// A spent action is crossed out. One that is only cooling down has a faded icon and keeps its charge.
function renderSlotCB(slot) {
  const spent = slot.state === "spent";
  const cooling = slot.state === "cooldown";
  const status = spent ? "used" : slot.charges + " left" + (cooling ? ", cooling down" : "");
  return (
    <li key={slot.id} aria-label={slot.label + ", " + status}
      className={"tv-scoreboard-slot" + (spent ? " tv-scoreboard-spent" : "") + (cooling ? " tv-scoreboard-cooling" : "")}>
      <span className="icon tv-scoreboard-icon" translate="no" aria-hidden="true">{slot.icon}</span>
      <span className="tv-scoreboard-label" aria-hidden="true">
        {slot.label}{slot.charges > 1 && <span className="numbers"> ×{slot.charges}</span>}
      </span>
    </li>
  );
}

function TeamSide({ team, score, slots, status }) {
  const name = "Team " + team.toUpperCase();
  return (
    <div className={"tv-scoreboard-side tv-scoreboard-" + team}>
      {slots.length > 0 && (
        <>
          <ul className="tv-scoreboard-slots" aria-label={name + " actions"}>{slots.map(renderSlotCB)}</ul>
          <span className="tv-scoreboard-divider" />
        </>
      )}
      <span className="tv-scoreboard-name">{name}</span>
      <ScoreCell team={team} score={score} />
      {status && <div className="tv-scoreboard-status">{status}</div>}
    </div>
  );
}

// status holds one line per team for what a mode counts or changes. It hangs under the bar, so the bar never resizes.
export function TvScoreboard({ score, slots, status, title, weather, seconds, warning }) {
  return (
    <div className="tv-scoreboard">
      <TeamSide team="a" score={score.a} slots={slots.a} status={status.a} />
      <div className={"tv-scoreboard-clock" + (warning ? " tv-scoreboard-warning" : "")}>
        <div className="tv-scoreboard-caption">
          <span className="tv-scoreboard-round">{title}</span>
          {weather && <span className="tv-scoreboard-weather">{weather}</span>}
        </div>
        {seconds !== null && (
          <span key={warning ? seconds : "calm"} className="tv-scoreboard-timer numbers" role="timer">{formatTime(seconds)}</span>
        )}
      </div>
      <TeamSide team="b" score={score.b} slots={slots.b} status={status.b} />
    </div>
  );
}
