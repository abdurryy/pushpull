// View: shows the TV result or lets two teammates steer each trivia cursor.
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { VoteAvatar } from "./accountAvatar.jsx";
import { BetweenRoundsView } from "./betweenRoundsView.jsx";
import { Countdown } from "./countdown.jsx";
import { MatchSummaryView } from "./matchSummaryView.jsx";
import { MusicTrack } from "./musicTrack.jsx";
import { SoundToggle } from "./soundToggle.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TeamChip } from "./teamChip.jsx";
import "./resultsView.css";

const arrows = { up: "↑", left: "←", down: "↓", right: "→" };
const teams = ["a", "b"];

function teamName(team) { return "Team " + team.toUpperCase(); }

function appleStat({ a, b }) {
  if (!a && !b) return "The apples survived this round.";
  if (a === b) return "Apple tally tied at " + a + " each.";
  const team = a > b ? "a" : "b";
  const count = Math.max(a, b);
  return teamName(team) + " ate the most apples (" + count + ").";
}

function otherTeam(team) { return team === "a" ? "b" : "a"; }

// What one team's snake hit, as words: "Team A hit the wall".
function crashText(team, cause) {
  if (cause === "wall") return teamName(team) + " hit the wall";
  if (cause === "self") return teamName(team) + " ran into its own body";
  return teamName(team) + " ran into " + teamName(otherTeam(team));
}

// How a round decided by length ended: who was longer, or that both were the same.
function lengthText(endCause) {
  const { kind, lengths } = endCause;
  const start = kind === "fullBoard" ? "The board filled up" : "Time ran out";
  if (lengths.a === lengths.b) return start + " with both snakes " + lengths.a + " long";
  const longer = lengths.a > lengths.b ? "a" : "b";
  return start + " and " + teamName(longer) + " was longer, " + lengths[longer] + " to " + lengths[otherTeam(longer)];
}

// How an Orchard Sprint round ended (#83): five apples first, or the apple count when time ran out.
function pickupText(endCause, winner) {
  const { kind, pickups } = endCause;
  if (kind === "orchardFive") return teamName(winner) + " ate five apples first";
  if (pickups.a === pickups.b) return "Time ran out with both teams on " + pickups.a + " apples";
  const ahead = pickups.a > pickups.b ? "a" : "b";
  return "Time ran out and " + teamName(ahead) + " had more apples, " + pickups[ahead] + " to " + pickups[otherTeam(ahead)];
}

function checkpointText({ kind, progress }) {
  if (kind === "checkpointFinish") {
    if (progress.a === progress.b) return "Both teams finished on the same tick";
    return teamName(progress.a > progress.b ? "a" : "b") + " cleared the course first";
  }
  if (progress.a === progress.b) return "Time ran out with both teams on " + progress.a + " checkpoints";
  const ahead = progress.a > progress.b ? "a" : "b";
  return "Time ran out and " + teamName(ahead) + " led " + progress[ahead] + " to " + progress[otherTeam(ahead)] + " on checkpoints";
}

// How a Hot Apple round ended (#551): the longest total hold, or equal totals.
function holdText({ holdSeconds }) {
  const { a, b } = holdSeconds;
  if (a === b) return "Time ran out with both teams on " + a.toFixed(1) + " seconds of holding the apple";
  const ahead = a > b ? "a" : "b";
  return "Time ran out and " + teamName(ahead) + " held the apple longer, "
    + holdSeconds[ahead].toFixed(1) + " to " + holdSeconds[otherTeam(ahead)].toFixed(1) + " seconds";
}

// Why the round ended, in one sentence (#356). A tied round that trivia decided says so. No cause, no sentence.
function endCauseText(endCause, winner) {
  if (!endCause) return null;
  let reason;
  let tied;
  if (endCause.kind === "headOn") {
    reason = "Both snakes crashed head-on";
    tied = true;
  } else if (endCause.kind === "crash") {
    const crashed = teams.filter(function crashedCB(team) { return endCause.teams[team]; });
    reason = crashed.map(function describeCB(team) { return crashText(team, endCause.teams[team]); }).join(" and ");
    tied = crashed.length === 2;
  } else if (endCause.holdSeconds) {
    reason = holdText(endCause);
    tied = endCause.holdSeconds.a === endCause.holdSeconds.b;
  } else if (endCause.progress) {
    reason = checkpointText(endCause);
    tied = endCause.progress.a === endCause.progress.b;
  } else if (endCause.pickups) {
    reason = pickupText(endCause, winner);
    tied = endCause.pickups.a === endCause.pickups.b;
  } else {
    reason = lengthText(endCause);
    tied = endCause.lengths.a === endCause.lengths.b;
  }
  if (tied && winner) return reason + ", so " + teamName(winner) + " won the trivia tie-break.";
  return reason + ".";
}

function weatherLabel(weather) {
  if (!weather) return "Clear conditions";
  return [
    weather.city, weather.night ? "Night" : "Daylight", weather.wet ? "Rain" : "Dry",
    weather.wind ? "Wind " + weather.wind : "Calm",
  ].join(" · ");
}

