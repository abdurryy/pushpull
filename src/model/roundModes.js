// Model: lists the rules a round can use and adapts Double Snake to the shared interface.
import { chooseBallotModes } from "./ballot.js";
import { inSyncActions } from "./inSyncActions.js";
import { combineInSyncSticks, createInSyncRound, IN_SYNC, inSyncStopReason, stepInSyncRound } from "./inSyncRules.js";
import { checkpointChaseActions } from "./checkpointChaseActions.js";
import { hotAppleActions } from "./hotAppleActions.js";
import {
  createHotAppleRound, HOT_APPLE_IDLE_TICKS, HOT_APPLE_SECONDS, stepHotAppleRound, timeOutHotAppleRound,
} from "./hotAppleRules.js";
import {
  CHECKPOINT_COUNT, checkpointMarkers, createCheckpointRound, stepCheckpointRound, timeOutCheckpointRound,
} from "./checkpointChaseRules.js";
import {
  COLUMNS, ROWS, ROUND_SECONDS, TICK_MS, combineSticks, createRound, timeOutRound,
} from "./doubleSnakeRules.js";
import { doubleSnakeActions } from "./doubleSnakeActions.js";
import { CLOSING_WALLS, createClosingWallsRound, stepClosingWallsRound } from "./closingWallsRules.js";
import { closingWallsActions } from "./closingWallsActions.js";
import { DOUBLE_SNAKE_WEATHER, weatherStep } from "./demoWeather.js";
import { orchardSprintActions } from "./orchardSprintActions.js";
import { WINNING_PICKUPS, createOrchardRound, stepOrchardRound, timeOutOrchardRound } from "./orchardSprintRules.js";

import { createSwitcherooRound, stepSwitcherooRound, switcherooPhase, switcherooSteering } from "./switcherooRules.js";
import { switcherooActions } from "./switcherooActions.js";

import { createWraparoundRound, stepWraparoundRound } from "./wraparoundRules.js";
import { wraparoundActions } from "./wraparoundActions.js";
import { checkpointNight, closingRain, inSyncRain, switcherooNight, wrapRain } from "./modeWeatherCues.js";

export const SWITCHEROO = "switcheroo";
export const DOUBLE_SNAKE = "double-snake";
export const CHECKPOINT_CHASE = "checkpoint-chase";
export const HOT_APPLE = "hot-apple";
export const ORCHARD_SPRINT = "orchard-sprint";
export const WRAPAROUND = "wraparound";
// The Lucky Box pilot stays opt-in: no default mode list picks it until #106 records the decision.
export const ORCHARD_SPRINT_CRATES = "orchard-sprint-crates";

const closingWalls = {
  id: CLOSING_WALLS,
  label: "Closing Walls",
  rule: "Stay inside the dashed boundary before the walls close.",
  goal: "Keep every part of your snake inside the safe area.",
  columns: COLUMNS,
  rows: ROWS,
  seconds: ROUND_SECONDS,
  tickMs: TICK_MS,
  weather: ["wet"],
  weatherCues: closingRain,
  combineSticks,
  setup: createClosingWallsRound,
  step(round, { inputs, tick, random, actions, wallRespawn = true }) {
    return stepClosingWallsRound(round, inputs, tick, random, actions, wallRespawn);
  },
  timeout: timeOutRound,
  actions: closingWallsActions,
  crate: null,
};

const doubleSnake = {
  id: DOUBLE_SNAKE,
  label: "Double Snake",
  // The pre-round TV card (#104): one-line rule, and the goal that stays on screen during the round.
  rule: "Eat apples to grow. Outlast the other team.",
  goal: "Don't crash, and be the longer snake when time runs out.",
  columns: COLUMNS,
  rows: ROWS,
  seconds: ROUND_SECONDS,
  tickMs: TICK_MS,
  weather: DOUBLE_SNAKE_WEATHER,
  combineSticks,
  setup: createRound,
  step(round, { inputs, weather, tick, random, actions, wallRespawn = true }) {
    return weatherStep(round, inputs, weather, tick, random, actions, wallRespawn);
  },
  timeout: timeOutRound,
  actions: doubleSnakeActions,
  crate: "lucky",
};

