// View: a landscape controller with drag or button steering and independent action touch zones.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Countdown } from "./countdown.jsx";
import { RecoveryMessage } from "./recoveryMessage.jsx";
import { RoundPointsCard } from "./roundPointsCard.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TeamChip } from "./teamChip.jsx";
import { VoteOptions } from "./voteOptions.jsx";
import { ControllerChoice } from "./controllerChoice.jsx";
import { ControllerSeatSnake } from "./controllerSeatSnake.jsx";
import "./controllerView.css";

const previewButtons = [
  { id: "dash", label: "Dash", icon: "bolt" },
  { id: "shed", label: "Shed", icon: "content_cut" },
  { id: "hold", label: "Hold up", icon: "front_hand" },
];
const directions = [
  { id: "up", label: "Up" },
  { id: "left", label: "Left" },
  { id: "right", label: "Right" },
  { id: "down", label: "Down" },
];
const denialText = {
  spent: "No charges left", cooldown: "Cooling down", waiting: "Already called", missed: "Missed", unsent: "Not sent",
};
const missHint = {
  "aim-together": "Aim together.",
  "tap-together": "Tap together.",
  "path-blocked": "Path blocked.",
  "out-of-reach": "Out of reach.",
  "too-early": "Too early. Wait for the wall warning.",
  "tail-too-short": "Your tail is too short.",
  frozen: "Wait until the snake moves again.",
  clash: "Both teams pulled the same apple.",
};
const conditionHint = {
  "wrap-edge-hook": "Turn sideways at the edge.",
  "wrap-slipstream": "Push together across the edge.",
  "walls-tuck-tail": "Aim inward during the wall warning.",
  "switch-steady-stick": "Tap while steering is flipped.",
  "switch-pass-flip": "Both tap during the flip warning.",
  "checkpoint-tag": "Aim from one cell away.",
  "checkpoint-corner-cut": "Turn as you enter the checkpoint.",
  "hot-apple-steady-grip": "You need to carry the apple.",
  "hot-apple-rattle": "Finish beside the other carrier.",
};
const emptyFeedback = { confirmations: [], denial: null };
const teams = ["a", "b"];
const seatRecovery = {
  closed: { title: "Room closed", reason: "Your last room is no longer available." },
  expired: { title: "Room expired", reason: "Ask the host for a new room code." },
  removed: { title: "Seat no longer available", reason: "Your seat is no longer in this room." },
  account: { title: "Different account", reason: "The remembered seat belongs to another account." },
  retry: { title: "Couldn't restore your seat", reason: "Your seat is still saved in this tab. Check your connection and try again." },
};

// What the player needs to know under an action's name: how to use it, or why it can't be used yet.
function actionStatus({ id, state, call, missReason }, denial) {
  if (state === "cooldown" && missReason) return "Missed. " + (missHint[missReason] ?? conditionHint[id] ?? call);
  if (state === "spent" || state === "cooldown") return denialText[state];
  if (state === "pending") return "Waiting… " + call;
  if (denial?.reason === "unsent") return "Not sent. Try again.";
  if (denial?.reason === "missed") return "Missed. " + (missHint[denial.hint] ?? conditionHint[id] ?? call);
  return call;
}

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

