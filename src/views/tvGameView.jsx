// View: the room game on the TV. During play it shows only a one-row rail on top and the board under it (#137).
import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import { GameBoard } from "./gameBoard.jsx";
import { Countdown } from "./countdown.jsx";
import { ModeIntro } from "./modeIntro.jsx";
import { ModeTransition } from "./modeTransition.jsx";
import { MusicTrack } from "./musicTrack.jsx";
import { SoundCues } from "./soundCues.jsx";
import { SoundToggle } from "./soundToggle.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TeamChip } from "./teamChip.jsx";
import { TvBallotView } from "./tvBallotView.jsx";
import { formatTime } from "./scoreBar.jsx";
import { ScoreCell, scoreState } from "./scoreCell.jsx";
import { modeName } from "./modeCopy.js";
import { appleHoldLabel, boardLabel, heldText, musicFor, outcomeText, teamActionStates, wallText, weatherParts } from "./roundCopy.js";
import "./tvGameView.css";

const WARNING_SECONDS = 10;
// The feed shows the newest few events. Older chips fade, so the eye goes to the newest one first.
const FEED_SIZE = 4;

// Short names for the Lucky Box outcomes, so a feed chip stays one short line ("B · Lucky box: swap").
const luckyVerbs = {
  growth: "growth",
  shrink: "shrink",
  steal: "heist",
  snip: "snip",
  swap: "swap",
  bonusApple: "triple bite",
  freeze: "freeze",
  appleDelivery: "apple delivery",
};

// The words of one feed chip, or null for events the feed leaves out (sounds, round start, teamwork moments).
function feedVerb(event, actions) {
  if (event.outcome === "refill") return "Crate: " + event.label;
  if (event.outcome) return "Lucky box: " + (luckyVerbs[event.outcome] ?? event.outcome);
  if (event.actionId) {
    const action = actions.find(function sameActionCB(candidate) { return candidate.id === event.actionId; });
    if (!action) return null;
    if (event.kind === "action-miss") return action.label + " missed";
    if (event.kind === "action-clash") return action.label + " clash";
    return action.label;
  }
  if (event.kind === "eat") return "Apple";
  if (event.kind === "crash") return "Crash";
  return null;
}

// The newest team events first, each with the team and a short verb.
function feedItems(events, actions) {
  const items = [];
  for (const event of [...events].reverse()) {
    const verb = event.team && feedVerb(event, actions);
    if (verb) items.push({ id: event.id, team: event.team, verb });
    if (items.length === FEED_SIZE) break;
  }
  return items;
}

function renderFeedItemCB(item, index) {
  return (
    <li key={item.id} className={"tv-game-feed-item " + (index === 0 ? "tv-game-feed-new" : "tv-game-feed-old")}>
      <TeamChip team={item.team}>{item.team.toUpperCase()} · {item.verb}</TeamChip>
    </li>
  );
}

// One action slot: its icon and how many charges are left. A used action is crossed out, not only greyed.
function renderChargeCB(slot) {
  const used = slot.state === "spent";
  const waiting = slot.state === "cooldown";
  const label = slot.label + (used ? ", used" : ", " + slot.charges + " left" + (waiting ? ", cooling down" : ""));
  return (
    <li key={slot.id} className={"tv-game-charge" + (used ? " tv-game-charge-used" : "") + (waiting ? " tv-game-charge-waiting" : "")}
      aria-label={label}>
      <span className="icon" translate="no" aria-hidden="true">{slot.icon}</span>
      {slot.charges > 1 && <span className="numbers" aria-hidden="true">{slot.charges}</span>}
    </li>
  );
}

// In Sync (#87): why a team's snake is standing still, in words the room can read.
const stopCopy = {
  "waiting-for-spawn": "Waiting for a clear start.",
  "one-idle": "One player is idle.",
  "different-directions": "Sticks point different ways.",
};

// A lasting action state (#272): its icon and a word or two, beside the team's charges.
function renderActionStateCB(actionState) {
  return (
    <span key={actionState.text} className="tv-game-progress tv-game-action-state">
      <span className="icon" translate="no" aria-hidden="true">{actionState.icon}</span>{actionState.text}
    </span>
  );
}

