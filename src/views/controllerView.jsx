// View: a landscape controller with drag or button steering and independent action touch zones.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ControllerActions } from "./controllerActions.jsx";
import { ControllerHead } from "./controllerHead.jsx";
import { ControllerMessage } from "./controllerMessage.jsx";
import { CountdownRing } from "./countdownRing.jsx";
import { RoundPointsCard } from "./roundPointsCard.jsx";
import { ScreenChange, Stays, StaysFace } from "./screenChange.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TeamChip } from "./teamChip.jsx";
import { ControllerChoice } from "./controllerChoice.jsx";
import { ControllerSeatSnake } from "./controllerSeatSnake.jsx";
import "./controllerView.css";

const previewButtons = [
  { id: "dash", label: "Dash", icon: "rocket_launch", call: "Move one extra tile" },
  { id: "hook", label: "Hook", icon: "phishing", call: "Pull an apple toward you" },
];
const emptyFeedback = { confirmations: [], denial: null };
const FEEDBACK_MS = 1_000;
const teams = ["a", "b"];
const rematchIcons = { rematch: "replay", shuffle: "shuffle" };
// What the phone says when a saved seat can't be used. "retry" has its own button, so it isn't here.
const lostSeats = {
  closed: { icon: "meeting_room", heading: "Room closed", text: "Your last room is no longer available." },
  expired: { icon: "meeting_room", heading: "Room expired", text: "Ask the host for a new room code." },
  removed: { icon: "meeting_room", heading: "Seat no longer available", text: "Your seat is no longer in this room." },
  account: { icon: "meeting_room", heading: "Different account", text: "The saved seat belongs to another account." },
};

function readToken(name) {
  return Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
}

function vibrateAction(denied = false) {
  const pulse = readToken("--press-vibration-ms");
  navigator.vibrate?.(denied ? [pulse, pulse, pulse] : pulse);
}

function isInstalled() {
  return navigator.standalone === true
    || window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
}

function useControllerWakeLock(enabled) {
  useEffect(function holdScreenAwakeACB() {
    if (!enabled || !navigator.wakeLock) return;

    const landscape = window.matchMedia("(orientation: landscape)");
    let lock;
    let pending = false;
    let disposed = false;

    function canHoldLock() {
      return !disposed && !document.hidden && landscape.matches;
    }

    function releaseLock() {
      const previous = lock;
      lock = null;
      if (previous && !previous.released) previous.release();
    }

    async function updateLockACB() {
      if (!canHoldLock()) {
        releaseLock();
        return;
      }
      if (pending || (lock && !lock.released)) return;

      pending = true;
      try {
        lock = await navigator.wakeLock.request("screen");
        // The player may have left or rotated the phone while the browser was deciding.
        if (!canHoldLock()) releaseLock();
      } catch {
        // The controller still works if the browser or device denies the request.
      } finally {
        pending = false;
      }
    }

    document.addEventListener("visibilitychange", updateLockACB);
    landscape.addEventListener("change", updateLockACB);
    updateLockACB();
    return function releaseLockACB() {
      disposed = true;
      document.removeEventListener("visibilitychange", updateLockACB);
      landscape.removeEventListener("change", updateLockACB);
      releaseLock();
    };
  }, [enabled]);
}

// The phone has no seat in a room: it's being found, it's gone, or nobody has joined a room yet.
function MissingSeat({ authChecked, seatRestore, roomCode, removedRoomCode, closedRoomCode, onRestoreSeat }) {
  if (!authChecked) {
    return <ControllerMessage icon="hourglass_top" heading="Checking sign-in…" text="Looking up your account." />;
  }
  if (seatRestore === "checking") {
    return <ControllerMessage icon="hourglass_top" heading="Finding your seat…"
      text={"Checking your place in " + (roomCode ? "room " + roomCode : "the room") + "."} />;
  }
  if (seatRestore === "retry") {
    return (
      <ControllerMessage icon="wifi_off" heading="Couldn't get your seat back"
        text="It's still saved on this phone. Check your internet and try again."
        button={<button className="button" type="button" onClick={onRestoreSeat}>Try again</button>}
        link={<Link className="button button-text" to="/play/join">Join another room</Link>} />
    );
  }

  let message = { icon: "sports_esports", heading: "Controller unavailable", text: "Join a room and pick a team first." };
  let action = "Join a room";
  if (lostSeats[seatRestore]) {
    message = lostSeats[seatRestore];
    action = "Join another room";
  } else if (removedRoomCode) {
    message = { icon: "meeting_room", heading: "Removed from room", text: "The host removed you from room " + removedRoomCode + "." };
    action = "Join a room again";
  } else if (closedRoomCode) {
    message = { icon: "meeting_room", heading: "Room closed", text: "The host closed room " + closedRoomCode + "." };
    action = "Join another room";
  }
  return <ControllerMessage {...message} button={<Link className="button" to="/play/join">{action}</Link>} />;
}