function ControllerBallot({ ballot, round, voterId, team, reconnecting, onVote }) {
  const closed = ballot.winner || ballot.counting;
  const title = round ? (round.ready ? "Ready" : "Waiting for the next round")
    : ballot.winner ? ballot.winner + " won the vote." : ballot.counting ? "Counting votes…" : "Vote for a game mode";
  let status = "Choose one mode.";
  if (ballot.savedMode) status = "You voted for " + ballot.savedMode + ".";
  if (ballot.pending) status = "Saving your vote…";
  if (closed) status = ballot.winner ? "Get ready to steer at Go." : null;
  if (reconnecting) status = "Reconnecting…";

  return (
    <section className="controller-ballot controller-vote" aria-labelledby="controller-ballot-title">
      <div className="controller-ballot-heading">
        <h1 id="controller-ballot-title" aria-live="polite">{title}</h1>
        {ballot.bestOf && <p className="controller-match-format">Best of {ballot.bestOf}</p>}
      </div>
      {round && ballot.winner && <StatusMessage kind="success">{ballot.winner} won the vote.</StatusMessage>}
      {status && <StatusMessage kind="waiting">{status}</StatusMessage>}
      {ballot.error && <StatusMessage kind="error">{ballot.error}</StatusMessage>}
      <VoteOptions {...ballot} voterId={voterId} team={team} onVote={closed ? undefined : onVote} />
      {round && <p className="controller-round-turn">
        <span className="icon" translate="no" aria-hidden="true">screen_rotation</span>
        <span>Turn your phone sideways</span>
      </p>}
    </section>
  );
}

// "Play again?" after a match (#308, #640): the same option cards as the mode vote. The chosen card takes the team colour
// with a "You" avatar, and the others' avatars show who picked what. Tapping another card changes the choice.
function ControllerRematch({ rematch, team, voterId, hostStatus, reconnecting, pointsCard, onChoose }) {
  let status = hostStatus;
  if (rematch.savedChoice) status = "You picked " + rematch.savedChoice + ". " + hostStatus;
  if (rematch.pending) status = "Saving your choice…";
  if (reconnecting) status = "Reconnecting…";

  return (
    <section className="controller-ballot controller-rematch" aria-labelledby="controller-rematch-title">
      <h1 id="controller-rematch-title">Play again?</h1>
      <StatusMessage kind="waiting">{status}</StatusMessage>
      {rematch.error && <StatusMessage kind="error">{rematch.error}</StatusMessage>}
      {/* Above the choices, or the points for the last round would be off the screen. */}
      {pointsCard}
      <VoteOptions choices={rematch.options} waiting={rematch.waiting} waitingTitle="Still deciding"
        savedMode={rematch.savedChoice} canVote={rematch.canChoose && !reconnecting} onVote={onChoose}
        voterId={voterId} team={team} />
    </section>
  );
}

function ControllerSeats({ team, openSeats, roster, seatingOpen, matchFormat, busy, reconnecting, hostAway, error,
  rematchStatus, playerId, onPickSide }) {
  const drag = useRef(null);
  const skipClick = useRef(false);
  const disconnected = reconnecting || hostAway;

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

  const heading = team ? "You're in!" : "Pick a side";
  const detail = matchFormat && `Best of ${matchFormat.bestOf}, first to ${matchFormat.winsNeeded} wins`;
  const missing = openSeats.a + openSeats.b;
  let summary = "Tap a team to join it.";
  if (team && missing === 0) summary = "Everyone's in. The host starts the match on the TV.";
  if (team && missing > 0) {
    const teamName = openSeats.a && openSeats.b ? "" : ` on Team ${openSeats.a ? "A" : "B"}`;
    summary = `Waiting for ${missing} more ${missing === 1 ? "player" : "players"}${teamName}…`;
  }

  const options = seatingOpen ? teams.map(function sideCB(side) {
    const selected = team === side;
    const seats = openSeats[side];
    const label = "Team " + side.toUpperCase();
    const names = roster[side].map(function nameCB(player) { return player.id === playerId ? "You" : player.name; });
    const full = seats === 0 && !selected;
    const detail = seats ? seats + (seats === 1 ? " open seat" : " open seats") : "Full";
    return {
      id: side, label, detail, selected, full, team: side,
      disabled: disconnected || Boolean(busy) || full,
      description: [...names, detail].join(", "),
      content: <ControllerSeatSnake team={side} names={names} />,
    };
  }) : [];

  return (
    <ControllerChoice heading={heading} detail={detail} options={options} onPick={pickACB}
      slideHandlers={{ onPointerDown: startSlideACB, onPointerUp: finishSlideACB, onPointerCancel: cancelSlideACB }}>
      {hostAway && <StatusMessage kind="waiting">TV disconnected. Stay here to reconnect.</StatusMessage>}
      {!hostAway && reconnecting && <StatusMessage kind="waiting">Reconnecting… Your seat is saved.</StatusMessage>}
      {busy && !disconnected && <StatusMessage>{busy === "leave" ? "Leaving room…" : "Picking side…"}</StatusMessage>}
      {rematchStatus && <StatusMessage kind="waiting">{rematchStatus}</StatusMessage>}
      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      {!seatingOpen && <StatusMessage kind="waiting">A round is underway. Pick a team when seating opens again.</StatusMessage>}
      {seatingOpen && !disconnected && !busy && !rematchStatus && !error && (
        <p className="controller-choice-summary" role="status">{summary}</p>
      )}
      {seatingOpen && team && (
        <button type="button" value="center" className="button button-text"
          disabled={disconnected || Boolean(busy)} onClick={pickACB}>Leave the team</button>
      )}
    </ControllerChoice>
  );
}

