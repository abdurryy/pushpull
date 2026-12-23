// View: shows the local or room game board for the current mode, keyboard controls, and round results.
import { Fragment, memo, useEffect, useRef } from "react";
import { Link, Navigate } from "react-router-dom";
import { PushMark } from "./pushMark.jsx";
import { GameBoard } from "./gameBoard.jsx";
import { Countdown } from "./countdown.jsx";
import { LuckyBoxNotice } from "./luckyBoxNotice.jsx";
import { ModeIntro } from "./modeIntro.jsx";
import { ModeTransition } from "./modeTransition.jsx";
import { modeName } from "./modeCopy.js";
import { SoundCues } from "./soundCues.jsx";
import { MusicTrack } from "./musicTrack.jsx";
import { SoundToggle } from "./soundToggle.jsx";
import { ScoreBar } from "./scoreBar.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TeamChip } from "./teamChip.jsx";
import { TeamRoster } from "./teamRoster.jsx";
import { appleHoldLabel, appleTargetLabel, boardLabel, musicFor, outcomeText, wallText, weatherParts } from "./roundCopy.js";
import { formatWeatherPlace, WeatherPlaceResults } from "./weatherPlaceResults.jsx";
import "./demoView.css";

// The space before each part keeps the words apart when a screen reader reads the title.
function renderWeatherPartCB(part) {
  return (
    <Fragment key={part.icon}>
      {" "}
      <span className="demo-weather-part">
        <span className="icon" translate="no" aria-hidden="true">{part.icon}</span>{part.text}
      </span>
    </Fragment>
  );
}

// The middle of the TV score bar: which round this is, or that the round ended early, and the weather while playing.
function roomScoreTitle(interrupted, roundNumber, playing, weather, modeId, walls) {
  if (interrupted) return modeName(modeId) + " · Round ended";
  if (roundNumber === 0) return modeName(modeId);
  return (
    <>
      {modeName(modeId)} · Round {roundNumber}
      {playing && (walls ?? weatherParts(weather).map(renderWeatherPartCB))}
    </>
  );
}

// Why a team's snake stopped, in words the room can read: each teammate and the way they push.
// A long name is shortened on its own, so the direction after it always shows.
const stopCopy = {
  "waiting-for-spawn": "Waiting for a clear start.",
  "one-idle": "One player is idle.",
  "different-directions": "Sticks point different ways.",
};

function renderStopMarker(team, stopped, players, directions, reason) {
  function renderPushCB(player, index) {
    return (
      <span key={player.id} className="demo-stop-push">
        <span className="demo-stop-name">{player.name}</span> {directions[index]}{index < players.length - 1 && ","}
      </span>
    );
  }
  // Always rendered, only hidden, so its space stays reserved and the board never jumps.
  return (
    <p className={"demo-stop demo-stop-" + team + (stopped ? "" : " demo-stop-idle")}>
      <TeamChip team={team} /> <span>{stopCopy[reason] ?? "stopped:"}</span> {!reason && players.map(renderPushCB)}
    </p>
  );
}