// The player's team in the room bar. The tag grows into the snake's head, and back after the round. The bar is hidden
// while playing, and then the head has the names, because only one part can have each.
function RoomTeam({ team, playing }) {
  return (
    <Stays name={playing ? undefined : "team"}>
      <TeamChip team={team}>
        <Stays name={playing ? undefined : "team-words"} kind="words-steady"><span>Team {team.toUpperCase()}</span></Stays>
      </TeamChip>
    </Stays>
  );
}

// The vote for a mode. A playlist has only one, and then a tap says that you're in.
function ControllerBallot({ ballot, voterId, team, leaving, disabled, error, onVote }) {
  const single = ballot.choices.length === 1;
  let status = single ? "Tap the card." : "Tap one.";
  if (ballot.savedMode) status = "Waiting for " + ballot.waitingNames + "…";
  if (ballot.pending) status = "Saving your vote…";
  if (ballot.counting || (ballot.savedMode && !ballot.waitingNames)) status = "Counting votes…";
  if (leaving) status = "Leaving room…";
  const options = ballot.choices.map(function modeCB(choice) {
    return { ...choice, selected: choice.label === ballot.savedMode, disabled: disabled || !ballot.canVote };
  });
  function voteACB(event) { onVote(event.currentTarget.value); }

  return (
    <ControllerChoice heading={single ? "Next up" : "Pick a mode"} line={single ? "Tap it to say you're in." : "Most votes wins."}
      options={options} team={team} voterId={voterId} status={status} error={error ?? ballot.error} onPick={voteACB} />
  );
}

function scoreHeading(score) {
  if (score?.own > score?.other) return "You won " + score.own + "–" + score.other + "!";
  if (score?.own < score?.other) return "You lost " + score.other + "–" + score.own;
  return "Match over";
}

// "Play again?" after a match (#308, #640): the same cards as the vote for a mode. Tapping another card changes the choice.
function ControllerRematch({ rematch, matchScore, team, voterId, hostStatus, leaving, disabled, error, pointsCard, onChoose }) {
  let status = hostStatus;
  if (rematch.pending) status = "Saving your vote…";
  if (leaving) status = "Leaving room…";
  const options = rematch.options.map(function optionCB(option) {
    return {
      ...option, icon: rematchIcons[option.id],
      selected: option.label === rematch.savedChoice, disabled: disabled || !rematch.canChoose,
    };
  });
  function chooseACB(event) { onChoose(event.currentTarget.value); }

  return (
    <ControllerChoice heading={scoreHeading(matchScore)} line="Play again?" options={options} team={team} voterId={voterId}
      status={status} error={error ?? rematch.error} aside={pointsCard} onPick={chooseACB} />
  );
}