function ScoreStrip({ score, roundNumber }) {
  return (
    <div className="results-score">
      <TeamChip team="a">Team A <span className="results-score-number numbers">{score.a}</span></TeamChip>
      <span>Round <strong className="numbers">{roundNumber}</strong></span>
      <TeamChip team="b">Team B <span className="results-score-number numbers">{score.b}</span></TeamChip>
    </div>
  );
}

function RoundOutcome({ result, matchWinner, seconds, nextWeather, onReplay, waitingForPlayers, roomError, replayDisabled, headingRef }) {
  const title = matchWinner ? teamName(matchWinner) + " wins the match!"
    : result.winner ? teamName(result.winner) + " wins the round!" : "Round drawn";
  return (
    <div className="results-winner">
      <div>
        <h1 id="results-title" tabIndex={-1} ref={headingRef}>{title}</h1>
        {result.endCause && <p className="results-cause">{endCauseText(result.endCause, result.winner)}</p>}
        {!result.endCause?.holdSeconds && <p>{appleStat(result.apples)}</p>}
      </div>
      <div className="results-next">
        {waitingForPlayers
          ? <StatusMessage kind="waiting">{waitingForPlayers}</StatusMessage>
          : !matchWinner && <p>Next round in <strong className="numbers" role="timer">{seconds}s</strong></p>}
        {!matchWinner && <p>Next round weather · {weatherLabel(nextWeather)}</p>}
        {roomError && <StatusMessage kind="error">{roomError}</StatusMessage>}
        <button className="button" type="button" onClick={onReplay} disabled={replayDisabled || Boolean(waitingForPlayers)}>
          {matchWinner ? "Start a new match" : "Play another round"}
        </button>
      </div>
    </div>
  );
}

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

export function ResultsView(props) {
  const heading = useRef(null);
  const keyboardTrivia = !props.roomCode && props.pendingTie;
  // Retry disappears as soon as the request starts. Restore focus for shared keyboard input.
  const questionReady = props.triviaStatus === "done";
  useEffect(function focusResultsACB() { heading.current?.focus(); }, [props.pendingTie, questionReady]);

  function steerACB(event, down) {
    const gameKey = props.keyGroups.some(function matchesCB(group) { return group.codes.includes(event.code); });
    if (!gameKey || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (!event.repeat) props.onKeyChange(event.code, down);
  }
  function keyDownACB(event) { steerACB(event, true); }
  function keyUpACB(event) { steerACB(event, false); }

  return (
    <main className="results" aria-labelledby="results-title"
      onKeyDown={keyboardTrivia ? keyDownACB : undefined}
      onKeyUp={keyboardTrivia ? keyUpACB : undefined}
      onBlur={keyboardTrivia ? props.onClearKeys : undefined}>
      <MusicTrack name={props.pendingTie ? "trivia" : "results"} muted={!props.soundOn} />
      <div className="results-tools">
        {(!props.roomCode || !props.summary) && (
          <Link to={props.roomCode ? "/tv" : "/"}>{props.roomCode ? "Back to lobby" : "Back to home"}</Link>
        )}
        <SoundToggle muted={!props.soundOn} onToggle={props.onToggleSound} />
      </div>
      {!props.summary && <ScoreStrip score={props.result.score} roundNumber={props.roundNumber} />}
      {!props.pendingTie && props.result.winner && questionReady && (
        <p className="results-cause" role="status">
          {teamName(props.result.winner)} answered correctly. The answer was {props.triviaQuestion.correctAnswer}.
        </p>
      )}
      {props.summary ? (
        <MatchSummaryView summary={props.summary} rosters={props.teams} roomCode={props.roomCode} waitingForPlayers={props.waitingForPlayers}
          roomError={props.roomError} replayDisabled={props.replayDisabled} onReplay={props.onReplay} headingRef={heading} />
      ) : !props.pendingTie && props.series && !props.matchWinner ? (
        <BetweenRoundsView result={props.result} series={props.series} roundNumber={props.roundNumber} seconds={props.seconds}
          teams={props.teams} readyPlayerIds={props.readyPlayerIds} readyWait={props.readyWait}
          waitingForPlayers={props.waitingForPlayers} roomError={props.roomError} replayDisabled={props.replayDisabled}
          onReplay={props.onReplay} headingRef={heading} />
      ) : !props.pendingTie ? (
        <RoundOutcome result={props.result} matchWinner={props.matchWinner} seconds={props.seconds} nextWeather={props.nextWeather}
          waitingForPlayers={props.waitingForPlayers} roomError={props.roomError} replayDisabled={props.replayDisabled}
          onReplay={props.onReplay} headingRef={heading} />
      ) : (
        <section className="results-trivia" aria-labelledby="results-title">
          <h1 id="results-title" tabIndex={-1} ref={heading}>Trivia tie-break</h1>
          {props.result.endCause && <p className="results-cause">{endCauseText(props.result.endCause, null)}</p>}
          <Trivia {...props} />
          {keyboardTrivia && props.triviaStatus === "done" && (
            <ul className="results-keys" aria-label="Keyboard controls in up, left, down, right order">
              {props.keyGroups.map(function keysCB(group) {
                return <li key={group.player}><strong>{group.player}</strong> {group.keys.join(" ")}</li>;
              })}
            </ul>
          )}
        </section>
      )}
      <Countdown value={props.countdown} />
    </main>
  );
}