function SwitcherooStatus({ cue, players }) {
  function describeSeat(team, seat) {
    return players?.[team]?.[seat]?.name || "Player " + (seat + 1);
  }
  return (
    <div className="demo-flips" role="status">
      {Object.entries(cue).map(function teamCueCB([team, { activeSeat, warningSeat, warningSeconds }]) {
        return (
          <div key={team} className={"demo-flip demo-flip-" + team}>
            <TeamChip team={team} />
            <div className="demo-flip-text">
              <p>{activeSeat === null ? "Normal steering" : describeSeat(team, activeSeat) + " · all directions reversed"}</p>
              {warningSeat !== null && (
                <p className="demo-flip-warning">{describeSeat(team, warningSeat)} flips in {warningSeconds}s ↔↕</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// The wall timer in the score bar's title. While the walls are about to close it counts down as a timer.
function wallTimer(round, tickMs) {
  const text = wallText(round, tickMs);
  if (!text) return null;
  return <span className="demo-weather-part" role={round.wallWarning ? "timer" : undefined}>{text}</span>;
}

// The parts below change seldom or never during a round. memo() skips re-rendering them on each game tick and
// key press while their props stay the same, which keeps every tick short on a slow screen (#502).

// The score bar changes once a second, the Lucky Box notice when a box opens or moves.
const MemoScoreBar = memo(ScoreBar);
const MemoLuckyBoxNotice = memo(LuckyBoxNotice);

const KeyboardGuide = memo(function KeyboardGuide({ keyGroups, actions, actionKeyLabels, showActionKeys }) {
  return (
    <section className="demo-keys" aria-labelledby="demo-keys-title">
      <h2 id="demo-keys-title">Keyboard controls</h2>
      <p>Match your teammate’s direction on the board. Key order: ↑ ← ↓ →.</p>
      {showActionKeys && (
        <p>Action keys for A1, A2, B1 and B2: {actions.map(function actionKeysCB(action, slot) {
          return <Fragment key={action.id}>{slot > 0 && ". "}{action.label}: {actionKeyLabels[slot].join(", ")}</Fragment>;
        })}.</p>
      )}
      <ul>
        {keyGroups.map(function renderKeysCB(group) {
          return (
            <li key={group.player}>
              <strong>Player {group.player}</strong>
              <span>{group.keys.map(function keyCB(key) { return <kbd key={key}>{key}</kbd>; })}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
});

const WeatherOptions = memo(function WeatherOptions(props) {
  function cityChangeACB(event) { props.onCityChange(event.target.value); }
  function searchACB(event) {
    event.preventDefault();
    props.onSearch();
  }
  return (
    <details className="demo-weather-options">
      <summary>Weather settings</summary>
      <form className="demo-weather" onSubmit={searchACB}>
        <label htmlFor="demo-city">Weather city (optional)</label>
        <div className="demo-weather-form">
          <input id="demo-city" value={props.cityQuery} onChange={cityChangeACB} />
          <button className="button button-secondary" type="submit"
            disabled={!props.cityQuery.trim() || props.placeStatus === "loading"} aria-busy={props.placeStatus === "loading"}>Check weather</button>
        </div>
        <WeatherPlaceResults searchStatus={props.placeStatus} places={props.places}
          requiresSelection={props.requiresSelection} selectedId={props.selectedPlaceId} forecastStatus={props.forecastStatus}
          onSearch={props.onSearch} onChoosePlace={props.onChoosePlace}>
          {props.place && <p role="status">{formatWeatherPlace(props.place)} weather is ready for the next round.</p>}
        </WeatherPlaceResults>
      </form>
    </details>
  );
});

// A router Link costs more to re-render than the rest of the page, so the links sit in their own memo part.
const DemoLinks = memo(function DemoLinks() {
  return (
    <nav className="demo-links" aria-label="Demo navigation">
      <Link to="/">Back to home</Link>
      <Link to="/components">Test components and sound</Link>
    </nav>
  );
});

const RoomRosters = memo(function RoomRosters({ teams }) {
  return (
    <>
      <TeamRoster team="a" players={teams.a} />
      <TeamRoster team="b" players={teams.b} />
    </>
  );
});

export function DemoView(props) {
  const arena = useRef(null);
  const { onClearKeys, onExit, playing } = props;

  useEffect(function watchFocusACB() {
    function pageHiddenACB() {
      if (document.hidden) onClearKeys();
    }
    window.addEventListener("blur", onClearKeys);
    document.addEventListener("visibilitychange", pageHiddenACB);
    return function cleanUpACB() {
      window.removeEventListener("blur", onClearKeys);
      document.removeEventListener("visibilitychange", pageHiddenACB);
      onExit();
    };
  }, [onClearKeys, onExit]);

  const start = useRef(null);
  const roomMode = Boolean(props.roomCode);
  useEffect(function focusRoundACB() {
    if (playing && !roomMode) arena.current?.focus();
    if (props.round?.outcome) start.current?.focus();
  }, [playing, roomMode, props.round?.outcome]);

  function handleKeyACB(event, down) {
    const isActionKey = !roomMode && props.actionKeys.includes(event.code);
    const isGameKey = isActionKey
      || props.keyGroups.some(function hasKeyCB(group) { return group.codes.includes(event.code); });
    if (!playing || !isGameKey) return;
    if (down && (event.altKey || event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    if (!down || !event.repeat) props.onKeyChange(event.code, down);
  }

  // Clicking the sound button takes focus away from the board. During a round, give it back so the keys keep steering.
  function toggleSoundACB() {
    props.onToggleSound();
    if (playing && !roomMode) arena.current?.focus();
  }

  function keyDownACB(event) { handleKeyACB(event, true); }
  function keyUpACB(event) { handleKeyACB(event, false); }
  function choosePracticeModeACB(event) { props.onChoosePracticeMode(event.target.value); }

  const { round, roundNumber, seconds, weather, teamStopReasons } = props;
  const score = round?.score || props.interruptedScore || { a: 0, b: 0 };
  const holdLabel = appleHoldLabel(props.appleHold);
  if (props.interrupted && !props.reconnecting) return <Navigate to="/tv" replace />;
  const walls = wallTimer(round, props.tickMs);
  const choosingPracticeMode = Boolean(props.onChoosePracticeMode && !playing);
  const practiceModePicker = choosingPracticeMode && (
    <label className="demo-practice-mode">
      Game mode
      <select value={props.modeId} onChange={choosePracticeModeACB}>
        {props.practiceModes.map(function practiceOptionCB(mode) {
          return <option key={mode.id} value={mode.id}>{mode.label}</option>;
        })}
      </select>
    </label>
  );
  const gameBoard = (
    <main className={roomMode ? "demo demo-room" : "demo demo-local"}>
      <MusicTrack name={musicFor(playing, round)} intensity={playing && seconds <= 10 ? 1 : 0} muted={!props.soundOn} />
      <div className="demo-intro">
        <header className="demo-header">
          {roomMode && <nav className="demo-links" aria-label="Demo navigation"><Link to="/tv">Back to lobby</Link></nav>}
          <h1>{choosingPracticeMode ? "Keyboard practice" : modeName(props.modeId)}</h1>
          {choosingPracticeMode && <p>Share one keyboard to practise any mode. Start a round and use the key guide below to steer.</p>}
          {/* The rules card explains the mode before play. During the round, the goal stays here (#104). */}
          {(roomMode || playing) && (
            <p>
              {roomMode && <>Room <strong className="numbers">{props.roomCode}</strong></>}
              {roomMode && playing && " · "}
              {playing && props.goal}
            </p>
          )}
        </header>
        {practiceModePicker}
        <div className="demo-actions">
          {playing ? (
            <p key={roundNumber} className="demo-round" role="status">
              <PushMark variant="game-start" /> Round {roundNumber}
            </p>
          ) : !props.interrupted && (
            <button ref={start} className="button" type="button" onClick={props.onStart} disabled={!props.canStart}>
              {round ? "Play another round" : "Start round"}
            </button>
          )}
          {playing && !roomMode && !teamStopReasons && (props.teamACancelled || props.teamBCancelled) && (
            <span>{props.teamACancelled && "Team A stopped. "}{props.teamBCancelled && "Team B stopped."}</span>
          )}
          <SoundToggle muted={!props.soundOn} onToggle={toggleSoundACB} />
        </div>
        {props.reconnecting && !props.interrupted && <StatusMessage kind="waiting">Reconnecting to the room…</StatusMessage>}
        {props.roomError && <StatusMessage kind="error">{props.roomError}</StatusMessage>}
        {props.voteStatus && <StatusMessage kind="waiting">{props.voteStatus}</StatusMessage>}
        {roomMode && !playing && !props.canStart && !props.reconnecting && !props.voteStatus && (
          <StatusMessage kind="empty">Two players on each team can start the round.</StatusMessage>
        )}
      </div>
      <div className="demo-playfield">
        <MemoScoreBar
          scoreA={score.a}
          scoreB={score.b}
          title={roomMode ? roomScoreTitle(props.interrupted, roundNumber, playing, weather, props.modeId, walls) : walls}
          secondsLeft={props.interrupted ? null : seconds}
          pickups={props.pickups}
          pickupGoal={props.pickupGoal}
          checkpointProgress={props.checkpointProgress}
          checkpointGoal={props.checkpointGoal}
          holdSeconds={props.appleHold?.seconds}
          status={[holdLabel, appleTargetLabel(props.appleHold)].filter(Boolean).join(" · ")}
          winsNeeded={props.winsNeeded}
        />
        {props.crate && !props.interrupted && (roomMode || playing) && (
          <MemoLuckyBoxNotice event={props.luckyResult} box={playing && props.box} playing={playing} refill={props.crate === "refill"} />
        )}
        {/* The space the board may fill: on a TV the board takes the largest size that fits it (demoView.css). */}
        <div className={"demo-board-space" + (playing && props.switcherooCue ? " demo-board-space-flips" : "")} style={{ "--board-columns": props.columns, "--board-rows": props.rows }}>
          <div className="demo-arena" ref={arena} tabIndex={!roomMode && playing ? 0 : -1}
            aria-label={roomMode ? undefined : "Game board keyboard controls"}
            onKeyDown={roomMode ? undefined : keyDownACB} onKeyUp={roomMode ? undefined : keyUpACB}
            onBlur={roomMode ? undefined : onClearKeys}>
            <GameBoard
              columns={props.columns}
              rows={props.rows}
              snakes={props.snakes}
              apples={props.apples}
              appleHold={props.appleHold}
              checkpoints={props.checkpoints}
              box={props.box}
              effects={props.events}
              inputs={playing ? props.inputs : {}}
              weather={playing ? weather : null}
              weatherCues={playing ? props.weatherCues : null}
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
              <div className="demo-overlay">
                <StatusMessage kind="waiting">
                  The TV lost its connection. The round ended without a point. Reconnecting…
                </StatusMessage>
              </div>
            )}
            {/* The words wait for the crash pause, so they never hide the crash (#664). */}
            {round?.outcome && !props.crashPaused && <p className="demo-overlay" role="status">{outcomeText(round.outcome)}</p>}
            <Countdown value={props.countdown} />
            {playing && props.switcherooCue && <SwitcherooStatus cue={props.switcherooCue} players={props.teams} />}
          </div>
        </div>
        {(teamStopReasons || (roomMode && !props.switcherooCue)) && (
          <div className="demo-stops" role={teamStopReasons ? "status" : undefined}>
            {renderStopMarker("a", playing && (teamStopReasons ? teamStopReasons.a : props.teamACancelled),
              props.teams?.a ?? [], props.inputs.a, teamStopReasons?.a)}
            {renderStopMarker("b", playing && (teamStopReasons ? teamStopReasons.b : props.teamBCancelled),
              props.teams?.b ?? [], props.inputs.b, teamStopReasons?.b)}
          </div>
        )}
        {playing && weather && !roomMode && (
          <p className="demo-weather-summary">
            {weather.city} · {weather.night ? "Night" : "Daylight"}
            {weather.wet ? " · Rain" : " · Dry"}
            {weather.wind ? " · Wind: apples drift " + weather.wind : " · Calm"}
          </p>
        )}
      </div>
      <div className="demo-guide">
        {roomMode ? <RoomRosters teams={props.teams} /> : (
          <KeyboardGuide keyGroups={props.keyGroups} actions={props.modeActions} actionKeyLabels={props.actionKeyLabels}
            showActionKeys={Boolean(props.checkpointGoal || props.idleDropTicks)} />
        )}
        {!roomMode && !playing && (
          <WeatherOptions cityQuery={props.cityQuery} placeStatus={props.weatherPlaceStatus} places={props.weatherPlaces}
            requiresSelection={props.weatherPlaceRequiresSelection} selectedPlaceId={props.selectedWeatherPlaceId}
            forecastStatus={props.weatherStatus} place={props.weatherPlace}
            onCityChange={props.onCityChange} onSearch={props.onSearch} onChoosePlace={props.onChoosePlace} />
        )}
        {!roomMode && <DemoLinks />}
      </div>
    </main>
  );
  return (
    <>
      <SoundCues cues={props.events} />
      {props.results || gameBoard}
    </>
  );
}
