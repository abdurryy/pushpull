// Model: filters the forecast for a round and drifts apples on windy ticks.
import { COLUMNS, directions, ROWS, stepRound } from "./doubleSnakeRules.js";
import { hasCell, sameCell } from "./luckyBoxRules.js";

const windDestinations = ["down", "left", "up", "right"];
const DRIFT_EVERY_TICKS = 5;

export const DOUBLE_SNAKE_WEATHER = ["wet", "wind", "night"];

export function roundWeather(result, supported = DOUBLE_SNAKE_WEATHER) {
  if (!result?.city || !result.weather || !supported.length) return null;
  const { windSpeed, windDirection, precipitation, isDay } = result.weather;
  // Open-Meteo reports where the wind comes from, clockwise from north.
  const wind = windSpeed > 0 ? windDestinations[Math.round(windDirection / 90) % 4] : null;
  return {
    city: result.city.name,
    wet: supported.includes("wet") && precipitation > 0,
    night: supported.includes("night") && isDay === false,
    wind: supported.includes("wind") ? wind : null,
  };
}

export function driftApple(round, wind, tick) {
  if (!round.apple || !wind || round.outcome || tick % DRIFT_EVERY_TICKS !== 0) return round;
  const { x, y } = round.apple;
  const destination = { x: x + directions[wind].x, y: y + directions[wind].y };
  if (destination.x < 0 || destination.x >= COLUMNS || destination.y < 0 || destination.y >= ROWS) {
    return round;
  }
  if (round.box && sameCell(round.box, destination)) return round;
  if (hasCell(round.a.body, destination) || hasCell(round.b.body, destination)) return round;
  return { ...round, apple: destination };
}

export function weatherStep(round, inputs, weather, ticks, random = Math.random, actions = [], wallRespawn = false) {
  const next = stepRound(round, inputs, random, { actions, wallRespawn });
  return driftApple(next, weather?.wind, ticks);
}
