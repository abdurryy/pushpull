// View component: the points for the round that just ended, on the player's phone, with a way to see why (#680).
import { useState } from "react";
import { averageText, pointsText } from "./pointsCopy.js";
import { PointsChart } from "./pointsList.jsx";
import { RoundPoints } from "./roundPoints.jsx";

// The modal is part of this card, so it closes by itself when the next vote or round takes the card's place.
export function RoundPointsCard({ game, score }) {
  const [open, setOpen] = useState(false);
  const comparison = averageText(game.points, score.average);

  function openACB() { setOpen(true); }
  function closeACB() { setOpen(false); }

  return (
    <div className="points-card">
      <PointsChart points={game.points} parts={score.parts} />
      <p>
        <strong>You got {pointsText(game.points.total)}</strong>
        {comparison && <span className="points-reason">{comparison}</span>}
      </p>
      <button className="button button-text" type="button" onClick={openACB}>See why</button>
      {open && <RoundPoints game={game} score={score} onClose={closeACB} />}
    </div>
  );
}
