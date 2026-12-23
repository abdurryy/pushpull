// View component: "How the score works" in a modal, with the player's own numbers and the seven titles (#680).
import { useId } from "react";
import { partExplanations } from "./pointsCopy.js";
import { PointsList } from "./pointsList.jsx";
import { ScoreDialog } from "./scoreDialog.jsx";
import { SnakePortrait } from "./snakePortrait.jsx";
import { TITLES } from "./titleCopy.js";

// score: what scoreProps.js in the presenters returns.
export function ScoreHelp({ score, onClose }) {
  const titleId = useId();
  const { parts, maxRounds, average, players, ownTitle, ownSnake } = score;

  // The face is the player who has the title. A title that nobody has shows yours, if it's your best shot.
  function renderTitleCB({ id, name, text }) {
    const holder = players.find(function hasTitleCB({ title }) { return title === id; });
    const own = ownTitle?.id === id;
    const yours = own && ownTitle.held;
    const snake = holder ? holder.snake : own && ownSnake;
    return (
      <li key={id} data-own={own}>
        <span className="title-face" data-empty={!snake}>{snake && <SnakePortrait snake={snake} shape="face" />}</span>
        <p>
          <strong>{name}</strong>
          <span>{text}</span>
          {holder && !yours && <span className="visually-hidden">{holder.displayName} has it.</span>}
          {own && <strong>{yours ? "Your title" : "Your best shot at a title"}</strong>}
        </p>
      </li>
    );
  }

  return (
    <ScoreDialog titleId={titleId} onClose={onClose}>
      <h2 id={titleId} className="score-help-title" data-alone={!average}>{average ? "Your score" : "How the score works"}</h2>
      {average && <p className="points-total score-help-total">{average.total}</p>}
      <p>
        {average ? "Your" : "Your score is your"} average per round, over up to {maxRounds} of your latest rounds. It can
        never go above 1000. Playing more doesn't raise it, playing better does.
      </p>
      <h3 className="score-help-heading">Where your points come from</h3>
      <PointsList points={average} parts={parts} reasons={partExplanations(parts)} />
      <h3 className="score-help-heading">Titles for the top three</h3>
      <p>Each gets the title they stand out most for. No two get the same one.</p>
      <ul className="title-list">{TITLES.map(renderTitleCB)}</ul>
    </ScoreDialog>
  );
}
