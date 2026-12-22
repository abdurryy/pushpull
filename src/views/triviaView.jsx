// View: the trivia tie-break on the TV (#634). Four answer lanes, and each player's half of their team's snake
// in the lane they hold, so everyone sees who votes for what and that both teammates must agree.
import { Link } from "react-router-dom";
import { AppleArt } from "./homeModeArt.jsx";
import { PushMark } from "./pushMark.jsx";
import { SoundToggle } from "./soundToggle.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TeamChip } from "./teamChip.jsx";
import { TriviaLane } from "./triviaLane.jsx";
import "./triviaView.css";

// The lanes from top to bottom. directions[i] from the model says which direction picks answers[i].
const LANE_ORDER = ["up", "left", "right", "down"];
const TEAMS = ["a", "b"];
// Longer texts get a smaller size, so a long question or answer still fits.
const LONG_QUESTION = 60;
const LONG_ANSWER = 28;

function teamName(team) { return "Team " + team.toUpperCase(); }

// A player's name from the room. The keyboard demo has no names, so it uses the key groups' A1, A2, B1 and B2.
function playerName(rosters, team, seat) {
  return rosters?.[team]?.[seat]?.name || team.toUpperCase() + (seat + 1);
}

// Where one team's snake goes in one lane: null when nobody on the team holds this answer. The first player is the head.
function laneSnake(team, direction, laneIndex, cursor, sticks, rosters) {
  const first = playerName(rosters, team, 0);
  const second = playerName(rosters, team, 1);
  // Sticks held from before the question, or after a wrong answer, don't count until both let go.
  if (cursor.needsRelease) {
    return cursor.wrong === laneIndex ? { head: first, tail: second, state: "wrong" } : null;
  }
  const [firstStick, secondStick] = sticks;
  if (firstStick === direction && secondStick === direction) {
    return { head: first, tail: second, state: "joined", ticks: cursor.index === laneIndex ? cursor.ticks : 0 };
  }
  if (firstStick === direction) return { head: first, tail: second, state: "alone" };
  if (secondStick === direction) return { head: second, tail: first, state: "alone" };
  return null;
}

// What a team should do next, in the order of the table in issue #634: the first match wins.
function teamStatus(team, cursor, sticks, rosters, answers) {
  if (cursor.wrong !== null) {
    const wrongAnswer = "Not " + answers[cursor.wrong] + ". ";
    return wrongAnswer + (cursor.needsRelease ? "Let go, then try again." : "Pick another answer.");
  }
  if (cursor.needsRelease) return "Let go of your sticks to start.";
  const [firstStick, secondStick] = sticks;
  if (firstStick && secondStick) return firstStick === secondStick ? "Keep holding…" : "Split! Pick the same answer.";
  if (firstStick) return playerName(rosters, team, 1) + ", hold the same way.";
  if (secondStick) return playerName(rosters, team, 0) + ", hold the same way.";
  return "Pick an answer together.";
}

function TopRow({ score, roundNumber, inRoom, soundOn, onToggleSound }) {
  return (
    <div className="trivia-top">
      <p className="trivia-brand" translate="no"><PushMark /> PUSH/PULL</p>
      <p className="trivia-score">
        <TeamChip team="a">Team A <span className="trivia-score-number">{score.a}</span></TeamChip>
        <span className="trivia-round">Round <span className="numbers">{roundNumber}</span></span>
        <TeamChip team="b">Team B <span className="trivia-score-number">{score.b}</span></TeamChip>
      </p>
      <div className="trivia-tools">
        <SoundToggle muted={!soundOn} onToggle={onToggleSound} />
        <Link className="button button-secondary" to={inRoom ? "/tv" : "/"}>
          <span className="icon" translate="no" aria-hidden="true">logout</span>
          {inRoom ? "Back to lobby" : "Back to home"}
        </Link>
      </div>
    </div>
  );
}

// Each team's chip and what it should do now. A screen reader hears a status when it changes.
function TeamStatuses({ cursors, triviaInputs, rosters, answers }) {
  return (
    <div className="trivia-teams" role="status">
      {TEAMS.map(function teamStatusCB(team) {
        const cursor = cursors[team];
        return (
          <p key={team} className={"trivia-team trivia-team-" + team}>
            <TeamChip team={team}>{teamName(team)}</TeamChip>
            <span className="trivia-status" data-wrong={cursor.wrong !== null || undefined}>
              {teamStatus(team, cursor, triviaInputs?.[team] ?? [], rosters, answers)}
            </span>
          </p>
        );
      })}
    </div>
  );
}

