// View (dev page, /components): the points for a round and "How the score works", with sample numbers (#680).
import { useState } from "react";
import { roundReasons } from "./pointsCopy.js";
import { PointsList } from "./pointsList.jsx";
import { RoundPointsCard } from "./roundPointsCard.jsx";
import { ScoreHelp } from "./scoreHelp.jsx";

// game: a finished round. score: a player with a score. newScore: the same for a player without one.
export function GalleryPoints({ game, score, newScore }) {
  // Which help is open: score, newScore or nothing.
  const [help, setHelp] = useState(null);

  function openHelpACB() { setHelp(score); }
  function openNewHelpACB() { setHelp(newScore); }
  function closeHelpACB() { setHelp(null); }

  return (
    <section className="gallery-section" aria-labelledby="gallery-points">
      <h3 id="gallery-points">RoundPointsCard</h3>
      <p className="gallery-note">The phone right after a round. <strong>See why</strong> opens the round in a modal. Without a score there is no average to compare with.</p>
      <div className="gallery-points-cards">
        <RoundPointsCard game={game} score={score} />
        <RoundPointsCard game={game} score={newScore} />
      </div>
      <h3>PointsList</h3>
      <p className="gallery-note">The four parts of the points, in the modal for a round and in "How the score works".</p>
      <PointsList points={game.points} parts={score.parts} reasons={roundReasons(game)} />
      <h3>ScoreHelp</h3>
      <div className="gallery-row">
        <button className="button button-secondary" type="button" onClick={openHelpACB}>With a score</button>
        <button className="button button-secondary" type="button" onClick={openNewHelpACB}>Without a score</button>
      </div>
      {help && <ScoreHelp score={help} onClose={closeHelpACB} />}
    </section>
  );
}
