// View: the room game on the TV. The board fills the screen, and the scoreboard, the event pill and Pause float on it (#616).
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { GameBoard } from "./gameBoard.jsx";
import { Countdown } from "./countdown.jsx";
import { EventPill } from "./eventPill.jsx";
import { ModeIntro } from "./modeIntro.jsx";
import { ModeTransition } from "./modeTransition.jsx";
import { MusicTrack } from "./musicTrack.jsx";
import { NextModeSound, SoundCues } from "./soundCues.jsx";
import { SoundToggle } from "./soundToggle.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TvBallotView } from "./tvBallotView.jsx";
import { TvScoreboard } from "./tvScoreboard.jsx";
import { scoreState } from "./scoreCell.jsx";
import { modeName } from "./modeCopy.js";
import { overlayPlace, visibleCells } from "./overlayPlace.js";
import { appleHoldLabel, appleTargetLabel, boardLabel, heldText, musicFor, outcomeText, wallText, weatherParts } from "./roundCopy.js";
import { ScreenChange, Stays } from "./screenChange.jsx";
import "./tvGameView.css";

const WARNING_SECONDS = 10;
// The longest coin or flames, after an ability (400 ms) and with a little room, are over by now.
const SCORE_EFFECT_MS = 1000;
// The columns and row each floating control covers, with room for its widest text.
const SCOREBOARD_AREA = { left: 2, right: 13, row: 0 };
const CONTROLS_AREA = { left: 14, right: 15, row: 0 };
const NEWS_AREA = { left: 5, right: 10, row: 1 };

function raceProgress(props, team) {
  const counts = props.checkpointProgress ?? props.pickups;
  const goal = props.checkpointGoal ?? props.pickupGoal;
  if (!counts || !goal) return null;
  return counts[team] + " of " + goal + (props.checkpointProgress ? " checkpoints" : " apples");
}

function nameForSeat(players, team, seat) {
  const characters = Array.from(players?.[team]?.[seat]?.name || "Player " + (seat + 1));
  return characters.length > 12 ? characters.slice(0, 11).join("") + "…" : characters.join("");
}

function boardFlipCues(cue, players) {
  return Object.entries(cue ?? {}).flatMap(function labelCB([team, { activeSeat, warningSeat, warningSeconds }]) {
    const seat = warningSeat ?? activeSeat;
    if (seat === null) return [];
    const text = "↔↕ " + nameForSeat(players, team, seat) + (warningSeat === null ? " reversed" : " in " + warningSeconds + "s");
    return [{ team, text }];
  });
}

// Switcheroo: whose steering is reversed, or who is next. The warning comes first, because it is what to prepare for.
function flipText(props, team) {
  const { activeSeat, warningSeat, warningSeconds } = props.switcherooCue[team];
  if (warningSeat !== null) return nameForSeat(props.teams, team, warningSeat) + " flips in " + warningSeconds + "s";
  return activeSeat === null ? "Normal steering" : nameForSeat(props.teams, team, activeSeat) + " · reversed";
}

// The one line under a team's side of the scoreboard: the match state between rounds, the mode's own count during play.
function teamStatus(props, score, team) {
  if (!props.playing) return scoreState(score, team, props.winsNeeded);
  // A team without a snake on the board needs to know why before anything the mode counts.
  if (props.teamStopReasons?.[team] === "waiting-for-spawn") return <span role="status">Waiting for a clear start.</span>;
  if (props.switcherooCue) {
    return <span role="group" aria-label={"Team " + team.toUpperCase() + " Switcheroo"}>{flipText(props, team)}</span>;
  }
  // Closing Walls: the countdown stands on both sides, so the pill stays free for the calls made during it.
  if (props.round.wallWarning) return <span className="numbers">{wallText(props.round, props.tickMs)}</span>;
  if (props.appleHold) {
    const { seconds, team: carrier, lastDrop } = props.appleHold;
    const target = (carrier ?? lastDrop?.team) === team ? appleTargetLabel(props.appleHold) : null;
    return <span className="numbers">{heldText(seconds[team])}{target && " · " + target}</span>;
  }
  return raceProgress(props, team);
}

function roundText(roundNumber, bestOf) {
  if (!roundNumber) return null;
  return bestOf && roundNumber <= bestOf ? "Round " + roundNumber + " of " + bestOf : "Round " + roundNumber;
}