function ControllerRoundBreak({ round, countdown, reconnecting, error, pointsCard, onReady }) {
  const title = round.ready ? "Ready" : "Waiting for the next round";
  let detail = "Watch the TV for the scoreboard.";
  if (reconnecting) detail = "Reconnecting to the TV…";
  else if (round.phase === "results" && round.ready) detail = "Waiting for the other players.";
  else if (round.phase === "results") detail = "Press Ready when you’re set for the next round.";
  else if (round.mode && round.ready) detail = "Steer at Go.";
  else if (round.mode) detail = "Getting your controller ready…";
  function readyACB() { onReady(true); }

  return (
    <section className="controller-ballot controller-round-break" data-round-state={round.ready ? "ready" : "waiting"}
      aria-labelledby="controller-round-break-title">
      <div className="controller-round-copy" role="status">
        <h1 id="controller-round-break-title">{title}</h1>
        {round.mode && <p className="controller-round-mode">Next mode <strong>{round.mode}</strong></p>}
        <p>{detail}</p>
      </div>
      {pointsCard}
      {round.phase === "countdown" && countdown && (
        <p className="controller-round-count numbers">Starts in <strong>{countdown}</strong></p>
      )}
      <p className="controller-round-turn">
        <span className="icon" translate="no" aria-hidden="true">screen_rotation</span>
        <span>Turn your phone sideways</span>
      </p>
      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      {round.phase === "results" && !round.ready && !reconnecting && (
        <div className="controller-landscape controller-round-entry">
          <button className="button" type="button" onClick={readyACB}>Ready</button>
        </div>
      )}
    </section>
  );
}