const inSync = {
  id: IN_SYNC,
  label: "In Sync",
  rule: "Both teammates must push in the same direction to move their snake.",
  goal: "Move together and outlast the other team.",
  columns: COLUMNS,
  rows: ROWS,
  seconds: ROUND_SECONDS,
  tickMs: TICK_MS,
  weather: ["wet"],
  weatherCues: inSyncRain,
  combineSticks: combineInSyncSticks,
  stopReason: inSyncStopReason,
  setup: createInSyncRound,
  step(round, { inputs, random, actions, wallRespawn = true }) {
    return stepInSyncRound(round, inputs, random, actions, wallRespawn);
  },
  timeout: timeOutRound,
  actions: inSyncActions,
  crate: "lucky",
};

// A race to five apples. Rain affects apple placement.
const orchardSprint = {
  id: ORCHARD_SPRINT,
  label: "Orchard Sprint",
  rule: "Race for the apples. A crash sends your snake back to the start.",
  goal: "Reach five apples first, or lead when time runs out.",
  columns: COLUMNS,
  rows: ROWS,
  seconds: ROUND_SECONDS,
  tickMs: TICK_MS,
  weather: ["wet"],
  combineSticks,
  setup: createOrchardRound,
  step(round, { inputs, random, actions, weather, wallRespawn = true }) {
    return stepOrchardRound(round, inputs, random, actions, { weather, wallRespawn });
  },
  timeout: timeOutOrchardRound,
  actions: orchardSprintActions,
  // The score bar counts apples toward this goal. No crate in the default version.
  pickupGoal: WINNING_PICKUPS,
  crate: null,
};

// The same race with one neutral crate per round that refills a spent action.
const orchardSprintCrates = {
  ...orchardSprint,
  id: ORCHARD_SPRINT_CRATES,
  crate: "refill",
  rule: "Race for the apples. One crate per round gives a used action back.",
  step(round, { inputs, random, actions, weather, tick, wallRespawn = true }) {
    return stepOrchardRound(round, inputs, random, actions, { crates: true, weather, tick, wallRespawn });
  },
};

const switcheroo = {
  id: SWITCHEROO,
  label: "Switcheroo",
  rule: "One teammate's up, down, left and right all reverse after the warning.",
  goal: "Keep guiding the snake together and outlast the other team.",
  columns: COLUMNS,
  rows: ROWS,
  seconds: ROUND_SECONDS,
  tickMs: TICK_MS,
  weather: ["night"],
  weatherCues: switcherooNight,
  combineSticks,
  setup: createSwitcherooRound,
  step(round, { wallRespawn = true, ...context }) {
    return stepSwitcherooRound(round, { ...context, wallRespawn });
  },
  timeout: timeOutRound,
  actions: switcherooActions,
  switcherooPhase,
  steeringInputs: switcherooSteering,
  crate: "lucky",
};

const checkpointChase = {
  id: CHECKPOINT_CHASE,
  label: "Checkpoint Chase",
  rule: "Race through your checkpoints in order. A crash costs the round.",
  goal: "Clear all three checkpoints first, or lead when time runs out.",
  columns: COLUMNS,
  rows: ROWS,
  seconds: ROUND_SECONDS,
  tickMs: TICK_MS,
  weather: ["night"],
  weatherCues: checkpointNight,
  combineSticks,
  setup: createCheckpointRound,
  step(round, { inputs, actions, wallRespawn = true }) {
    return stepCheckpointRound(round, inputs, actions, wallRespawn);
  },
  timeout: timeOutCheckpointRound,
  actions: checkpointChaseActions,
  checkpointGoal: CHECKPOINT_COUNT,
  // The board's checkpoint symbols, with their labels and which one is next (#148).
  checkpointMarkers,
  crate: null,
};

