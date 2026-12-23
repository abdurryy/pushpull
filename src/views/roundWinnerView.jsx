// View: the screen after a round (#635): who won, why, both snakes side by side and the rounds won.
// Keyboard play shows it for ten seconds with a countdown. A phone match shows it first, without a clock (#639).
import { Link } from "react-router-dom";
import { CountdownRing } from "./countdownRing.jsx";
import { modeName } from "./modeCopy.js";
import { ScoreCell } from "./scoreCell.jsx";
import { Stays } from "./screenChange.jsx";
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

// What happens next: the countdown, or in a room what it waits for, or why the vote didn't open and a way to try again.
// A phone match has no clock. The race shows who is ready, so here only a missing player or a lost connection is said.
function NextStep({ inRoom, seconds, waitingForPlayers, readyWait, roomError, replayDisabled, onReplay }) {
  if (roomError) {
    return (
      <div className="winner-error">
        <p className="winner-message" role="alert">
          <span className="icon" translate="no" aria-hidden="true">error</span>{roomError}
        </p>
        <button className="button" type="button" onClick={onReplay} disabled={replayDisabled}>Try again</button>
      </div>
    );
  }
  if (waitingForPlayers && waitingForPlayers !== readyWait?.text) {
    return <p className="winner-message" role="status">{waitingForPlayers}</p>;
  }
  if (inRoom) return null;
  return <NextRound seconds={seconds} />;
}

// Only the winner's number pops. The other score did not change. A phone match pops it once, on the race after this.
function RoundsWon({ score, winner, pop }) {
  return (
    <div className="winner-score">
      <Stays name="score-a" kind="fit-left">
        <div className="winner-team">
          <ScoreCell team="a" score={score.a} pop={pop && winner === "a"} />
          <TeamChip team="a" />
        </div>
      </Stays>
      <p className="winner-label">Rounds won</p>
      <Stays name="score-b" kind="fit-right">
        <div className="winner-team winner-team-b">
          <TeamChip team="b" />
          <ScoreCell team="b" score={score.b} pop={pop && winner === "b"} />
        </div>
      </Stays>
    </div>
  );
}

// headingLevel lets a page that embeds the screen (the /components gallery) keep its heading order.
export function RoundWinnerView({ result, snakeLengths, modeId, roundNumber, correctAnswer, seconds, waitingForPlayers, readyWait,
  roomError, replayDisabled, onReplay, inRoom, soundOn, onToggleSound, headingRef, headingLevel = 1 }) {
  const { winner, endCause, score } = result;
  const Heading = "h" + headingLevel;
  const reason = winnerReason(endCause, winner);
  const compared = comparedInRound(endCause, snakeLengths);
  const beside = { a: besideSnake("a", endCause, winner, compared), b: besideSnake("b", endCause, winner, compared) };

  return (
    <section className="winner" aria-labelledby="winner-title">
      <div className="winner-tools">
        <Stays name="back" kind="fit"><Link to={inRoom ? "/tv" : "/"}>{inRoom ? "Back to lobby" : "Back to home"}</Link></Stays>
        <p className="winner-mode">{modeName(modeId)}</p>
        <SoundToggle muted={!soundOn} onToggle={onToggleSound} />
      </div>
      <div className="winner-heading">
        <div className="winner-words">
          {/* The heading gets focus when the screen opens, so a screen reader reads it first and then what describes it. */}
          <Stays name="title" kind="text">
            <Heading id="winner-title" className="winner-title" tabIndex={-1} ref={headingRef} aria-describedby="winner-reason winner-answer">
              {winnerTitle(winner, roundNumber)}
            </Heading>
          </Stays>
          {reason && <p id="winner-reason" className="winner-reason">{reason}</p>}
          {correctAnswer && <p id="winner-answer">{teamName(winner)} answered correctly. The answer was {correctAnswer}.</p>}
        </div>
        <NextStep inRoom={inRoom} seconds={seconds} waitingForPlayers={waitingForPlayers} readyWait={readyWait} roomError={roomError}
          replayDisabled={replayDisabled} onReplay={onReplay} />
      </div>
      <Stays name="main"><WinnerLanes winner={winner} compared={compared} beside={beside} /></Stays>
      <RoundsWon score={score} winner={winner} pop={!inRoom} />
    </section>
  );
}
