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
    title: "Try one stick",
    instruction: "One player lets go. See what happens when only the other stick moves.",
  },
};

function feedback(props) {
  if (props.retry === "crash") return "Your snake crashed. Let go of both sticks to try again.";
  if (props.retry === "tryAgain") return props.lesson === "together"
    ? "Let go, then try reaching the apple with both sticks pointing the same way."
    : "Let go, then try the directions above.";
  if (props.releaseSticks && props.step === 2) return "You reached the apple together. Let go of both sticks.";
  if (props.releaseSticks && props.step === 3) return "Different directions cancel, so your snake stopped. Let go to continue.";
  if (props.releaseSticks) return "Let go of both sticks to get ready.";
  if (props.steering === "opposite") return "Different directions cancel, so your snake stopped.";
  if (props.steering === "solo") return "One stick is idle, so your snake stays still.";
  if (props.steering === "together") return "Both sticks point the same way. Your snake moves.";
  return "Waiting for you to steer…";
}

export function PracticeView(props) {
  const heading = useRef(null);
  const { team, complete, onExit } = props;

  useEffect(function leaveOnUnmountACB() { return onExit; }, [onExit]);
  useEffect(function focusHeadingACB() { heading.current?.focus(); }, [team, complete]);

  const lesson = lessons[props.lesson];
  const title = complete ? "Practice complete" : team ? lesson.title : "Practice steering";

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
        {props.direct && !props.active && <Link className="button button-text" to="/tv">Back to TV lobby</Link>}
        {team && <TeamChip team={team} />}
      </header>
      <div className="practice-stage">
        <section className={team ? "practice-guide practice-playing" : "practice-guide"} aria-labelledby="practice-title">
          {team && !complete && <p className="numbers">Step {props.step} of 3</p>}
          <h1 id="practice-title" ref={heading} tabIndex={-1}>{title}</h1>
          {complete ? (
            <StatusMessage kind="success">You steered together, stopped by pulling apart, and saw why both sticks are needed.</StatusMessage>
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
              {props.active ? <div className="practice-team-actions">{props.teams.map(chooseTeamCB)}</div>
                : props.teams.length > 0 && (
                  <button className="button" type="button" disabled={props.pending} onClick={props.onOpen}>
                    {props.pending ? "Starting practice…" : "Practice steering"}
                  </button>
                )}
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
      {props.active && (
        <footer className="practice-next">
          {(team || complete) && props.error && <StatusMessage kind="error">{props.error}</StatusMessage>}
          <button className={complete ? "button" : "button button-text"} type="button" disabled={props.pending} onClick={onExit}>
            {props.pending ? "Ending practice…" : "End practice"}
          </button>
        </footer>
      )}
    </main>
  );
}
