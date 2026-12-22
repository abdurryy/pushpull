// View: the screen after a round in keyboard play (#635): who won, why, both snakes side by side and the rounds won.
import { Link } from "react-router-dom";
import { CountdownRing } from "./countdownRing.jsx";
import { modeName } from "./modeCopy.js";
import { ScoreCell } from "./scoreCell.jsx";
import { SoundToggle } from "./soundToggle.jsx";
import { TeamChip } from "./teamChip.jsx";
import { besideSnake, comparedInRound, teamName, winnerReason, winnerTitle } from "./winnerCopy.js";
import { WinnerLanes } from "./winnerLanes.jsx";
import "./roundWinnerView.css";

// The next round starts by itself after ten seconds, so ten seconds is a full ring.
const FULL_RING_SECONDS = 10;

function NextRound({ seconds }) {
  const label = "Next round in " + seconds + (seconds === 1 ? " second" : " seconds");
  // A timer is not read out while it counts. A screen reader reads the label when it gets here.
  return (
    <div className="winner-countdown" role="timer" aria-label={label}>
      Next round in <CountdownRing seconds={seconds} share={seconds / FULL_RING_SECONDS} />
    </div>
  );
}

// Only the winner's number pops. The other score did not change.
function RoundsWon({ score, winner }) {
  return (
    <div className="winner-score">
      <div className="winner-team">
        <ScoreCell team="a" score={score.a} pop={winner === "a"} />
        <TeamChip team="a" />
      </div>
      <p className="winner-label">Rounds won</p>
      <div className="winner-team winner-team-b">
        <TeamChip team="b" />
        <ScoreCell team="b" score={score.b} pop={winner === "b"} />
      </div>
    </div>
  );
}

// headingLevel lets a page that embeds the screen (the /components gallery) keep its heading order.
export function RoundWinnerView({ result, snakeLengths, modeId, roundNumber, correctAnswer, seconds, inRoom, soundOn, onToggleSound,
  headingRef, headingLevel = 1 }) {
  const { winner, endCause, score } = result;
  const Heading = "h" + headingLevel;
  const reason = winnerReason(endCause, winner);
  const compared = comparedInRound(endCause, snakeLengths);
  const beside = { a: besideSnake("a", endCause, winner, compared), b: besideSnake("b", endCause, winner, compared) };

  return (
    <section className="winner" aria-labelledby="winner-title">
      <div className="winner-tools">
        <Link to={inRoom ? "/tv" : "/"}>{inRoom ? "Back to lobby" : "Back to home"}</Link>
        <p className="winner-mode">{modeName(modeId)}</p>
        <SoundToggle muted={!soundOn} onToggle={onToggleSound} />
      </div>
      <div className="winner-heading">
        <div className="winner-words">
          {/* The heading gets focus when the screen opens, so a screen reader reads it first and then what describes it. */}
          <Heading id="winner-title" className="winner-title" tabIndex={-1} ref={headingRef} aria-describedby="winner-reason winner-answer">
            {winnerTitle(winner, roundNumber)}
          </Heading>
          {reason && <p id="winner-reason" className="winner-reason">{reason}</p>}
          {correctAnswer && <p id="winner-answer">{teamName(winner)} answered correctly. The answer was {correctAnswer}.</p>}
        </div>
        <NextRound seconds={seconds} />
      </div>
      <WinnerLanes winner={winner} compared={compared} beside={beside} />
      <RoundsWon score={score} winner={winner} />
    </section>
  );
}