function useBetweenRoundReady(roundId, autoReady, active, paused, onReady) {
  useEffect(function watchReadinessACB() {
    if (!roundId || !onReady) return;
    const landscape = window.matchMedia("(orientation: landscape)");
    function updateReadyACB() {
      if (!active || paused || document.hidden || !landscape.matches) onReady(false);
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
  const active = activeSeat == null ? "" : activeSeat === seat ? "All your directions are reversed." : "All your teammate’s directions are reversed.";
  const upcoming = warningSeat == null ? "" : warningSeat === seat ? "Your directions reverse next." : "Your teammate’s directions reverse next.";
  return [active, upcoming].filter(Boolean).join(" ");
}

export function ControllerView({
  onClear, onClearActions, onStick, onHoldDirection, onReleaseDirection, onAction, direction,
  roomCode, closedRoomCode, removedRoomCode, team, unavailable, reconnecting, hostAway, error, voteStatus, playingMode,
  authChecked, seatRestore, onRestoreSeat,
  live, seatingOpen, openSeats, roster, matchFormat, practicing, changingSide, leaving, onPickSide, onLeave,
  actionPanel, actionFeedback, actionDenial, switcherooCue,
  rematchStatus, rematch, onChooseRematch,
  ballot, onVote, voterId, countdown, roundPaused, matchPaused, roundResumed, inputRoundId, betweenRounds, onReady, endedRound, score,
  leftHanded = false, steeringStyle = "drag", vibration = true, heldActions = {}
}) {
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
    const thumbTravel = pointer.radius / 2;
    const ratio = distance > thumbTravel ? thumbTravel / distance : 1;
    setStick({ ...pointer.point, dx: dx * ratio, dy: dy * ratio });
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
    if (!inputPaused && !waitingForNextMatch && onAction(name, true) && vibration) vibrateAction();
  }

  function contextMenuACB(event) { event.preventDefault(); }
  function continueACB(event) {
    if (event.type === "pointerdown" && event.button !== 0) return;
    if (event.type === "click" && event.detail !== 0) return;
    setMode("active");
  }

  function roomController(content) {
    return (
      <main ref={screen} className="controller controller-live" data-team={team} aria-label="Push/Pull room controller">
        <header className="controller-room-bar">
          <div className="controller-room-identity">
            {team && <TeamChip team={team} />}
            <span className="numbers">Room {roomCode}</span>
          </div>
          {team && mode !== "fullscreen" && mode !== "fallback" && document.fullscreenEnabled && (
            <button className="button button-text controller-fullscreen" type="button" onClick={enterACB}>Fullscreen</button>
          )}
          <button className="button button-text" type="button" disabled={reconnecting || leaving || Boolean(changingSide)}
            onClick={onLeave}>Leave room</button>
        </header>
        <div className="controller-room-body">{content}</div>
      </main>
    );
  }

  if (unavailable) {
    if (!authChecked || seatRestore === "checking") {
      return (
        <main className="controller controller-unavailable">
          <RecoveryMessage as="h1" panel kind="loading"
            title={authChecked ? "Restoring your seat…" : "Checking sign-in…"}
            reason={authChecked ? "Checking your place in the room." : "Looking up your signed-in account."} />
        </main>
      );
    }

    let recovery = {
      title: "Controller unavailable",
      reason: "Join a room and pick a team first.",
      kind: "empty",
      action: "Join a room",
    };
    if (seatRecovery[seatRestore]) {
      const retry = seatRestore === "retry";
      recovery = { ...seatRecovery[seatRestore], kind: retry ? "error" : "empty", action: "Join another room" };
    } else if (removedRoomCode) {
      recovery = {
        title: "Removed from room",
        reason: "The host removed you from room " + removedRoomCode + ".",
        kind: "empty",
        action: "Join a room again",
      };
    } else if (closedRoomCode) {
      recovery = {
        title: "Room closed",
        reason: "The host closed room " + closedRoomCode + ".",
        kind: "empty",
        action: "Join another room",
      };
    }
    return (
      <main ref={screen} className="controller controller-unavailable">
        <RecoveryMessage as="h1" panel title={recovery.title} reason={recovery.reason} kind={recovery.kind}>
          {seatRestore === "retry" && <button className="button" type="button" onClick={onRestoreSeat}>Try again</button>}
          <Link className={seatRestore === "retry" ? "button button-text" : "button"} to="/play/join">{recovery.action}</Link>
        </RecoveryMessage>
      </main>
    );
  }

  // A round from an older TV has no counts, and then there are no points to show.
  const pointsCard = endedRound?.points && <RoundPointsCard key={endedRound.id} game={endedRound} score={score} />;

  if (live && team && rematch && !practicing) {
    return roomController(
      <ControllerRematch rematch={rematch} team={team} voterId={voterId} hostStatus={rematchStatus}
        reconnecting={reconnecting || hostAway} pointsCard={pointsCard} onChoose={onChooseRematch} />,
    );
  }

  if (live && (!team || (seatingOpen && !practicing))) {
    return roomController(
      <ControllerSeats team={team} openSeats={openSeats} roster={roster} seatingOpen={seatingOpen} matchFormat={matchFormat}
        busy={leaving ? "leave" : changingSide} reconnecting={reconnecting} hostAway={hostAway} error={error}
        rematchStatus={rematchStatus} playerId={voterId} onPickSide={onPickSide} />,
    );
  }

  const entry = mode === "fallback" ? (
    <>
      <p role="status">For fullscreen on iPhone, open this page in Safari and choose Share → Add to Home Screen.</p>
      <button className="button" type="button" onPointerDown={continueACB} onClick={continueACB}>Continue in browser</button>
    </>
  ) : <button className="button" type="button" onClick={enterACB}>Enter controller</button>;

  if (ballot) {
    return roomController(<ControllerBallot ballot={ballot} round={betweenRounds} voterId={voterId} team={team}
      reconnecting={reconnecting || hostAway} onVote={onVote} />);
  }

  if (betweenRounds) {
    return roomController(
      <ControllerRoundBreak round={betweenRounds} countdown={countdown}
        reconnecting={reconnecting || hostAway} error={error} pointsCard={pointsCard} onReady={onReady} />,
    );
  }

  if (matchPaused && !connectionPaused) {
    return roomController(
      <section className="controller-ballot" aria-label="Match paused">
        <h1>Match paused</h1>
        <StatusMessage kind="waiting">Waiting for the host to resume on the TV.</StatusMessage>
      </section>,
    );
  }

  const roomStatus = error || (hostAway ? "TV disconnected. Stay here to reconnect." : reconnecting ? "Reconnecting…"
    : voteStatus || switcherooStatus(switcherooCue) || (roundResumed ? "Ready to steer." : playingMode)
      || (practicing ? "Practice steering" : null));
  const statusRole = error ? "alert" : "status";
  const latestCue = shownFeedback.denial || shownFeedback.confirmations.at(-1);
  const latestAction = buttons.find(function cueButtonCB(button) { return button.id === latestCue?.actionId; });

  const controls = (
    <>
      <p className="controller-portrait">
        <span className="icon" translate="no" aria-hidden="true">screen_rotation</span>
        <span>Turn your phone sideways</span>
        {roomStatus && <span className="controller-portrait-status" role={statusRole}>{roomStatus}</span>}
        {roundPaused && countdown && <span className="controller-portrait-status numbers">Starts in {countdown}</span>}
      </p>
      {!active ? (
        <div className="controller-landscape controller-setup">
          <Link className="button button-text" to="/">Back to home</Link>
          <h1>Controller preview</h1>
          <p>{buttonSteering ? "Try the direction buttons and actions on this phone." : "Try the stick and buttons on this phone."}</p>
          {entry}
        </div>
      ) : (
        <div className="controller-landscape controller-inputs" data-left-handed={leftHanded} onContextMenu={contextMenuACB}>
          {buttonSteering ? (
            <div className="controller-directions" role="group" aria-label="Direction buttons" aria-disabled={directionsDisabled}>
              {roomStatus && <p className="controller-room-status" role={statusRole}>{roomStatus}</p>}
              {directions.map(function directionCB({ id, label }) {
                return (
                  <button key={id} type="button" className="controller-direction" value={id}
                    data-held={direction === id} disabled={directionsDisabled}
                    onPointerDown={directionDownACB} onPointerUp={directionReleaseACB}
                    onPointerCancel={directionReleaseACB} onLostPointerCapture={directionReleaseACB}
                    onKeyDown={directionKeyDownACB} onKeyUp={directionKeyUpACB} onBlur={directionBlurACB}>
                    <span className="icon" translate="no" aria-hidden="true">{"keyboard_arrow_" + id}</span>
                    {label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="controller-stick" role="group" aria-label={"Joystick: " + direction}
              aria-disabled={inputPaused} data-dragging={Boolean(stick)}
              onPointerDown={stickDownACB} onPointerMove={stickMoveACB} onPointerUp={stickReleaseACB}
              onPointerCancel={stickReleaseACB} onLostPointerCapture={stickReleaseACB}>
              <div className="controller-stick-pad" ref={stickPad}>
                {roomStatus && <p className="controller-room-status" role={statusRole}>{roomStatus}</p>}
                <span className="controller-stick-guide" aria-hidden="true">
                  <span className="icon" translate="no">keyboard_arrow_up</span>
                  <span className="icon" translate="no">keyboard_arrow_left</span>
                  <span className="icon" translate="no">keyboard_arrow_right</span>
                  <span className="icon" translate="no">keyboard_arrow_down</span>
                </span>
                <span className="controller-stick-label">Drag to steer</span>
                <span className="controller-stick-ring" aria-hidden="true"
                  style={stick ? { "--stick-x": stick.x + "px", "--stick-y": stick.y + "px" } : undefined}>
                  <span className="controller-stick-thumb"
                    style={stick ? { transform: "translate(" + stick.dx + "px, " + stick.dy + "px)" } : undefined} />
                </span>
              </div>
            </div>
          )}
          <div className="controller-actions" data-count={buttons.length} role="group" aria-label="Actions">
            {!buttons.length && !practicing && !roundPaused && <StatusMessage kind={actionPanel?.loading ? "loading" : "empty"}>
              {actionPanel?.loading ? "Getting actions from the TV…" : "This mode has no actions."}
            </StatusMessage>}
            {buttons.map(function actionButtonCB(button, index) {
              const statusId = "controller-action-state-" + index;
              const confirmation = shownFeedback.confirmations.find(function matchesCB(event) { return event.actionId === button.id; });
              const denial = shownFeedback.denial?.actionId === button.id ? shownFeedback.denial : null;
              const cue = denial || confirmation;
              const status = actionStatus(button, denial);
              const unavailableAction = button.state === "spent" || button.state === "cooldown";
              return (
                <button key={button.slot ?? index} type="button" value={button.id} aria-label={button.label}
                  aria-describedby={status ? statusId : undefined} aria-disabled={unavailableAction || undefined}
                  className="controller-action" data-held={Boolean(heldActions[button.id])}
                  data-action-state={button.state}
                  disabled={inputPaused || waitingForNextMatch} onClick={actionClickACB}
                  onPointerDown={actionDownACB} onPointerUp={actionReleaseACB}
                  onPointerCancel={actionReleaseACB} onLostPointerCapture={actionReleaseACB}
                  onKeyDown={actionKeyDownACB} onKeyUp={actionKeyUpACB} onBlur={actionBlurACB}>
                  <span className="controller-action-face">
                    <span className="controller-action-icon" aria-hidden="true">
                      <span className="icon" translate="no">{button.icon}</span>
                      {button.state === "cooldown" && <span className="controller-action-meter"
                        style={{ "--cooldown-progress": (button.cooldownProgress ?? 0) * 100 + "%" }} />}
                    </span>
                    <span>{button.label}</span>
                    {status && <span className="controller-action-state" id={statusId}>{status}</span>}
                  </span>
                  {/* A refused press only gets the red ring here. The status line above says why. */}
                  {cue && <span key={cue.id} aria-hidden="true" className="controller-action-feedback"
                    data-feedback={denial ? "denied" : "confirmed"}>{!denial && "Counted"}</span>}
                </button>
              );
            })}
          </div>
          <div className="visually-hidden" role="status">
            {latestAction && <span key={latestCue.id}>
              {latestAction.label + (shownFeedback.denial ? ". " + actionStatus(latestAction, shownFeedback.denial) : " counted")}
            </span>}
          </div>
          <Countdown value={countdown} compact />
        </div>
      )}
    </>
  );
  return live ? roomController(controls) : (
    <main ref={screen} className="controller" aria-label="Push/Pull controller preview">{controls}</main>
  );
}
