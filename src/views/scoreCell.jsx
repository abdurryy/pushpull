// View component: one team's score with its state in words, shared by the TV game rail, the score bar and the
// between-rounds scorecard (#126), so every scoreboard reads the same way.
import { useRef } from "react";
import "./scoreCell.css";

// The score's state in words, so nobody has to compare two numbers or colours. winsNeeded is only given for
// match wins: then one win short is match point, which beats a tie (in a best of 1 both teams start on it).
// A tie at 0–0 says nothing new, so it only shows once someone has scored.
export function scoreState(score, team, winsNeeded) {
  const other = team === "a" ? "b" : "a";
  if (winsNeeded && score[team] >= winsNeeded) return "Match won";
  if (winsNeeded && score[team] === winsNeeded - 1) return "Match point";
  if (score[team] === score[other] && score[team] > 0) return "Tied";
  return null;
}

// The number pops only once it differs from the score this cell first showed, so a screen that just appeared
// doesn't pop both teams as if both had scored. pop overrides that, e.g. for the round winner between rounds.
// The key is the score, so only the number that changed replays the pop (design.md, Game feel).
// Every scoreboard puts a TeamChip next to the cell, so the cell doesn't repeat the team's name.
export function ScoreCell({ team, score, state, pop }) {
  const firstScore = useRef(score);
  const changed = pop ?? score !== firstScore.current;
  return (
    <span className={"score-cell score-cell-" + team}>
      <span key={score} className={"score-cell-number numbers" + (changed ? " score-cell-pop" : "")}>{score}</span>
      {state && <span className="score-cell-state">{state}</span>}
    </span>
  );
}
