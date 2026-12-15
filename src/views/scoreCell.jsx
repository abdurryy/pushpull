// View component: one team's score with its state in words, shared by the TV game rail, the score bar and the
// between-rounds scorecard (#126), so every scoreboard reads the same way.
import "./scoreCell.css";

function teamName(team) { return "Team " + team.toUpperCase(); }

// The score's state in words, so nobody has to compare two numbers or colours. A tie at 0–0 says nothing new,
// so it only shows once someone has scored.
export function scoreState(score, team) {
  const other = team === "a" ? "b" : "a";
  if (score[team] === score[other] && score[team] > 0) return "Tied";
  return null;
}

export function ScoreCell({ team, score, state }) {
  return (
    <span className={"score-cell score-cell-" + team}>
      <span className="visually-hidden">{teamName(team)} </span>
      <span className="score-cell-number numbers">{score}</span>
      {state && <span className="score-cell-state">{state}</span>}
    </span>
  );
}