function ControllerSeats({ team, openSeats, roster, matchFormat, busy, disabled, error, playerId, onPickSide }) {
  const drag = useRef(null);
  const skipClick = useRef(false);

  function startSlideACB(event) {
    skipClick.current = false;
    const button = event.target.closest("button");
    if (event.isPrimary && event.button === 0 && button) drag.current = { id: event.pointerId, button };
  }

  function finishSlideACB(event) {
    if (drag.current?.id !== event.pointerId) return;
    const start = drag.current.button;
    drag.current = null;
    const end = document.elementFromPoint(event.clientX, event.clientY)?.closest("button");
    if (end === start) return;
    skipClick.current = true;
    if (end && event.currentTarget.contains(end) && !end.disabled) onPickSide(end.value);
  }

  function cancelSlideACB() { drag.current = null; }
  function pickACB(event) {
    if (event.detail === 0 || !skipClick.current) onPickSide(event.currentTarget.value);
  }

  const missing = openSeats.a + openSeats.b;
  let status = "Tap a team to join it.";
  if (team && missing === 0) status = "Everyone's in. The host starts the match on the TV.";
  if (team && missing > 0) {
    const teamName = openSeats.a && openSeats.b ? "" : ` on Team ${openSeats.a ? "A" : "B"}`;
    status = `Waiting for ${missing} more ${missing === 1 ? "player" : "players"}${teamName}…`;
  }
  if (busy) status = busy === "leave" ? "Leaving room…" : "Picking side…";

  const options = teams.map(function sideCB(side) {
    const selected = team === side;
    const seats = openSeats[side];
    const names = roster[side].map(function nameCB(player) { return player.id === playerId ? "You" : player.name; });
    const full = seats === 0 && !selected;
    const note = seats ? seats + (seats === 1 ? " open seat" : " open seats") : "Full";
    return {
      id: side, label: "Team " + side.toUpperCase(), note, selected, full,
      disabled: disabled || Boolean(busy) || full,
      description: [...names, note].join(", "),
      content: <ControllerSeatSnake team={side} names={names} />,
    };
  });
  const leaveTeam = team && (
    <button type="button" value="center" className="button button-text"
      disabled={disabled || Boolean(busy)} onClick={pickACB}>Leave the team</button>
  );

  return (
    <ControllerChoice heading={team ? "You're in!" : "Pick a side"}
      line={matchFormat && `Best of ${matchFormat.bestOf}, first to ${matchFormat.winsNeeded} wins`}
      options={options} status={status} error={error} action={leaveTeam} onPick={pickACB}
      slideHandlers={{ onPointerDown: startSlideACB, onPointerUp: finishSlideACB, onPointerCancel: cancelSlideACB }} />
  );
}

// After a round: one button that fills the screen. It works with the phone upright and sideways.
function ControllerRoundOver({ round, leaving, disabled, error, pointsCard, onReady }) {
  let status = "The next vote opens when everyone is ready.";
  if (round.ready) status = round.waiting ? "Waiting for " + round.waiting + "…" : "Everyone is ready. Look at the TV.";
  if (leaving) status = "Leaving room…";
  function readyACB() { onReady(true); }

  return (
    <ControllerChoice heading={"Round " + round.number + " is over"} line="The score is on the TV." aside={pointsCard}
      status={status} error={error}>
      <button className="controller-ready" type="button" data-ready={round.ready} disabled={disabled || round.ready} onClick={readyACB}>
        <StaysFace name="cards" kind="picture-swap" className="controller-ready-face" wordsKind="words-center">
          <span className="icon" translate="no" aria-hidden="true">{round.ready ? "check" : "thumb_up"}</span>
          {round.ready ? "You're ready" : "I'm ready"}
        </StaysFace>
      </button>
    </ControllerChoice>
  );
}

// The mode that won the vote. Upright the phone asks to be turned, and sideways it's set for the round.
function ControllerNextMode({ mode, error }) {
  const { seconds, share } = mode.timeLeft;

  return (
    <ControllerMessage icon="screen_rotation" heading={mode.label} text={mode.detail} note="Turn your phone sideways."
      sideways={{ icon: "check", note: "You're set." }}>
      <div className="controller-next-start">
        <span aria-hidden="true"><CountdownRing seconds={seconds} share={share} /></span>
        <strong className="numbers">Starts in {seconds} {seconds === 1 ? "second" : "seconds"}</strong>
      </div>
      {error && <StatusMessage kind="error">{error}</StatusMessage>}
    </ControllerMessage>
  );
}

