// Model: lists the rules a round can use and adapts Double Snake to the shared interface.
import {
  COLUMNS, ROWS, ROUND_SECONDS, TICK_MS, combineSticks, createRound, timeOutRound,
} from "./doubleSnakeRules.js";
import { doubleSnakeActions } from "./doubleSnakeActions.js";
import { CLOSING_WALLS, createClosingWallsRound, stepClosingWallsRound } from "./closingWallsRules.js";
import { closingWallsActions } from "./closingWallsActions.js";
import { DOUBLE_SNAKE_WEATHER, weatherStep } from "./demoWeather.js";
import { orchardSprintActions } from "./orchardSprintActions.js";
import { WINNING_PICKUPS, createOrchardRound, stepOrchardRound, timeOutOrchardRound } from "./orchardSprintRules.js";

export const DOUBLE_SNAKE = "double-snake";
export const ORCHARD_SPRINT = "orchard-sprint";
// The Lucky Box pilot stays opt-in: no default mode list picks it until #106 records the decision.
export const ORCHARD_SPRINT_CRATES = "orchard-sprint-crates";

const closingWalls = {
  id: CLOSING_WALLS,
  label: "Closing Walls",
  columns: COLUMNS,
  rows: ROWS,
  seconds: ROUND_SECONDS,
  tickMs: TICK_MS,
  weather: [],
  combineSticks,
  setup: createClosingWallsRound,
  step(round, { inputs, tick, random, actions }) {
    return stepClosingWallsRound(round, inputs, tick, random, actions);
  },
  timeout: timeOutRound,
  actions: closingWallsActions,
  crate: null,
};

const doubleSnake = {
  id: DOUBLE_SNAKE,
  label: "Double Snake",
  columns: COLUMNS,
  rows: ROWS,
  seconds: ROUND_SECONDS,
  tickMs: TICK_MS,
  weather: DOUBLE_SNAKE_WEATHER,
  combineSticks,
  setup: createRound,
  step(round, { inputs, weather, tick, random, actions }) {
    return weatherStep(round, inputs, weather, tick, random, actions);
  },
  timeout: timeOutRound,
  actions: doubleSnakeActions,
  crate: "lucky",
};

// A race to five apples on a calm board: no weather, so a crash is always the team's own doing.
const orchardSprint = {
  id: ORCHARD_SPRINT,
  label: "Orchard Sprint",
  columns: COLUMNS,
  rows: ROWS,
  seconds: ROUND_SECONDS,
  tickMs: TICK_MS,
  weather: [],
  combineSticks,
  setup: createOrchardRound,
  step(round, { inputs, random, actions }) {
    return stepOrchardRound(round, inputs, random, actions);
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
  step(round, { inputs, random, actions, tick }) {
    return stepOrchardRound(round, inputs, random, actions, { crates: true, tick });
  },
};

const modes = new Map([
  [doubleSnake.id, doubleSnake],
  [orchardSprint.id, orchardSprint],
  [closingWalls.id, closingWalls],
  [orchardSprintCrates.id, orchardSprintCrates],
]);

export function getRoundMode(id) {
  return modes.get(id);
}

// Until #130 adds the ballot, the host screen offers the mode it opened, or Double Snake in the lobby.
export function roundVoteChoices(modeId = DOUBLE_SNAKE) {
  return modes.has(modeId) ? [modeId] : [];
}
