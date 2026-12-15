// View component: one team's score with its state in words, shared by the TV game rail, the score bar and the
// between-rounds scorecard (#126), so every scoreboard reads the same way.
import { useRef } from "react";
import { TeamChip } from "./teamChip.jsx";
import "./scoreCell.css";

// Drawn rounds give no point, so a match has no fixed length. Ten markers still fit on the TV, as in the match summary.
const MAX_SHOWN_ROUNDS = 10;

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

// The match so far, one marker per round played: the winning team's chip, or "Draw". Interrupted rounds were
// replayed under the same number, so they are left out (like the match summary). Only the latest rounds show.
export function RoundMarkers({ results }) {
  const played = results.filter(function playedCB(result) { return result.outcome !== "interrupted"; })
    .slice(-MAX_SHOWN_ROUNDS);
  if (!played.length) return null;
  return (
    <ol className="round-markers" aria-label="Rounds so far">
      {played.map(function markerCB({ index, outcome }) {
        return (
          <li key={index} className="round-marker">
            <span className="round-marker-number numbers">Round {index}</span>
            {outcome === "tie" ? <strong>Draw</strong> : <TeamChip team={outcome} />}
          </li>
        );
      })}
    </ol>
  );
}
