// View component: one team's score with its state in words, shared by the TV game rail, the score bar and the
// between-rounds scorecard (#126), so every scoreboard reads the same way.
import { TeamChip } from "./teamChip.jsx";
import "./scoreCell.css";

// Drawn rounds give no point, so a match has no fixed length. Ten markers still fit on the TV, as in the match summary.
const MAX_SHOWN_ROUNDS = 10;

function teamName(team) { return "Team " + team.toUpperCase(); }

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

// pop: whether this number may pop. The key is the score, so only the number that changed replays it,
// never the state text or the other team (design.md, Game feel).
export function ScoreCell({ team, score, state, pop = true }) {
  return (
    <span className={"score-cell score-cell-" + team}>
      <span className="visually-hidden">{teamName(team)} </span>
      <span key={score} className={"score-cell-number numbers" + (pop ? " score-cell-pop" : "")}>{score}</span>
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
