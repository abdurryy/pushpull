// View component (TV): the score bar above the board. Scores pop when they change and the timer warns in the last 10 seconds.
import { TeamChip } from "./teamChip.jsx";
import "./scoreBar.css";

const WARNING_SECONDS = 10;

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes + ":" + String(rest).padStart(2, "0");
}

// In a race mode, each team's apples toward the goal, under its name: "3 of 5 apples".
function Pickups({ count, goal }) {
  return <span className="score-bar-pickups numbers">{count} of {goal} apples</span>;
}

export function ScoreBar(props) {
  const race = Boolean(props.pickups && props.pickupGoal);
  // No seconds means no running clock (an interrupted round), so the bar shows only the title.
  const hasTimer = props.secondsLeft !== null && props.secondsLeft !== undefined;
  const warning = hasTimer && props.secondsLeft <= WARNING_SECONDS;

  return (
    <header className="score-bar">
      <div className="score-bar-team">
        <div className="score-bar-name">
          <TeamChip team="a">{props.teamAName}</TeamChip>
          {race && <Pickups key={props.pickups.a} count={props.pickups.a} goal={props.pickupGoal} />}
        </div>
        {/* A new key on each score replays the pop animation (design.md, Game feel). */}
        <span key={props.scoreA} className="score-bar-score numbers">{props.scoreA}</span>
      </div>
      <div className="score-bar-middle">
        <span className="score-bar-title">{props.title}</span>
        {hasTimer && (
          <span
            key={warning ? props.secondsLeft : "calm"}
            className={"score-bar-timer numbers" + (warning ? " score-bar-warning" : "")}
          >
            {formatTime(props.secondsLeft)}
          </span>
        )}
      </div>
      <div className="score-bar-team score-bar-team-b">
        <span key={props.scoreB} className="score-bar-score numbers">{props.scoreB}</span>
        <div className="score-bar-name">
          <TeamChip team="b">{props.teamBName}</TeamChip>
          {race && <Pickups key={props.pickups.b} count={props.pickups.b} goal={props.pickupGoal} />}
        </div>
      </div>
    </header>
  );
}
