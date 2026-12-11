// Model: lists the rules a round can use and adapts Double Snake to the shared interface.
import {
  COLUMNS, ROWS, ROUND_SECONDS, TICK_MS, combineSticks, createRound, timeOutRound,
} from "./doubleSnakeRules.js";
import { weatherStep } from "./demoWeather.js";

export const DOUBLE_SNAKE = "double-snake";

const doubleSnake = {
  id: DOUBLE_SNAKE,
  columns: COLUMNS,
  rows: ROWS,
  seconds: ROUND_SECONDS,
  tickMs: TICK_MS,
  weather: ["wet", "wind", "night"],
  combineSticks,
  setup: createRound,
  step(round, { inputs, weather, tick, random }) {
    return weatherStep(round, inputs, weather, tick, random);
  },
  timeout: timeOutRound,
  // #27 supplies the rules for executing these action calls.
  actions: [
    { id: "dash", label: "Dash", icon: "bolt", call: "Aim down the same lane" },
    { id: "ping", label: "Ping", icon: "radar", call: "Point out the route together", charges: 2, cooldown: 4 },
    { id: "shed", label: "Shed", icon: "content_cut", call: "Agree on a tight turn" },
    { id: "hold", label: "Hold up", icon: "front_hand", call: "Call a stop and let go" },
  ],
};

const modes = new Map([[doubleSnake.id, doubleSnake]]);

export function getRoundMode(id) {
  return modes.get(id);
}

export function weatherForMode(weather, capabilities) {
  if (!weather || !capabilities.length) return null;
  return {
    city: weather.city,
    wet: capabilities.includes("wet") && weather.wet,
    night: capabilities.includes("night") && weather.night,
    wind: capabilities.includes("wind") ? weather.wind : null,
  };
}
