// View component: the points for one round and the reason for each part, in a modal (#680).
import { useId, useState } from "react";
import { averageText, resultText, roundReasons } from "./pointsCopy.js";
import { PointsList } from "./pointsList.jsx";
import { ScoreDialog } from "./scoreDialog.jsx";
import { ScoreHelp } from "./scoreHelp.jsx";

// game: a round from the player's history, with its points and counts. score: see scoreHelp.jsx.
export function RoundPoints({ game, score, onClose }) {
  const titleId = useId();
  const [helpOpen, setHelpOpen] = useState(false);
  const team = game.team.toUpperCase();

  function openHelpACB() { setHelpOpen(true); }
  function closeHelpACB() { setHelpOpen(false); }

  // The help opens on top of the round. It's next to it here and not inside, or closing it would close both.
  return (<>
    <ScoreDialog titleId={titleId} onClose={onClose}>
      <header className="round-points-header">
        <span className="team-square" data-team={game.team} aria-hidden="true">{team}</span>
        <div>
          <h2 id={titleId}>{game.modeLabel}</h2>
          <p className="points-reason"><span className="visually-hidden">Team {team}, </span>{resultText(game)}</p>
        </div>
      </header>
      <p className="round-points-total">
        <strong className="points-total">{game.points.total}</strong>
        <span>points this round <strong>{averageText(game.points, score.average)}</strong></span>
      </p>
      <PointsList points={game.points} parts={score.parts} reasons={roundReasons(game)} />
      <button className="button button-text score-help-link" type="button" onClick={openHelpACB}>How the score works</button>
    </ScoreDialog>
    {helpOpen && <ScoreHelp score={score} onClose={closeHelpACB} />}
  </>);
}
