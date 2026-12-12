// Model: owns the keyboard demo state and starts the clock as a MobX side effect.
import { makeAutoObservable, reaction } from "mobx";
import { ROUND_SECONDS } from "./doubleSnakeRules.js";
import { roundWeather } from "./demoWeather.js";
import { DOUBLE_SNAKE, getRoundMode } from "./roundModes.js";
import {
  advanceRoundActions, grantRoundActions, keyboardTeamSeats, roundActionSnapshot, startRoundActions,
} from "./roundActions.js";
import { checkTestRound, testSticks } from "./roomTestScenario.js";
import { startTeamwork, teamworkEvents } from "./teamworkEvents.js";

export const keyGroups = [
  { player: "A1", keys: ["W", "A", "S", "D"], codes: ["KeyW", "KeyA", "KeyS", "KeyD"] },
  { player: "A2", keys: ["T", "F", "G", "H"], codes: ["KeyT", "KeyF", "KeyG", "KeyH"] },
  { player: "B1", keys: ["I", "J", "K", "L"], codes: ["KeyI", "KeyJ", "KeyK", "KeyL"] },
  { player: "B2", keys: ["↑", "←", "↓", "→"], codes: ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"] },
];
// Each action slot has a row of four keys, one column per player.
const actionKeys = [
  ["Digit1", "Digit5", "KeyZ", "KeyB"], ["Digit2", "Digit6", "KeyX", "KeyN"],
  ["Digit3", "Digit7", "KeyC", "KeyM"], ["Digit4", "Digit8", "KeyV", "Comma"],
];
export const roundActionKeys = actionKeys.flat();
const directionsByKey = ["up", "left", "down", "right"];
const KEPT_EVENTS = 8;
const LUCKY_NOTICE_TICKS = 18;

// True when two teammates push opposite ways, so their snake stops.
function sticksCancel(combineSticks, first, second) {
  return Boolean(first && second && combineSticks && !combineSticks(first, second));
}

function outcomeEvent(outcome) {
  return outcome === "tie" ? { kind: "tie" } : { kind: "win", team: outcome };
}

export function makeDemoModel(findMode = getRoundMode) {
  return makeAutoObservable({
    round: null,
    modeId: null,
    roundActions: null,
    keyboardPresses: [],
    heldActionKeys: [],

    get mode() { return findMode(this.modeId); },

    get actionSnapshot() {
      if (!this.roundActions || this.testId) return null;
      return { ...roundActionSnapshot(this.roundActions, this.ticks, this.events), active: this.playing };
    },
    pressed: [],
    seconds: ROUND_SECONDS,
    deadline: 0,
    roundNumber: 0,
    remoteRoom: null,
    interruptedRoomRound: null,
    restoredRoomRound: null,
    testId: null,
    regularScore: undefined,
    ticks: 0,
    weather: null,
    events: [],
    // What each team's two players did last tick, for the tug and in-sync moments (#149).
    teamwork: startTeamwork(),
    eventCount: 0,
    luckyResult: null,
    crashed: [],
    soundOn: true,

    get playing() {
      return Boolean(this.round && !this.round.outcome);
    },

    // What a reload of the TV should bring back for the hosted room: the completed score and round number,
    // and whether a round was running. A running round then ends without a point, as after a lost connection (#92).
    get roomProgress() {
      const code = this.remoteRoom?.code;
      if (!code || this.testId) return null;
      if (this.interruptedRoomRound?.code === code) return { ...this.interruptedRoomRound, interrupted: true };
      if (!this.round) return null;
      if (this.round.outcome) return { code, score: this.round.score, roundNumber: this.roundNumber, interrupted: false };
      return { code, score: this.round.score, roundNumber: this.roundNumber - 1, interrupted: true };
    },

    get inputs() {
      if (this.testId && this.playing) return testSticks(this.ticks);
      if (this.remoteRoom) return this.remoteRoom.steering;
      const latestFirst = this.pressed.slice().reverse();
      return keyGroups.map(function directionForPlayerCB(group) {
        const key = latestFirst.find(function isPlayerKeyCB(code) { return group.codes.includes(code); });
        return directionsByKey[group.codes.indexOf(key)] || null;
      });
    },

    get teamACancelled() {
      const [first, second] = this.inputs;
      return sticksCancel(this.mode?.combineSticks, first, second);
    },

    // The board's view of the round: each snake with its team, whether it crashed, where its team is
    // steering right now (its eyes look there before the next tick) and whether the teammates pull apart.
    get boardSnakes() {
      const { round, mode } = this;
      const crashed = this.crashed;
      const inputs = this.teamInputs;
      if (!round) return [];
      return ["a", "b"].map(function snakeForTeamCB(team) {
        const snake = round[team];
        const [first, second] = inputs[team];
        return {
          team,
          ...snake,
          crashed: crashed.includes(team),
          looking: snake.frozenTicks ? snake.heading : mode.combineSticks(first, second, snake.heading) || snake.heading,
          torn: !snake.frozenTicks && sticksCancel(mode.combineSticks, first, second),
        };
      });
    },

    get boardApples() {
      return this.round?.apple ? [this.round.apple] : [];
    },

    // Each team's two sticks, so the board can show both teammates' directions.
    get teamInputs() {
      const [a1, a2, b1, b2] = this.inputs;
      return { a: [a1, a2], b: [b1, b2] };
    },

    get teamBCancelled() {
      const [, , first, second] = this.inputs;
      return sticksCancel(this.mode?.combineSticks, first, second);
    },

    startRound(modeId, weatherResult, remoteRoom = null) {
      const mode = findMode(modeId);
      if (!mode || this.playing) return;
      if (remoteRoom && !remoteRoom.canStart) return;
      const test = remoteRoom?.activeTest;
      if (test && test.phase !== "ready") return;
      const savedRound = remoteRoom ? this.savedRoundFor(remoteRoom.code) : null;
      if (remoteRoom && !test) {
        this.interruptedRoomRound = null;
        this.restoredRoomRound = null;
      }
      this.remoteRoom = remoteRoom;
      this.testId = test?.id ?? null;
      this.clearKeys();
      this.events = [];
      this.modeId = mode.id;
      this.roundActions = startRoundActions(crypto.randomUUID(), mode);
      this.seconds = mode.seconds;
      this.deadline = performance.now() + mode.seconds * 1000;
      this.ticks = 0;
      this.weather = test ? null : roundWeather(weatherResult, mode.weather);
      this.round = test ? mode.setup(undefined, () => 0) : mode.setup(savedRound?.score ?? this.regularScore);
      this.roundNumber = (savedRound?.roundNumber ?? this.roundNumber) + 1;
      this.crashed = [];
      this.teamwork = startTeamwork();
      this.luckyResult = null;
      this.addEvents([{ kind: "go" }]);
      if (test) remoteRoom.reportTestPhase(test.id, "cancelling");
    },

    startRoomTest(room, id) {
      if (!room.canStart || room.activeTest?.id !== id || room.activeTest.phase !== "ready") return;
      // A test reserves an empty room. A round left running after the last player left can end here.
      if (this.playing) this.stopTestRound();
      this.startRound(DOUBLE_SNAKE, null, room);
    },

    // Gives each event a new id (the board and the sounds play each id once) and keeps only the latest few.
    addEvents(events) {
      const firstId = this.eventCount + 1;
      const numbered = events.map(function numberEventCB(event, index) {
        return { ...event, id: firstId + index };
      });
      this.eventCount += events.length;
      this.events = [...this.events, ...numbered].slice(-KEPT_EVENTS);
      const lucky = numbered.findLast(function isLuckyCB(event) { return event.outcome; });
      if (lucky) this.luckyResult = { ...lucky, until: this.ticks + LUCKY_NOTICE_TICKS };
    },

    toggleSound() {
      this.soundOn = !this.soundOn;
    },

    changeKey(code, down) {
      if (!this.playing || this.remoteRoom) return;
      if (roundActionKeys.includes(code)) {
        this.changeActionKey(code, down);
        return;
      }
      const index = this.pressed.indexOf(code);
      if (down && index === -1) this.pressed.push(code);
      if (!down && index !== -1) this.pressed.splice(index, 1);
    },

    changeActionKey(code, down) {
      const held = this.heldActionKeys.includes(code);
      if (!down) {
        this.heldActionKeys = this.heldActionKeys.filter(function otherKeyCB(key) { return key !== code; });
        return;
      }
      if (held) return;
      this.heldActionKeys.push(code);
      const player = actionKeys.findIndex(function playerKeyCB(keys) { return keys.includes(code); });
      const team = player < 2 ? "a" : "b";
      const slot = actionKeys[player].indexOf(code);
      const actionId = this.roundActions[team][slot]?.action.id;
      if (!actionId) return;
      this.keyboardPresses.push({
        id: crypto.randomUUID(), roundId: this.roundActions.id, modeId: this.modeId,
        team, seat: keyboardTeamSeats()[team][player % 2], actionId,
      });
    },

    clearKeys() {
      this.pressed = [];
      this.heldActionKeys = [];
      this.keyboardPresses = [];
    },

    interruptRound() {
      if (!this.playing || !this.remoteRoom?.code) return;
      // Preserve the completed rounds when the board returns to the lobby.
      if (!this.testId || this.interruptedRoomRound?.code !== this.remoteRoom.code) {
        this.interruptedRoomRound = {
          code: this.remoteRoom.code,
          score: this.testId ? this.regularScore ?? { a: 0, b: 0 } : this.round.score,
          roundNumber: this.roundNumber - 1,
        };
      }
      this.round = null;
      this.roundActions = null;
      this.events = [];
      this.luckyResult = null;
      this.crashed = [];
    },

    // The score and round number the next round in this room continues from, or null for a fresh match.
    savedRoundFor(code) {
      if (this.interruptedRoomRound?.code === code) return this.interruptedRoomRound;
      if (this.restoredRoomRound?.code === code) return this.restoredRoomRound;
      return null;
    },

    // After a reload, continue the hosted match from the progress the room saved. It is kept per room code and used
    // only when that room starts a round, so a keyboard round that happens to be running can't lose it.
    restoreRoomProgress(progress) {
      if (!Number.isInteger(progress.roundNumber) || typeof progress.score?.a !== "number"
        || typeof progress.score?.b !== "number") return;
      const saved = { code: progress.code, score: { a: progress.score.a, b: progress.score.b }, roundNumber: progress.roundNumber };
      if (progress.interrupted) this.interruptedRoomRound = saved;
      else this.restoredRoomRound = saved;
    },

    leaveDemo() {
      this.clearKeys();
      this.remoteRoom = null;
      this.testId = null;
      this.regularScore = undefined;
      this.modeId = null;
      this.roundActions = null;
      this.round = null;
      this.seconds = ROUND_SECONDS;
      this.roundNumber = 0;
      this.weather = null;
      this.luckyResult = null;
    },

    tick() {
      if (!this.playing) return;
      if (this.testId && (!this.remoteRoom.connected || this.remoteRoom.room?.hostOnline !== true
        || this.remoteRoom.activeTest?.id !== this.testId)) {
        this.stopTestRound();
        return;
      }
      this.seconds = Math.max(0, Math.ceil((this.deadline - performance.now()) / 1000));
      let accepted = [];
      let moments = [];
      if (this.seconds === 0) {
        this.round = this.mode.timeout(this.round);
      } else {
        const inputs = this.inputs;
        this.ticks += 1;
        if (this.luckyResult?.until <= this.ticks) this.luckyResult = null;
        const { state, accepted: actions } = advanceRoundActions(this.roundActions, {
          inputs, round: this.round, tick: this.ticks,
          seats: this.remoteRoom?.roundActionSeats ?? keyboardTeamSeats(),
          presses: this.remoteRoom?.roundActionPresses ?? this.keyboardPresses,
        });
        this.keyboardPresses = [];
        accepted = actions;
        const { actionGrants, ...round } = this.mode.step(this.round, {
          inputs, weather: this.weather, tick: this.ticks, actions,
        });
        this.round = round;
        this.roundActions = grantRoundActions(state, actionGrants);
        const teamwork = teamworkEvents(this.teamwork, this.teamInputs, round, this.mode.combineSticks);
        this.teamwork = teamwork.state;
        moments = teamwork.events;
      }
      if (this.testId) {
        const phase = checkTestRound(this.round, this.ticks);
        if (phase) this.remoteRoom.reportTestPhase(this.testId, phase);
        if (phase === "failed" && this.playing) {
          this.stopTestRound();
          return;
        }
      } else if (this.round.outcome) {
        this.regularScore = this.round.score;
      }
      const events = [...accepted, ...this.round.stepEvents];
      this.crashed = events.filter(function isCrashCB(event) { return event.kind === "crash"; })
        .map(function teamCB(event) { return event.team; });
      // A crash says enough: the crashed team's tug or in-sync moment would only cover it.
      const crashed = this.crashed;
      events.push(...moments.filter(function notCrashedCB(moment) { return !crashed.includes(moment.team); }));
      if (this.round.outcome) events.push(outcomeEvent(this.round.outcome));
      if (events.length) this.addEvents(events);
    },

    stopTestRound() {
      this.round = null;
      this.roundActions = null;
      this.testId = null;
      this.seconds = ROUND_SECONDS;
      this.crashed = [];
    },
  }, {}, { autoBind: true });
}

export const demoModel = makeDemoModel();

// True when two saved progress records hold the same score, round number and interruption (or both are null).
function sameProgress(first, second) {
  return first?.code === second?.code && first?.roundNumber === second?.roundNumber
    && first?.interrupted === second?.interrupted
    && first?.score.a === second?.score.a && first?.score.b === second?.score.b;
}

// Side effects between the rounds and the hosted room: save the progress whenever it changes,
// and take it back once the room reopens after a reload. index.jsx connects this once.
export function connectRoomProgress(room) {
  const stopSaving = reaction(
    function progressACB() { return demoModel.roomProgress; },
    function saveProgressACB(progress) {
      if (progress) room.setMatchProgress(progress);
    },
    // The round changes every tick. Save only when the score, round number or interruption changes.
    { equals: sameProgress },
  );
  const stopRestoring = reaction(
    function restoredProgressACB() { return room.restoredProgress; },
    function restoreProgressACB(progress) {
      if (progress) demoModel.restoreRoomProgress(progress);
    },
  );
  return function disconnectACB() {
    stopSaving();
    stopRestoring();
  };
}

let clock;
const stopHostRecovery = reaction(
  function readHostRecoveryACB() {
    return demoModel.playing && Boolean(demoModel.remoteRoom?.code) && demoModel.remoteRoom.reconnectingHost;
  },
  function interruptOnHostLossACB(reconnecting) {
    if (reconnecting) demoModel.interruptRound();
  },
);
const stopClock = reaction(
  function readPlayingACB() { return demoModel.playing; },
  function syncClockACB(playing) {
    clearInterval(clock);
    if (playing) clock = setInterval(demoModel.tick, demoModel.mode.tickMs);
  },
);

export function connectRoundActionSync(model) {
  // Publish only when the slots or the latest action events change.
  let publishedRoom;
  return reaction(
    function readActionsACB() {
      const room = model.remoteRoom;
      return room?.actionHostEpoch && model.actionSnapshot
        ? { code: room.code, epoch: room.actionHostEpoch, snapshot: model.actionSnapshot }
        : null;
    },
    function syncActionsACB(next, previous) {
      const room = model.remoteRoom;
      if (previous && previous.code !== next?.code) publishedRoom?.publishRoundActions(null, previous.epoch);
      if (next) room.publishRoundActions(next.snapshot, next.epoch);
      publishedRoom = next ? room : null;
    },
    {
      equals(first, second) {
        return JSON.stringify(first) === JSON.stringify(second);
      },
    },
  );
}

const stopActionSync = connectRoundActionSync(demoModel);

if (import.meta.hot) {
  import.meta.hot.dispose(function stopClockACB() {
    clearInterval(clock);
    stopHostRecovery();
    stopClock();
    stopActionSync();
  });
}