function Lanes({ question, directions, cursors, triviaInputs, rosters }) {
  function isLongCB(answer) { return answer.length > LONG_ANSWER; }
  const longAnswers = question.answers.some(isLongCB);
  return (
    <ol className={"trivia-lanes" + (longAnswers ? " trivia-lanes-long" : "")} aria-label="Answers">
      {LANE_ORDER.map(function laneCB(direction) {
        const index = directions.indexOf(direction);
        function snakeForTeam(team) {
          return laneSnake(team, direction, index, cursors[team], triviaInputs?.[team] ?? [], rosters);
        }
        return (
          <TriviaLane key={direction} answer={question.answers[index]} direction={direction}
            wrong={cursors.a.wrong === index || cursors.b.wrong === index}
            snakes={{ a: snakeForTeam("a"), b: snakeForTeam("b") }} />
        );
      })}
    </ol>
  );
}

// The keyboard demo lists each player's keys. On the TV, one sentence explains how to answer.
function BottomRow({ keyboard, keyGroups }) {
  if (keyboard) {
    return (
      <ul className="trivia-keys" aria-label="Keyboard controls in up, left, down, right order">
        {keyGroups.map(function keysCB(group) {
          return <li key={group.player}><strong>{group.player}</strong> {group.keys.join(" ")}</li>;
        })}
      </ul>
    );
  }
  return (
    <p className="trivia-hint">
      <strong>Hold your stick</strong> toward an answer. Join your teammate and eat three apples{" "}
      <svg className="trivia-hint-apple" viewBox="0 0 32 32" aria-hidden="true"><AppleArt /></svg> to answer.
    </p>
  );
}

function Fallback({ triviaStatus, triviaError, retryIn, triviaRematch, onRetry, onAcceptTie }) {
  if (triviaStatus === "error") {
    const empty = triviaError === "empty";
    const message = {
      "rate-limit": "Trivia is busy. Give it a moment.",
      empty: "No trivia question came back.",
    }[triviaError] || "Couldn't load the trivia question.";
    return (
      <div className="results-trivia-fallback">
        <StatusMessage kind={empty ? "empty" : "error"}>{message}</StatusMessage>
        {retryIn > 0 && <p role="timer">Try again in {retryIn} {retryIn === 1 ? "second" : "seconds"}.</p>}
        <div className="results-trivia-actions">
          <button className="button" type="button" onClick={onRetry} disabled={retryIn > 0}>Try again</button>
          {onAcceptTie && (
            <button className="button button-secondary" type="button" onClick={onAcceptTie}>
              Continue with a draw
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <StatusMessage kind="loading">
      {triviaRematch && "Both teams answered correctly. "}
      {triviaStatus === "idle" && retryIn ? "Next question in " + retryIn + "s…" : "Loading a trivia question…"}
    </StatusMessage>
  );
}

// causeText says how the round ended, for screen readers. keyboard is true in the keyboard demo.
// headingLevel lets a page that embeds the screen (the /components gallery) keep its heading order.
export function TriviaView(props) {
  const { result, triviaStatus, triviaQuestion: question, headingLevel = 1 } = props;
  const Title = "h" + headingLevel;
  const Question = "h" + (headingLevel + 1);
  const ready = triviaStatus === "done";
  const longQuestion = ready && question.question.length > LONG_QUESTION;

  return (
    <section className="trivia" aria-labelledby="trivia-title">
      <TopRow score={result.score} roundNumber={props.roundNumber} inRoom={props.inRoom}
        soundOn={props.soundOn} onToggleSound={props.onToggleSound} />
      <div className="trivia-heading">
        {/* The heading gets focus when the screen opens, so a screen reader starts here. */}
        <Title id="trivia-title" className="trivia-title" tabIndex={-1} ref={props.headingRef}>Trivia tie-break</Title>
        {ready && (
          <Question className={"trivia-question" + (longQuestion ? " trivia-question-long" : "")}>{question.question}</Question>
        )}
        {props.causeText && <p className="visually-hidden">{props.causeText}</p>}
      </div>
      {ready ? (
        <TeamStatuses cursors={props.cursors} triviaInputs={props.triviaInputs} rosters={props.teams} answers={question.answers} />
      ) : (
        <Fallback {...props} />
      )}
      {ready && (
        <Lanes question={question} directions={props.directions} cursors={props.cursors}
          triviaInputs={props.triviaInputs} rosters={props.teams} />
      )}
      <BottomRow keyboard={props.keyboard} keyGroups={props.keyGroups} />
    </section>
  );
}
