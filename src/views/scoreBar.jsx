// View component (TV): the score bar above the board. Scores pop when they change and the timer warns in the last 10 seconds.
import { heldText } from "./roundCopy.js";
import { ScoreCell, scoreState } from "./scoreCell.jsx";
import { TeamChip } from "./teamChip.jsx";
import "./scoreBar.css";

const WARNING_SECONDS = 10;

// Also used by the TV game rail (tvGameView.jsx), so both clocks read the same.
export function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes + ":" + String(rest).padStart(2, "0");
}

// In a race mode, each team's progress goes under its name.
function RaceProgress({ count, goal, unit }) {
  return <span className="score-bar-pickups numbers">{count} of {goal} {unit}</span>;
}

// Hot Apple's total hold time. It changes every tick, so it has no key and doesn't pop.
function HoldTotal({ seconds }) {
  return <span className="score-bar-pickups numbers">{heldText(seconds)}</span>;
}

export function ScoreBar(props) {
  const counts = props.checkpointProgress ?? props.pickups;
  const goal = props.checkpointGoal ?? props.pickupGoal;
  const unit = props.checkpointProgress ? "checkpoints" : "apples";
  const race = Boolean(counts && goal);
  // No seconds means no running clock (an interrupted round), so the bar shows only the title.
  const hasTimer = props.secondsLeft !== null && props.secondsLeft !== undefined;
  const warning = hasTimer && props.secondsLeft <= WARNING_SECONDS;
  const score = { a: props.scoreA, b: props.scoreB };

  return (
    <header className="score-bar">
      <div className="score-bar-team">
        <div className="score-bar-name">
          <TeamChip team="a">{props.teamAName}</TeamChip>
          {race && <RaceProgress key={counts.a} count={counts.a} goal={goal} unit={unit} />}
          {props.holdSeconds && <HoldTotal seconds={props.holdSeconds.a} />}
        </div>
        <ScoreCell team="a" score={score.a} state={scoreState(score, "a", props.winsNeeded)} />
      </div>
      <div className="score-bar-middle">
        <span className="score-bar-title">{props.title}</span>
        {props.status && <span className="score-bar-title">{props.status}</span>}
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
        <ScoreCell team="b" score={score.b} state={scoreState(score, "b", props.winsNeeded)} />
        <div className="score-bar-name">
          <TeamChip team="b">{props.teamBName}</TeamChip>
          {race && <RaceProgress key={counts.b} count={counts.b} goal={goal} unit={unit} />}
          {props.holdSeconds && <HoldTotal seconds={props.holdSeconds.b} />}
        </div>
      </div>
    </header>
  );
}
