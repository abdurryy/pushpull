// View component: the TV's floating scoreboard. Both teams' actions, names and scores around the round clock (#616).
import { formatTime } from "./scoreBar.jsx";
import { ScoreCell } from "./scoreCell.jsx";
import { Stays } from "./screenChange.jsx";
import "./tvScoreboard.css";

// A spent action is crossed out. One that is only cooling down has a faded icon and keeps its charge.
// refill is the crate event that gave this team an action back: that action's icon pops once per event (#692).
function renderSlot(slot, refill) {
  const isBack = refill?.actionId === slot.id;
  const spent = slot.state === "spent";
  const cooling = slot.state === "cooldown";
  const status = spent ? "used" : slot.charges + " left" + (cooling ? ", cooling down" : "");
  return (
    <li key={slot.id} aria-label={slot.label + ", " + status}
      className={"tv-scoreboard-slot" + (spent ? " tv-scoreboard-spent" : "") + (cooling ? " tv-scoreboard-cooling" : "")}>
      <span key={isBack ? refill.id : "still"} className={"icon tv-scoreboard-icon" + (isBack ? " tv-scoreboard-back" : "")}
        translate="no" aria-hidden="true">{slot.icon}</span>
      <span className="tv-scoreboard-label" aria-hidden="true">
        {slot.label}{slot.charges > 1 && <span className="numbers"> ×{slot.charges}</span>}
      </span>
    </li>
  );
}

function TeamSide({ team, score, slots, status, refill }) {
  const name = "Team " + team.toUpperCase();
  const ownRefill = refill?.team === team ? refill : null;
  return (
    <Stays name={"score-" + team} kind="fit">
      <div className={"tv-scoreboard-side tv-scoreboard-" + team}>
        {slots.length > 0 && (
          <>
            <ul className="tv-scoreboard-slots" aria-label={name + " actions"}>{slots.map(slot => renderSlot(slot, ownRefill))}</ul>
            <span className="tv-scoreboard-divider" />
          </>
        )}
        <span className="tv-scoreboard-name">{name}</span>
        <ScoreCell team={team} score={score} />
        {status && <div className="tv-scoreboard-status">{status}</div>}
      </div>
    </Stays>
  );
}

// status holds one line per team for what a mode counts or changes. It hangs under the bar, so the bar never resizes.
export function TvScoreboard({ score, slots, status, refill, title, weather, seconds, warning }) {
  return (
    <div className="tv-scoreboard">
      <TeamSide team="a" score={score.a} slots={slots.a} status={status.a} refill={refill} />
      <Stays name="round" kind="fit">
        <div className={"tv-scoreboard-clock" + (warning ? " tv-scoreboard-warning" : "")}>
          <div className="tv-scoreboard-caption">
            <span className="tv-scoreboard-round">{title}</span>
            {weather && <span className="tv-scoreboard-weather">{weather}</span>}
          </div>
          {seconds !== null && (
            <span key={warning ? seconds : "calm"} className="tv-scoreboard-timer numbers" role="timer">{formatTime(seconds)}</span>
          )}
        </div>
      </Stays>
      <TeamSide team="b" score={score.b} slots={slots.b} status={status.b} refill={refill} />
    </div>
  );
}