// Beside the team chip: the score's state. Under it: action charges, race progress, steering stops and lasting actions.
function TeamCell({ team, score, state, slots, progress, heldSeconds, stopped, actionStates }) {
  return (
    <div className={"tv-game-team tv-game-team-" + team}>
      <div className="tv-game-team-name">
        <div className="tv-game-team-title">
          <TeamChip team={team} />
          {state && <span>{state}</span>}
        </div>
        <div className="tv-game-team-detail">
          {slots?.length > 0 && <ul className="tv-game-charges" aria-label={"Team " + team.toUpperCase() + " actions"}>{slots.map(renderChargeCB)}</ul>}
          {progress && <span key={progress} className="tv-game-progress numbers">{progress}</span>}
          {/* No key: the total changes every tick, so it shouldn't pop. */}
          {heldSeconds !== undefined && <span className="tv-game-progress numbers">{heldText(heldSeconds)}</span>}
          {stopped && <span className="tv-game-progress" role="status">{stopped}</span>}
          {actionStates?.map(renderActionStateCB)}
        </div>
      </div>
      <ScoreCell team={team} score={score} />
    </div>
  );
}

function raceProgress(props, team) {
  const counts = props.checkpointProgress ?? props.pickups;
  const goal = props.checkpointGoal ?? props.pickupGoal;
  if (!counts || !goal) return null;
  return counts[team] + " of " + goal + (props.checkpointProgress ? " checkpoints" : " apples");
}

function nameForSeat(players, team, seat) {
  return players?.[team]?.[seat]?.name || "Player " + (seat + 1);
}

function boardFlipCues(cue, players) {
  return Object.entries(cue ?? {}).flatMap(function labelCB([team, { activeSeat, warningSeat, warningSeconds }]) {
    const seat = warningSeat ?? activeSeat;
    if (seat === null) return [];
    const characters = Array.from(nameForSeat(players, team, seat));
    const name = characters.length > 12 ? characters.slice(0, 11).join("") + "…" : characters.join("");
    const text = "↔↕ " + name + (warningSeat === null ? " reversed" : " in " + warningSeconds + "s");
    return [{ team, text }];
  });
}