// After a round the player presses "I'm ready", and turning the phone doesn't undo it. In the wait before the next round
// a sideways phone is ready by itself (autoReady), and an upright one isn't.
function useBetweenRoundReady(roundId, autoReady, active, paused, onReady) {
  useEffect(function watchReadinessACB() {
    if (!roundId || !onReady) return;
    const landscape = window.matchMedia("(orientation: landscape)");
    function updateReadyACB() {
      if (!active || paused || document.hidden || (autoReady && !landscape.matches)) onReady(false);
      else if (autoReady) onReady(true);
    }
    function clearReadyACB() { onReady(false); }

    updateReadyACB();
    landscape.addEventListener("change", updateReadyACB);
    document.addEventListener("visibilitychange", updateReadyACB);
    window.addEventListener("focus", updateReadyACB);
    window.addEventListener("blur", clearReadyACB);
    return function stopWatchingReadinessACB() {
      landscape.removeEventListener("change", updateReadyACB);
      document.removeEventListener("visibilitychange", updateReadyACB);
      window.removeEventListener("focus", updateReadyACB);
      window.removeEventListener("blur", clearReadyACB);
      clearReadyACB();
    };
  }, [roundId, autoReady, active, paused, onReady]);
}

function releaseCapture({ element, id }) {
  if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
}

function releaseCaptures(pointers) {
  const held = [...pointers.values()];
  pointers.clear();
  held.forEach(releaseCapture);
}

function switcherooStatus(cue) {
  if (!cue) return null;
  const { activeSeat, warningSeat, seat } = cue;
  const active = activeSeat == null ? "" : activeSeat === seat ? "Your steering is reversed." : "Your teammate's steering is reversed.";
  const upcoming = warningSeat == null ? "" : warningSeat === seat ? "You're next." : "Your teammate is next.";
  return [active, upcoming].filter(Boolean).join(" ");
}