const hotApple = {
  id: HOT_APPLE,
  label: "Hot Apple",
  rule: "Carry the apple to the marked quarter. Keep moving inside it to hold on.",
  goal: "Hold the apple longer in total than the other team before time runs out.",
  columns: COLUMNS,
  rows: ROWS,
  seconds: HOT_APPLE_SECONDS,
  tickMs: TICK_MS,
  weather: ["wind"],
  combineSticks,
  setup: createHotAppleRound,
  step(round, { inputs, random, actions, weather, tick, wallRespawn = true }) {
    return stepHotAppleRound(round, inputs, random, actions, { wind: weather?.wind, tick, wallRespawn });
  },
  timeout: timeOutHotAppleRound,
  actions: hotAppleActions,
  idleDropTicks: HOT_APPLE_IDLE_TICKS,
  // The loose apple is the one to grab and hold, so the board marks it as hot (#148).
  appleKind: "hot",
  crate: null,
};

const wraparound = {
  id: WRAPAROUND,
  label: "Wraparound",
  rule: "Cross an edge to come out on the opposite side.",
  goal: "Keep the exit clear and outlast the other team.",
  columns: COLUMNS,
  rows: ROWS,
  seconds: ROUND_SECONDS,
  tickMs: TICK_MS,
  weather: ["wet"],
  weatherCues: wrapRain,
  combineSticks,
  setup: createWraparoundRound,
  step(round, { inputs, random, actions }) {
    return stepWraparoundRound(round, inputs, random, actions);
  },
  timeout: timeOutRound,
  actions: wraparoundActions,
  crate: null,
};

const modes = new Map([
  [doubleSnake.id, doubleSnake],
  [orchardSprint.id, orchardSprint],
  [closingWalls.id, closingWalls],
  [orchardSprintCrates.id, orchardSprintCrates],
  [switcheroo.id, switcheroo],
  [inSync.id, inSync],
  [checkpointChase.id, checkpointChase],
  [hotApple.id, hotApple],
  [wraparound.id, wraparound],
]);

export function getRoundMode(id) {
  return modes.get(id);
}

// Every registered mode, so tests can check each one has its TV rules card (#104).
export function allRoundModes() {
  return [...modes.values()];
}

// The approved modes that have no rules yet (#81). Their one-line rules come from each mode's issue (#84–#89).
const plannedModes = [
  { id: "wraparound", label: "Wraparound", rule: "Cross an edge to come back on the opposite side." },
  { id: "in-sync", label: "In Sync", rule: "Your snake moves only when both sticks agree." },
  { id: "closing-walls", label: "Closing Walls", rule: "The board shrinks. Escape before the wall closes in." },
  { id: "switcheroo", label: "Switcheroo", rule: "Now and then all four directions reverse for one teammate." },
];

// The mode picker's catalogue (#136): every approved mode, with playable set only for modes that have rules.
// The Lucky Box pilot stays out, like it does from the vote.
export function modeCatalogue() {
  const built = [doubleSnake, orchardSprint, checkpointChase, hotApple].map(function builtModeCB(mode) {
    return { id: mode.id, label: mode.label, rule: mode.rule, playable: true };
  });
  const planned = plannedModes.map(function plannedModeCB(mode) {
    return { ...mode, playable: modes.has(mode.id) };
  });
  return [...built, ...planned];
}

export function roundVoteChoices(preferred, rounds = {}, forcePreferred = false) {
  const available = [...modes.keys()].filter(id => id !== ORCHARD_SPRINT_CRATES || id === preferred);
  const history = Object.values(rounds).filter(round => round.voteResult && Number.isFinite(round.countdownEndsAt))
    .sort((a, b) => a.countdownEndsAt - b.countdownEndsAt);
  const lastPlayed = history.at(-1)?.voteResult.modeId;
  const currentSeries = history.slice(history.findLastIndex(round => round.matchComplete) + 1);
  const offered = {};
  for (const round of currentSeries) {
    for (const id of Object.values(round.choices)) offered[id] = (offered[id] ?? 0) + 1;
  }
  return chooseBallotModes(available, Math.random, {
    preferred: !currentSeries.length || forcePreferred ? preferred : undefined,
    lastPlayed: forcePreferred && preferred === lastPlayed ? undefined : lastPlayed,
    offered,
  });
}

// QA can enumerate registered modes, including opt-in modes when requested.
export function listRoundModes({ includePilots = false } = {}) {
  return [...modes.values()].filter(function releasedCB(mode) {
    return includePilots || mode.id !== ORCHARD_SPRINT_CRATES;
  });
}