function readySlotCB(action) {
  return { ...action, charges: action.charges ?? 1, state: "ready" };
}

// Before the round starts there are no charges yet, so the mode's actions show as ready and the bar keeps its size.
function scoreboardSlots(props) {
  if (props.actionSlots) return props.actionSlots;
  const ready = props.playing ? [] : props.modeActions.map(readySlotCB);
  return { a: ready, b: ready };
}

// The events without the coins and flames that have finished, so the scoreboard can go back to its place.
// Which ones are over is UI-only state, like in EventPill. The fifth pickup stays, because the round ends with it.
function useCurrentEvents(events) {
  function isShortCB({ kind }) { return kind === "checkpoint" || kind === "grab"; }
  const newestId = events.findLast(isShortCB)?.id ?? 0;
  const [clearedId, setClearedId] = useState(newestId);

  useEffect(function clearLaterACB() {
    const timer = setTimeout(function clearACB() { setClearedId(newestId); }, SCORE_EFFECT_MS);
    return function stopACB() { clearTimeout(timer); };
  }, [newestId]);

  return events.filter(function isCurrentCB(event) { return !isShortCB(event) || event.id > clearedId; });
}

export function TvGameView(props) {
  const { onExit, playing, round } = props;
  const currentEvents = useCurrentEvents(props.events);

  // Leaving the board ends the room round on this screen, like the keyboard board does.
  useEffect(function leaveOnUnmountACB() {
    return function cleanUpACB() { onExit(); };
  }, [onExit]);

  if (props.interrupted && !props.reconnecting) return <Navigate to="/tv" replace />;

  const score = round?.score || props.interruptedScore || { a: 0, b: 0 };
  const holdLabel = appleHoldLabel(props.appleHold);
  const seconds = props.interrupted ? null : props.seconds;
  const warning = seconds !== null && seconds <= WARNING_SECONDS && playing && !props.matchPaused;

  // One sound button for the board and the vote.
  const soundToggle = <SoundToggle muted={!props.soundOn} onToggle={props.onToggleSound} />;

  // The shared vote and the winning mode take the board's place on the whole TV.
  function renderBallot() {
    return (
      <TvBallotView ballot={props.ballot} error={props.roomError} soundToggle={soundToggle} teams={props.teams}>
        <MusicTrack name={musicFor(playing, round)} muted={!props.soundOn} />
      </TvBallotView>
    );
  }

  // What the room needs to read now, in the event pill's place: a problem, the vote, or how to start.
  function renderMessage() {
    if (props.reconnecting && !props.interrupted) return <StatusMessage kind="waiting">Reconnecting to the room…</StatusMessage>;
    if (props.roomError) return <StatusMessage kind="error">{props.roomError}</StatusMessage>;
    if (props.voteStatus) return <StatusMessage kind="waiting">{props.voteStatus}</StatusMessage>;
    if (props.roundResumed) return <StatusMessage kind="success">Ready to steer.</StatusMessage>;
    if (playing || round || props.interrupted || props.revealKey) return null;
    // Rounds normally start from the TV lobby. A TV board opened directly before any round can still start one;
    // the button is gone as soon as the vote opens, so it never shows during play.
    return props.canStart
      ? <button className="button" type="button" onClick={props.onStart}>Start round</button>
      : <StatusMessage kind="empty">Two players on each team can start the round.</StatusMessage>;
  }

  const message = renderMessage();
  // During the end pause the board is still up, so the scoreboard keeps clear of what ended the round.
  const cells = playing || props.endPaused ? visibleCells({ ...props, events: currentEvents }) : [];
  function placeOf(area) { return " tv-game-at-" + overlayPlace(cells, area, props.rows); }

  function renderNews() {
    if (message) return message;
    return playing && <EventPill events={props.events} actions={props.modeActions} />;
  }

  // During play only Pause floats on the board. The sound button comes with the pause and between rounds.
  const showSound = !playing || props.matchPaused || !props.canPause;

  const board = (
    <Stays name="main">
      <main className="tv-game" style={{ "--board-columns": props.columns, "--board-rows": props.rows }}>
        <MusicTrack name={musicFor(playing, round)} intensity={playing && props.seconds <= WARNING_SECONDS ? 1 : 0} muted={!props.soundOn} />
        <h1 className="visually-hidden">{modeName(props.modeId)}</h1>
        {/* The board of the Next mode screen grows into this one. */}
        <Stays name={"mode-" + props.modeId}>
          <div className="tv-game-arena">
            <GameBoard
              columns={props.columns}
              rows={props.rows}
              snakes={props.snakes}
              apples={props.apples}
              appleHold={props.appleHold}
              checkpoints={props.checkpoints}
              box={props.box}
              effects={props.events}
              flipCues={playing ? boardFlipCues(props.switcherooCue, props.teams) : undefined}
              inputs={playing ? props.inputs : {}}
              inputPlayers={props.teams}
              abilities={playing ? props.actionSlots : null}
              weather={playing ? props.weather : null}
              weatherCues={playing ? props.weatherCues : null}
              safeArea={round?.safeArea}
              nextSafeArea={round?.wallWarning?.area}
              tickMs={props.tickMs}
              label={[boardLabel(props.snakes, props.box), holdLabel, wallText(round, props.tickMs)].filter(Boolean).join(". ")}
            />
            {!playing && !round?.outcome && !props.interrupted && (
              <ModeIntro goal={props.goal} rule={props.rule} actions={props.modeActions}>
                {/* The next mode's name holds the middle until a countdown number takes its place (#124). */}
                {props.revealKey && !props.countdown && <ModeTransition key={props.revealKey} modeId={props.modeId} />}
              </ModeIntro>
            )}
            {props.interrupted && (
              <div className="tv-game-overlay">
                <StatusMessage kind="waiting">
                  The TV lost its connection. The round ended without a point. Reconnecting…
                </StatusMessage>
              </div>
            )}
            {/* The words wait for the pause, so they never hide the crash (#664) or the fifth pickup (#669). */}
            {round?.outcome && !props.endPaused && <p className="tv-game-overlay tv-game-outcome" role="status">{outcomeText(round.outcome)}</p>}
            {props.matchPaused && !props.reconnecting ? (
              <div className="tv-game-overlay tv-game-pause">
                <StatusMessage kind="waiting">
                  {props.pauseRequest === "paused" ? "Pausing match…" :
                    props.pauseRequest === "playing" ? "Resuming match…" : "Match paused"}
                </StatusMessage>
              </div>
            ) : <Countdown value={props.countdown} />}
          </div>
        </Stays>
        <header>
          <div className={"tv-game-float tv-game-score" + placeOf(SCOREBOARD_AREA)}>
            <TvScoreboard
              score={score}
              slots={scoreboardSlots(props)}
              refill={props.events.findLast(event => event.outcome === "refill")}
              status={{ a: teamStatus(props, score, "a"), b: teamStatus(props, score, "b") }}
              title={roundText(props.roundNumber, props.bestOf) ?? modeName(props.modeId)}
              weather={playing ? weatherParts(props.weather).map(part => part.text).join(" · ") : null}
              seconds={seconds}
              warning={warning}
            />
          </div>
          <div className={"tv-game-float tv-game-news" + placeOf(NEWS_AREA)}>{renderNews()}</div>
          <div className={"tv-game-float tv-game-controls" + placeOf(CONTROLS_AREA)}>
            {props.canPause && (
              <button type="button" className="button"
                aria-label={props.matchPaused ? "Resume match" : "Pause match"}
                disabled={Boolean(props.pauseRequest)} aria-busy={Boolean(props.pauseRequest)}
                onClick={props.matchPaused ? props.onResume : props.onPause}>
                <span className="icon" translate="no" aria-hidden="true">{props.matchPaused ? "play_arrow" : "pause"}</span>
                {props.matchPaused ? "Resume" : "Pause"}
              </button>
            )}
            {showSound && soundToggle}
          </div>
        </header>
      </main>
    </Stays>
  );
  let screen = { name: "board", content: board };
  if (props.results) screen = { name: "results", content: props.results };
  if (props.ballot && !props.reconnecting) screen = { name: "ballot", content: renderBallot() };

  return (
    <>
      <NextModeSound ballot={props.ballot} />
      <SoundCues cues={props.events} />
      <ScreenChange name={screen.name} instant={props.reconnecting}>{screen.content}</ScreenChange>
    </>
  );
}
