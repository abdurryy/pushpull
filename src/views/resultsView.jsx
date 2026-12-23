// View: shows the TV result, or the trivia tie-break while a tied round waits for an answer.
import { memo, useDeferredValue, useLayoutEffect, useRef } from "react";
import { BetweenRoundsView } from "./betweenRoundsView.jsx";
import { MatchSummaryView } from "./matchSummaryView.jsx";
import { MusicTrack } from "./musicTrack.jsx";
import { RoundWinnerView } from "./roundWinnerView.jsx";
import { ScreenChange } from "./screenChange.jsx";
import { TriviaView } from "./triviaView.jsx";

const teams = ["a", "b"];

function teamName(team) { return "Team " + team.toUpperCase(); }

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

function resultScreen({ pendingTie, summary, series, showsRoundWinner }) {
  if (pendingTie) return "trivia";
  if (summary) return "end";
  return !series || showsRoundWinner ? "winner" : "race";
}

// While the vote or the lobby takes over, the results keep their last look, so they don't show an emptied room.
function keepsLastLookCB(previous, next) { return next.leaving; }

export const ResultsView = memo(function ResultsView(props) {
  const heading = useRef(null);
  const keyboardTrivia = !props.roomCode && props.pendingTie;
  const questionReady = props.triviaStatus === "done";
  const screenName = resultScreen(props);
  // ScreenChange shows the old screen a moment longer, so the focus waits for the new heading too.
  const shownScreen = useDeferredValue(screenName);
  // Every new screen moves the focus to its heading, so a screen reader reads it next. Trivia does it again when the
  // question is ready: Retry disappears as soon as the request starts, and the shared keyboard needs the focus.
  useLayoutEffect(function focusResultsACB() { heading.current?.focus(); }, [shownScreen, questionReady]);

  function steerACB(event, down) {
    const gameKey = props.keyGroups.some(function matchesCB(group) { return group.codes.includes(event.code); });
    if (!gameKey || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (!event.repeat) props.onKeyChange(event.code, down);
  }
  function keyDownACB(event) { steerACB(event, true); }
  function keyUpACB(event) { steerACB(event, false); }

  // A tied round waits for the trivia tie-break, which has its own full screen (#634).
  function renderTrivia() {
    return (
      <main aria-labelledby="trivia-title" onKeyDown={keyboardTrivia ? keyDownACB : undefined}
        onKeyUp={keyboardTrivia ? keyUpACB : undefined} onBlur={keyboardTrivia ? props.onClearKeys : undefined}>
        <MusicTrack name="trivia" muted={!props.soundOn} />
        <TriviaView {...props} keyboard={keyboardTrivia} inRoom={Boolean(props.roomCode)} headingRef={heading}
          causeText={props.result.endCause && endCauseText(props.result.endCause, null)} />
      </main>
    );
  }

  function renderMatchEnd() {
    return (
      <main aria-labelledby="results-title">
        <MusicTrack name="results" muted={!props.soundOn} />
        <MatchSummaryView summary={props.summary} teams={props.teams} vote={props.rematchVote} wait={props.rematchWait}
          blockedReason={props.rematchBlockedReason} starting={props.rematchStarting} ending={props.endingMatch}
          error={props.roomError} canLeave={props.canEndMatch} onRetry={props.onRetryRematch} onBackToLobby={props.onBackToLobby}
          onReplay={props.onReplay} soundOn={props.soundOn} onToggleSound={props.onToggleSound} headingRef={heading} />
      </main>
    );
  }

  // Who won the round and why (#635). Keyboard play shows it until the next round. A phone match shows it
  // for five seconds before the race, unless every phone pressed Ready first and the vote already opened (#639).
  function renderRoundWinner() {
    return (
      <main aria-labelledby="winner-title">
        <MusicTrack name="results" muted={!props.soundOn} />
        <RoundWinnerView result={props.result} snakeLengths={props.snakeLengths} modeId={props.modeId} roundNumber={props.roundNumber}
          correctAnswer={props.result.winner && questionReady ? props.triviaQuestion.correctAnswer : null}
          seconds={props.seconds} waitingForPlayers={props.waitingForPlayers} readyWait={props.readyWait} roomError={props.roomError}
          replayDisabled={props.replayDisabled} onReplay={props.onReplay} inRoom={Boolean(props.roomCode)}
          soundOn={props.soundOn} onToggleSound={props.onToggleSound} headingRef={heading} />
      </main>
    );
  }

  // Then the snake race to the trophy (#633) until every phone is ready, with the trivia answer after a tie-break.
  function renderRace() {
    return (
      <main aria-labelledby="results-title">
        <MusicTrack name="results" muted={!props.soundOn} />
        <BetweenRoundsView result={props.result} series={props.series} roundNumber={props.roundNumber}
          teams={props.teams} readyPlayerIds={props.readyPlayerIds} readyWait={props.readyWait}
          waitingForPlayers={props.waitingForPlayers} roomError={props.roomError} replayDisabled={props.replayDisabled}
          onReplay={props.onReplay} inRoom={Boolean(props.roomCode)}
          correctAnswer={props.result.winner && questionReady ? props.triviaQuestion.correctAnswer : null}
          soundOn={props.soundOn} onToggleSound={props.onToggleSound} headingRef={heading} />
      </main>
    );
  }

  const screens = { trivia: renderTrivia, end: renderMatchEnd, winner: renderRoundWinner, race: renderRace };
  return <ScreenChange name={screenName}>{screens[screenName]()}</ScreenChange>;
}, keepsLastLookCB);