export function ControllerView({
  onClear, onClearActions, onStick, onHoldDirection, onReleaseDirection, onAction, direction,
  roomCode, closedRoomCode, removedRoomCode, team: savedTeam, unavailable, reconnecting, hostAway, error, voteStatus, playingMode,
  authChecked, seatRestore, seatRestoreCode, onRestoreSeat, offline, nextMode, matchScore,
  live, seatingOpen, openSeats, roster, matchFormat, practicing, changingSide, leaving, onPickSide, onLeave,
  actionPanel, actionFeedback, actionDenial, switcherooCue,
  rematchStatus, rematch, onChooseRematch,
  ballot, onVote, voterId, countdown, roundPaused, matchPaused, roundResumed, inputRoundId, betweenRounds, onReady, endedRound, score,
  leftHanded = false, steeringStyle = "drag", vibration = true, heldActions = {}
}) {
  // Someone who leaves their team is out at once. If the team tag went away a moment later, when the server has answered,
  // the browser would stop the change to the lobby halfway.
  const team = changingSide === "center" ? null : savedTeam;
  const screen = useRef(null);
  const stickPad = useRef(null);
  const stickPointer = useRef(null);
  const directionPointers = useRef(new Map());
  const directionKeys = useRef(new Map());
  const buttonPointers = useRef(new Map());
  const buttonKeys = useRef(new Map());
  const [mode, setMode] = useState("setup");
  const [stick, setStick] = useState(null);
  const [shownFeedback, setShownFeedback] = useState(emptyFeedback);
  const previousFeedback = useRef({ confirmations: actionFeedback, denial: actionDenial });
  const active = live || mode === "active" || mode === "fullscreen";
  const connectionPaused = Boolean(unavailable || reconnecting || hostAway || leaving);
  const inputPaused = connectionPaused || roundPaused || matchPaused || Boolean(ballot);
  const waitingForNextMatch = Boolean(rematchStatus);
  const buttonSteering = steeringStyle === "buttons";
  const directionsDisabled = inputPaused || waitingForNextMatch;
  const buttons = live ? actionPanel?.slots ?? [] : previewButtons;
  const actionContext = [actionPanel?.id, ...buttons.map(function idCB(button) { return button.id; })].join("|");

  // The live controller stays open between rounds, including while the TV starts one.
  useControllerWakeLock(Boolean(active && team && !connectionPaused));
  useBetweenRoundReady(betweenRounds?.roundId, betweenRounds?.phase !== "results", active, connectionPaused, onReady);

  useEffect(function watchScreenACB() {
    function clearACB() {
      const pointer = stickPointer.current;
      stickPointer.current = null;
      if (pointer) releaseCapture(pointer);
      releaseCaptures(directionPointers.current);
      directionKeys.current.clear();
      releaseCaptures(buttonPointers.current);
      buttonKeys.current.clear();
      setStick(null);
      setShownFeedback(emptyFeedback);
      onClear();
    }

    function visibilityACB() {
      if (document.hidden) clearACB();
    }

    function fullscreenChangeACB() {
      clearACB();
      if (document.fullscreenElement !== screen.current) {
        setMode(function leaveFullscreenCB(previous) {
          if (previous !== "fullscreen") return previous;
          // Rotation can exit fullscreen while a break is on screen. Resume in the browser at Go.
          return live || roundPaused ? "active" : "setup";
        });
      }
    }

    const landscape = window.matchMedia("(orientation: landscape)");
    window.addEventListener("blur", clearACB);
    document.addEventListener("visibilitychange", visibilityACB);
    document.addEventListener("fullscreenchange", fullscreenChangeACB);
    landscape.addEventListener("change", clearACB);
    // A profile can finish loading after the controller opens and move the touch zones.
    clearACB();
    return function cleanUpACB() {
      window.removeEventListener("blur", clearACB);
      document.removeEventListener("visibilitychange", visibilityACB);
      document.removeEventListener("fullscreenchange", fullscreenChangeACB);
      landscape.removeEventListener("change", clearACB);
      onClear();
    };
  }, [onClear, inputPaused, roundPaused, inputRoundId, leftHanded, steeringStyle, waitingForNextMatch, live, practicing]);

  useEffect(function resetActionTouchesACB() {
    // A replacement keeps its slot but must never inherit the old action's held pointer.
    releaseCaptures(buttonPointers.current);
    buttonKeys.current.clear();
    onClearActions();
    setShownFeedback(emptyFeedback);
  }, [actionContext, onClearActions]);

  useEffect(function showActionFeedbackACB() {
    const previous = previousFeedback.current;
    previousFeedback.current = { confirmations: actionFeedback, denial: actionDenial };
    if (!active || inputPaused || waitingForNextMatch || document.hidden) return;
    const confirmations = previous.confirmations === actionFeedback ? [] : actionFeedback ?? [];
    const denial = previous.denial === actionDenial ? null : actionDenial;
    if (!confirmations.length && !denial) return;
    setShownFeedback({ confirmations, denial });
    if (vibration) vibrateAction(Boolean(denial && !denial.hint));
  }, [actionFeedback, actionDenial, active, inputPaused, waitingForNextMatch, vibration]);

  useEffect(function hideFeedbackLaterACB() {
    if (shownFeedback === emptyFeedback) return;
    const timer = setTimeout(function hideFeedbackACB() { setShownFeedback(emptyFeedback); }, FEEDBACK_MS);
    return function cancelACB() { clearTimeout(timer); };
  }, [shownFeedback]);

  async function enterACB() {
    if (isInstalled()) {
      setMode("active");
      return;
    }
    if (!document.fullscreenEnabled || !screen.current?.requestFullscreen) {
      setMode("fallback");
      return;
    }
    try {
      await screen.current.requestFullscreen({ navigationUI: "hide" });
      setMode("fullscreen");
    } catch {
      setMode("fallback");
    }
  }

  function stickDownACB(event) {
    if (inputPaused || stickPointer.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const bounds = stickPad.current.getBoundingClientRect();
    const radius = readToken("--controller-button") / 2;
    const point = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    stickPointer.current = {
      id: event.pointerId,
      element: event.currentTarget,
      startX: event.clientX,
      startY: event.clientY,
      point,
      radius,
      deadZone: readToken("--stick-dead-zone") * radius,
    };
    setStick({ ...point, dx: 0, dy: 0 });
    onStick("idle");
  }

  function stickMoveACB(event) {
    const pointer = stickPointer.current;
    if (inputPaused || pointer?.id !== event.pointerId) return;
    const dx = event.clientX - pointer.startX;
    const dy = event.clientY - pointer.startY;
    const distance = Math.hypot(dx, dy);
    // The drawn thumb follows the finger until it is one radius away. dx and dy are shares of that, from -1 to 1.
    const reach = Math.max(distance, pointer.radius);
    setStick({ ...pointer.point, dx: dx / reach, dy: dy / reach });
    if (distance <= pointer.deadZone) {
      onStick("idle");
    } else if (Math.abs(dx) >= Math.abs(dy)) {
      onStick(dx > 0 ? "right" : "left");
    } else {
      onStick(dy > 0 ? "down" : "up");
    }
  }

  function stickReleaseACB(event) {
    if (stickPointer.current?.id !== event.pointerId) return;
    stickPointer.current = null;
    setStick(null);
    onStick("idle");
  }

  function directionDownACB(event) {
    const { pointerId, currentTarget, button } = event;
    if (directionsDisabled || directionPointers.current.has(pointerId) || button !== 0) return;
    currentTarget.setPointerCapture(pointerId);
    directionPointers.current.set(pointerId, { id: pointerId, element: currentTarget });
    if (onHoldDirection(currentTarget.value, "pointer:" + pointerId) && vibration) vibrateAction();
  }

  function directionReleaseACB(event) {
    if (directionPointers.current.delete(event.pointerId)) onReleaseDirection("pointer:" + event.pointerId);
  }

  function directionKeyDownACB(event) {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    const name = event.currentTarget.value;
    if (directionsDisabled || event.repeat || directionKeys.current.has(name)) return;
    directionKeys.current.set(name, event.key);
    if (onHoldDirection(name, "key:" + name) && vibration) vibrateAction();
  }

  function directionKeyUpACB(event) {
    if (directionKeys.current.get(event.currentTarget.value) !== event.key) return;
    event.preventDefault();
    directionBlurACB(event);
  }

  function directionBlurACB(event) {
    const name = event.currentTarget.value;
    if (directionKeys.current.delete(name)) onReleaseDirection("key:" + name);
  }

  function actionDownACB(event) {
    const name = event.currentTarget.value;
    if (buttonPointers.current.has(name) || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    buttonPointers.current.set(name, { id: event.pointerId, element: event.currentTarget });
    pressActionACB(name);
  }

  function actionReleaseACB(event) {
    const name = event.currentTarget.value;
    if (buttonPointers.current.get(name)?.id !== event.pointerId) return;
    buttonPointers.current.delete(name);
    if (!buttonKeys.current.get(name)?.size) onAction(name, false);
  }

  function actionKeyDownACB(event) {
    if (event.repeat || (event.key !== " " && event.key !== "Enter")) return;
    event.preventDefault();
    const name = event.currentTarget.value;
    const keys = buttonKeys.current.get(name) || new Set();
    keys.add(event.key);
    buttonKeys.current.set(name, keys);
    pressActionACB(name);
  }

  function actionKeyUpACB(event) {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    const name = event.currentTarget.value;
    const keys = buttonKeys.current.get(name);
    if (!keys?.delete(event.key) || keys.size) return;
    buttonKeys.current.delete(name);
    if (!buttonPointers.current.has(name)) onAction(name, false);
  }

  function actionBlurACB(event) {
    const name = event.currentTarget.value;
    if (buttonKeys.current.delete(name) && !buttonPointers.current.has(name)) {
      onAction(name, false);
    }
  }

  function actionClickACB(event) {
    // Assistive technology can activate a native button without a pointer or keyboard event.
    if (event.detail !== 0) return;
    const name = event.currentTarget.value;
    if (buttonPointers.current.has(name) || buttonKeys.current.get(name)?.size) return;
    pressActionACB(name);
    onAction(name, false);
  }

  function pressActionACB(name) {
    // A new press starts over. The old answer would otherwise look like the answer to this one.
    setShownFeedback(emptyFeedback);
    if (!inputPaused && !waitingForNextMatch && onAction(name, true) && vibration) vibrateAction();
  }

  function contextMenuACB(event) { event.preventDefault(); }
  function continueACB(event) {
    if (event.type === "pointerdown" && event.button !== 0) return;
    if (event.type === "click" && event.detail !== 0) return;
    setMode("active");
  }

  const fullscreenButton = mode !== "fullscreen" && mode !== "fallback" && document.fullscreenEnabled && (
    <button className="button button-text controller-fullscreen" type="button" onClick={enterACB}>Fullscreen</button>
  );
  const leaveButton = (
    <button className="button button-text" type="button" disabled={reconnecting || leaving || Boolean(changingSide)}
      onClick={onLeave}>Leave room</button>
  );

  // The room bar is hidden on a sideways phone while playing, and its two buttons sit above the actions instead.
  function roomScreen(content, playing) {
    return (
      <div className="controller-live" data-team={team} data-playing={playing}>
        <Stays name="room-bar" kind="same">
          <header className="controller-room-bar">
            <div className="controller-room-identity">
              {team && <RoomTeam team={team} playing={playing} />}
              <span className="numbers">Room {roomCode}</span>
            </div>
            {fullscreenButton}
            {leaveButton}
          </header>
        </Stays>
        <div className="controller-room-body">{content}</div>
      </div>
    );
  }

  function roomMessage(message) {
    return roomScreen(
      <ControllerMessage {...message}>{error && <StatusMessage kind="error">{error}</StatusMessage>}</ControllerMessage>,
    );
  }

  const home = <Link className="button button-text" to="/">Back to home</Link>;
  // A round from an older TV has no counts, and then there are no points to show.
  const pointsCard = endedRound?.points && <RoundPointsCard key={endedRound.id} game={endedRound} score={score} />;

  function renderUnavailable() {
    return (
      <MissingSeat authChecked={authChecked} seatRestore={seatRestore} roomCode={seatRestoreCode}
        removedRoomCode={removedRoomCode} closedRoomCode={closedRoomCode} onRestoreSeat={onRestoreSeat} />
    );
  }

  function renderOffline() {
    return roomMessage({ icon: "wifi_off", heading: "Reconnecting…", text: "Your seat is saved." });
  }

  function renderHostAway() {
    return roomMessage({ icon: "tv_off", heading: "Lost the TV",
      text: "Stay here. Your seat is saved, and the match comes back when the TV does." });
  }

  function renderPaused() {
    return roomMessage({ icon: "pause", heading: "Match paused",
      text: "The host resumes it on the TV. Keep your phone sideways." });
  }

  function renderWaiting() {
    return roomMessage({ icon: "hourglass_top", heading: "Round in progress", text: "You can pick a side as soon as it ends." });
  }

  function renderRematch() {
    return roomScreen(
      <ControllerRematch rematch={rematch} matchScore={matchScore} team={team} voterId={voterId} hostStatus={rematchStatus}
        leaving={leaving} disabled={connectionPaused} error={error} pointsCard={pointsCard} onChoose={onChooseRematch} />,
    );
  }

  function renderSeats() {
    return roomScreen(
      <ControllerSeats team={team} openSeats={openSeats} roster={roster} matchFormat={matchFormat}
        busy={leaving ? "leave" : changingSide} disabled={connectionPaused} error={error}
        playerId={voterId} onPickSide={onPickSide} />,
    );
  }

  function renderNextMode() { return roomScreen(<ControllerNextMode mode={nextMode} error={error} />); }

  function renderBallot() {
    return roomScreen(
      <ControllerBallot ballot={ballot} voterId={voterId} team={team} leaving={leaving} disabled={connectionPaused}
        error={error} onVote={onVote} />,
    );
  }

  function renderRoundOver() {
    return roomScreen(
      <ControllerRoundOver round={betweenRounds} leaving={leaving} disabled={connectionPaused} error={error}
        pointsCard={pointsCard} onReady={onReady} />,
    );
  }

  function renderPreview() {
    if (mode === "fallback") {
      return (
        <ControllerMessage icon="open_in_phone" heading="Fullscreen on iPhone"
          text="In Safari, choose Share, then Add to Home Screen." link={home}
          button={<button className="button" type="button" onPointerDown={continueACB} onClick={continueACB}>Continue in browser</button>} />
      );
    }
    return (
      <ControllerMessage icon="sports_esports" heading="Try the controller"
        text="Test steering and the actions on this phone." link={home}
        button={<button className="button" type="button" onClick={enterACB}>Open the controller</button>} />
    );
  }

  function renderControls() {
    const go = countdown === "Go!";
    const headMessage = error || (go ? countdown : switcherooStatus(switcherooCue));
    // Only screen readers get this one. A player who looks at the phone sees the head and the actions.
    const quietStatus = voteStatus || (roundResumed ? "Ready to steer." : playingMode);
    let turnText = "The round is on!";
    if (practicing || !live) turnText = "Then you can steer.";
    if (countdown && !go) turnText = "Starts in " + countdown;
    const controls = (
      <>
        <div className="controller-portrait">
          <ControllerMessage icon="screen_rotation" heading="Turn your phone sideways" text={turnText} team={team ?? "a"} />
        </div>
        <div className="controller-landscape controller-inputs" data-team={team ?? "a"} data-left-handed={leftHanded}
          onContextMenu={contextMenuACB}>
          <ControllerHead direction={direction} team={team} stick={stick} padRef={stickPad}
            message={headMessage} failed={Boolean(error)} disabled={buttonSteering ? directionsDisabled : inputPaused}
            buttonHandlers={buttonSteering ? {
              onPointerDown: directionDownACB, onPointerUp: directionReleaseACB,
              onPointerCancel: directionReleaseACB, onLostPointerCapture: directionReleaseACB,
              onKeyDown: directionKeyDownACB, onKeyUp: directionKeyUpACB, onBlur: directionBlurACB,
            } : undefined}
            pointerHandlers={buttonSteering ? undefined : {
              onPointerDown: stickDownACB, onPointerMove: stickMoveACB, onPointerUp: stickReleaseACB,
              onPointerCancel: stickReleaseACB, onLostPointerCapture: stickReleaseACB,
            }} />
          <ControllerActions buttons={buttons} heldActions={heldActions} feedback={shownFeedback}
            disabled={inputPaused || waitingForNextMatch} loading={actionPanel?.loading} countdown={go ? null : countdown}
            practicing={practicing} links={live ? <>{fullscreenButton}{leaveButton}</> : home}
            handlers={{
              onClick: actionClickACB, onPointerDown: actionDownACB, onPointerUp: actionReleaseACB,
              onPointerCancel: actionReleaseACB, onLostPointerCapture: actionReleaseACB,
              onKeyDown: actionKeyDownACB, onKeyUp: actionKeyUpACB, onBlur: actionBlurACB,
            }} />
          <p className="visually-hidden" role="status">{!error && headMessage} {quietStatus}</p>
        </div>
      </>
    );
    return live ? roomScreen(controls, true) : controls;
  }

  // The first line that fits decides. The four connection screens and the pause show at once, also when they end.
  function chooseScreen() {
    if (unavailable) return { name: "unavailable", instant: true, render: renderUnavailable };
    if (live && offline) return { name: "offline", instant: true, render: renderOffline };
    if (live && hostAway) return { name: "hostAway", instant: true, render: renderHostAway };
    if (live && !team && !seatingOpen) return { name: "waiting", render: renderWaiting };
    if (live && team && rematch && !practicing) return { name: "rematch", render: renderRematch };
    if (live && (!team || (seatingOpen && !practicing))) return { name: "seats", render: renderSeats };
    if (nextMode) return { name: "nextMode", render: renderNextMode };
    if (ballot) return { name: "ballot", render: renderBallot };
    if (betweenRounds?.phase === "results") return { name: "roundOver", render: renderRoundOver };
    if (matchPaused) return { name: "paused", instant: true, render: renderPaused };
    if (!active) return { name: "preview", instant: true, render: renderPreview };
    return { name: "controls", render: renderControls };
  }

  const shown = chooseScreen();
  return (
    <main ref={screen} className="controller" data-team={live ? team : undefined}
      aria-label={"Push/Pull " + (live || unavailable ? "room controller" : "controller preview")}>
      <ScreenChange name={shown.name} instant={shown.instant}>{shown.render()}</ScreenChange>
    </main>
  );
}