function SwitcherooStatus({ cue, players }) {
  return (
    <div className="tv-game-flips">
      {Object.entries(cue).map(function teamCueCB([team, { activeSeat, warningSeat, warningSeconds }]) {
        return (
          <div key={team} className={"tv-game-flip tv-game-flip-" + team}
            role="group" aria-label={"Team " + team.toUpperCase() + " Switcheroo"}>
            <span className="tv-game-flip-active">
              {activeSeat === null ? "Normal steering" : (
                <><span className="tv-game-flipped-name">{nameForSeat(players, team, activeSeat)}</span> · all directions reversed</>
              )}
            </span>
            {warningSeat !== null && (
              <span className="tv-game-flip-warning">
                <span className="tv-game-flipped-name">{nameForSeat(players, team, warningSeat)}</span> flips in <span className="numbers">{warningSeconds}s</span> ↔↕
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function roundText(roundNumber, bestOf) {
  if (!roundNumber) return null;
  return bestOf && roundNumber <= bestOf ? "Round " + roundNumber + " of " + bestOf : "Round " + roundNumber;
}

// Weather is only named when it changes play. Clear weather changes nothing, so the rail leaves it out.
function playWeather(weather) {
  if (!weather?.wet && !weather?.wind && !weather?.night) return [];
  return weatherParts(weather);
}

function renderConditionCB(part) {
  return (
    <span key={part.icon} className="tv-game-condition">
      <span className="icon" translate="no" aria-hidden="true">{part.icon}</span>{part.text}
    </span>
  );
}

export function TvGameView(props) {
  const { onExit, playing, round } = props;

  // Leaving the board ends the room round on this screen, like the keyboard board does.
  useEffect(function leaveOnUnmountACB() {
    return function cleanUpACB() { onExit(); };
  }, [onExit]);

  if (props.interrupted && !props.reconnecting) return <Navigate to="/tv" replace />;

  const score = round?.score || props.interruptedScore || { a: 0, b: 0 };
  const holdLabel = appleHoldLabel(props.appleHold);
  const seconds = props.interrupted ? null : props.seconds;
  const warning = seconds !== null && seconds <= WARNING_SECONDS && playing && !props.matchPaused;
  const feed = playing ? feedItems(props.events, props.modeActions) : [];

  if (props.ballot && !props.reconnecting) {
    return (
      <TvBallotView ballot={props.ballot} error={props.roomError}>
        <MusicTrack name={musicFor(playing, round)} muted={!props.soundOn} />
      </TvBallotView>
    );
  }

  // What the room needs to read now, in the feed's place: a problem, the vote, or how to start.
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
  const walls = wallText(round, props.tickMs);
  const conditions = playing ? playWeather(props.weather).map(renderConditionCB) : [];

  const board = (
    <main className="tv-game">
      <MusicTrack name={musicFor(playing, round)} intensity={playing && props.seconds <= WARNING_SECONDS ? 1 : 0} muted={!props.soundOn} />
      <h1 className="visually-hidden">{modeName(props.modeId)}</h1>
      <header className="tv-game-rail">
        <TeamCell team="a" score={score.a} state={scoreState(score, "a", props.winsNeeded)} slots={props.actionSlots?.a} progress={raceProgress(props, "a")}
          heldSeconds={props.appleHold?.seconds.a}
          stopped={playing && stopCopy[props.teamStopReasons?.a]}
          actionStates={playing ? teamActionStates(round, props.switcherooCue, "a") : []} />
        <div className="tv-game-news">
          {message ?? (feed.length > 0 && <ol className="tv-game-feed" aria-label="Latest events">{feed.map(renderFeedItemCB)}</ol>)}
        </div>
        <div className="tv-game-clock">
          <span className="tv-game-round">{roundText(props.roundNumber, props.bestOf) ?? modeName(props.modeId)}</span>
          {seconds !== null && (
            <span key={warning ? seconds : "calm"} className={"tv-game-timer numbers" + (warning ? " tv-game-warning" : "")}
              role="timer">
              {formatTime(seconds)}
            </span>
          )}
        </div>
        <div className="tv-game-conditions">
          {conditions}
          {walls && <span className="tv-game-condition tv-game-walls" role={round.wallWarning ? "timer" : undefined}>{walls}</span>}
        </div>
        <TeamCell team="b" score={score.b} state={scoreState(score, "b", props.winsNeeded)} slots={props.actionSlots?.b} progress={raceProgress(props, "b")}
          heldSeconds={props.appleHold?.seconds.b}
          stopped={playing && stopCopy[props.teamStopReasons?.b]}
          actionStates={playing ? teamActionStates(round, props.switcherooCue, "b") : []} />
        <div className="tv-game-controls">
          {props.canPause && (
            <button type="button" className={props.matchPaused ? "button" : "button button-secondary"}
              disabled={Boolean(props.pauseRequest)} aria-busy={Boolean(props.pauseRequest)}
              onClick={props.matchPaused ? props.onResume : props.onPause}>
              {props.matchPaused ? "Resume match" : "Pause match"}
            </button>
          )}
          <SoundToggle muted={!props.soundOn} onToggle={props.onToggleSound} />
        </div>
        {playing && props.switcherooCue && <SwitcherooStatus cue={props.switcherooCue} players={props.teams} />}
      </header>
      {/* The space the board may fill: the board takes the largest size of its shape that fits (tvGameView.css). */}
      <div className="tv-game-board-space" style={{ "--board-columns": props.columns, "--board-rows": props.rows }}>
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
            weather={playing ? props.weather : null}
            safeArea={round?.safeArea}
            nextSafeArea={round?.wallWarning?.area}
            tickMs={props.tickMs}
            label={[boardLabel(props.snakes, props.box), holdLabel].filter(Boolean).join(". ")}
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
          {round?.outcome && <p className="tv-game-overlay tv-game-outcome" role="status">{outcomeText(round.outcome)}</p>}
          {props.matchPaused && !props.reconnecting ? (
            <div className="tv-game-overlay tv-game-pause">
              <StatusMessage kind="waiting">
                {props.pauseRequest === "paused" ? "Pausing match…" :
                  props.pauseRequest === "playing" ? "Resuming match…" : "Match paused"}
              </StatusMessage>
            </div>
          ) : <Countdown value={props.countdown} />}
        </div>
      </div>
    </main>
  );
  return (
    <>
      <SoundCues cues={props.events} />
      {props.results || board}
    </>
  );
}
