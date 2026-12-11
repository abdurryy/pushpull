// View: shows the shared practice board, current steering lesson and next action.
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { GameBoard } from "./gameBoard.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TeamChip } from "./teamChip.jsx";
import "./practiceView.css";

const lessons = {
  together: {
    title: "Steer together",
    instruction: "Both of you, push toward the apple.",
  },
  opposite: {
    title: "Pull apart",
    instruction: "Hold one stick up and the other down.",
  },
  solo: {
    title: "Let one player steer",
    instruction: "One player lets go. The other steers toward the apple.",
  },
};

function feedback(props) {
  if (props.retry === "crash") return "Your snake crashed. Let go of both sticks to try again.";
  if (props.retry === "tryAgain") return props.lesson === "together"
    ? "Let go, then try reaching the apple with both sticks pointing the same way."
    : "Let go, then try reaching the apple using only one stick.";
  if (props.releaseSticks && props.step === 2) return "You reached the apple together. Let go of both sticks.";
  if (props.releaseSticks && props.step === 3) return "Opposite directions cancel, so your snake stopped. Let go to continue.";
  if (props.releaseSticks) return "Let go of both sticks to get ready.";
  if (props.steering === "opposite") return "Opposite directions cancel, so your snake stopped.";
  if (props.steering === "solo") return "One stick is idle. The other steers.";
  if (props.steering === "together") return "Both sticks point the same way. Your snake moves.";
  if (props.steering === "different") return "Your sticks point in different directions. Try the directions above.";
  return "Waiting for you to steer…";
}

export function PracticeView(props) {
  const heading = useRef(null);
  const { team, complete, onExit } = props;

  useEffect(function leaveOnUnmountACB() { return onExit; }, [onExit]);
  useEffect(function focusHeadingACB() { heading.current?.focus(); }, [team, complete]);

  const lesson = lessons[props.lesson];
  const title = complete ? "Practice complete" : team ? lesson.title : "Practice steering";
  const destination = props.canStartRound ? "/room/game?mode=double-snake" : "/room";

  function chooseTeamCB(side, index) {
    return (
      <button key={side} className={index === 0 ? "button" : "button button-secondary"}
        type="button" onClick={function startPracticeACB() { props.onStart(side); }}>
        Practice with Team {side.toUpperCase()}
      </button>
    );
  }

  return (
    <main className="practice">
      <header className="practice-rail">
        <Link className="button button-text" to="/room">Back to room</Link>
        {team && <TeamChip team={team} />}
      </header>
      <div className="practice-stage">
        <section className={team ? "practice-guide practice-playing" : "practice-guide"} aria-labelledby="practice-title">
          {team && !complete && <p className="numbers">Step {props.step} of 3</p>}
          <h1 id="practice-title" ref={heading} tabIndex={-1}>{title}</h1>
          {complete ? (
            <StatusMessage kind="success">You steered together, stopped by pulling apart, and let one teammate steer.</StatusMessage>
          ) : team ? (
            <>
              <p className="practice-instruction">{lesson.instruction}</p>
              <StatusMessage kind={props.retry ? "error" : "waiting"}>{feedback(props)}</StatusMessage>
            </>
          ) : (
            <>
              <p>Open the phone controllers for two teammates and try three ways to steer.</p>
              {props.reconnecting && <StatusMessage kind="waiting">Reconnecting to the room…</StatusMessage>}
              {props.error && <StatusMessage kind="error">{props.error}</StatusMessage>}
              {!props.reconnecting && !props.error && props.teams.length === 0 && (
                <StatusMessage kind="empty">Two players on the same team can practice.</StatusMessage>
              )}
              <div className="practice-team-actions">{props.teams.map(chooseTeamCB)}</div>
            </>
          )}
        </section>
        {team && (
          <div className="practice-board">
            <GameBoard key={props.attempt} columns={props.columns} rows={props.rows}
              snakes={props.snakes} apples={props.apples} inputs={props.inputs} tickMs={props.tickMs}
              label={`Practice game board for Team ${team.toUpperCase()}`} />
          </div>
        )}
      </div>
      <footer className="practice-next">
        <Link className={complete ? "button" : "button button-text"} to={destination}>
          {complete ? (props.canStartRound ? "Open game board" : "Return to room") : "Skip practice"}
        </Link>
      </footer>
    </main>
  );
}
