// View: the trivia tie-break on the TV, where two teammates steer their team's cursor to an answer.
import { VoteAvatar } from "./accountAvatar.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TeamChip } from "./teamChip.jsx";
import "./triviaView.css";

const arrows = { up: "↑", left: "←", down: "↓", right: "→" };
const teams = ["a", "b"];

function teamName(team) { return "Team " + team.toUpperCase(); }

function triviaTeamStatus(cursor, cancelled) {
  if (cursor.wrong !== null) {
    return cursor.needsRelease ? "Wrong answer · Release both sticks" : "Wrong answer · Choose another direction";
  }
  if (cursor.needsRelease) return "Release both sticks to aim";
  if (cancelled) return "Directions conflict · Match sticks";
  if (cursor.ticks > 0) return "Locking in · Keep holding";
  if (cursor.index !== null) return "Aiming · Match directions";
  return "Choose a direction";
}

function TriviaAnswers({ question, directions, cursors, cancelled, triviaInputs, rosters }) {
  return (
    <>
      <h2 className="results-question">{question.question}</h2>
      <p>Use the arrow next to an answer. Both teammates hold that direction until it goes through.</p>
      <ol className="results-answers" aria-label="Answers">
        {question.answers.map(function answerCB(answer, index) {
          const direction = directions[index];
          return (
            <li key={direction} className="results-answer">
              <span className="results-direction">
                <span aria-hidden="true">{arrows[direction]}</span> {direction}
              </span>
              <span>{answer}</span>
              <div className="results-cursors">
                {teams.map(function cursorCB(team) {
                  const cursor = cursors[team];
                  const teamAtAnswer = cursor.wrong === index || (!cancelled[team] && cursor.index === index);
                  const playersAiming = cursor.needsRelease ? [] : (rosters?.[team] ?? []).filter(
                    function aimsHereCB(player, seat) { return triviaInputs?.[team]?.[seat] === direction; }
                  );
                  if (!teamAtAnswer && !playersAiming.length) return null;
                  return (
                    <div className="results-player-aims" key={team}>
                      {teamAtAnswer && <TeamChip team={team}>{teamName(team)}</TeamChip>}
                      {playersAiming.map(function playerAimCB(player) {
                        return (
                          <span key={player.id} role="img" aria-label={player.name + " aims " + direction} title={player.name}>
                            <VoteAvatar team={team} name={player.name} />
                          </span>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="results-trivia-cues" role="status">
        {teams.map(function cueCB(team) {
          const cursor = cursors[team];
          return (
            <p key={team} className="results-team-cue" data-wrong={cursor.wrong !== null}>
              <TeamChip team={team}>{teamName(team)}</TeamChip>
              <span>{triviaTeamStatus(cursor, cancelled[team])}</span>
            </p>
          );
        })}
      </div>
    </>
  );
}

function Trivia({ triviaStatus, triviaQuestion, triviaError, retryIn, triviaRematch, directions, cursors, cancelled, triviaInputs, teams: rosters, onRetry, onAcceptTie }) {
  if (triviaStatus === "done") {
    return (
      <TriviaAnswers question={triviaQuestion} directions={directions} cursors={cursors} cancelled={cancelled}
        triviaInputs={triviaInputs} rosters={rosters} />
    );
  }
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

// causeText says how the round ended. keyboard is true in the keyboard demo, which lists each player's keys.
export function TriviaView(props) {
  return (
    <section className="results-trivia" aria-labelledby="results-title">
      <h1 id="results-title" tabIndex={-1} ref={props.headingRef}>Trivia tie-break</h1>
      {props.causeText && <p className="results-cause">{props.causeText}</p>}
      <Trivia {...props} />
      {props.keyboard && props.triviaStatus === "done" && (
        <ul className="results-keys" aria-label="Keyboard controls in up, left, down, right order">
          {props.keyGroups.map(function keysCB(group) {
            return <li key={group.player}><strong>{group.player}</strong> {group.keys.join(" ")}</li>;
          })}
        </ul>
      )}
    </section>
  );
}
