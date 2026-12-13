// Model: lists the rules a round can use and adapts Double Snake to the shared interface.
import {
  COLUMNS, ROWS, ROUND_SECONDS, TICK_MS, combineSticks, createRound, timeOutRound,
} from "./doubleSnakeRules.js";
import { doubleSnakeActions } from "./doubleSnakeActions.js";
import { DOUBLE_SNAKE_WEATHER, weatherStep } from "./demoWeather.js";

export const DOUBLE_SNAKE = "double-snake";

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
};

const modes = new Map([[doubleSnake.id, doubleSnake]]);

export function getRoundMode(id) {
  return modes.get(id);
}

export function enabledRoundModeIds() {
  return [...modes.keys()];
}
