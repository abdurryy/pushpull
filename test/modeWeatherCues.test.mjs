// Model tests: a forecast can add board cues while leaving movement and objectives intact.
import assert from "node:assert/strict";
import { test } from "node:test";
import { getRoundMode, listRoundModes } from "../src/model/roundModes.js";
import { checkpointNight, closingRain, inSyncRain, switcherooNight, wrapRain } from "../src/model/modeWeatherCues.js";

const wet = { wet: true };
const night = { night: true };
const random = () => 0;

test("rain marks only the strip Closing Walls will remove", () => {
  const safeArea = { left: 2, right: 4, top: 0, bottom: 2 };
  const area = { left: 3, right: 3, top: 1, bottom: 1 };
  const round = { safeArea, wallWarning: { area } };
  assert.equal(closingRain({ weather: {}, round }), undefined);
  assert.equal(closingRain({ weather: wet, round: { safeArea } }), undefined);
  assert.deepEqual(closingRain({ weather: wet, round }).puddles, [
    { x: 2, y: 0 }, { x: 3, y: 0 }, { x: 4, y: 0 },
    { x: 2, y: 1 }, { x: 4, y: 1 },
    { x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 },
  ]);
});

test("Wraparound rain signals the opposite tile only while steering towards it", () => {
  const mode = getRoundMode("wraparound");
  const snake = (x, y) => ({ body: [{ x, y }] });
  const round = { a: snake(0, 3), b: snake(2, mode.rows - 1) };
  const inputs = { a: ["left", "left"], b: ["down", "down"] };
  assert.deepEqual(wrapRain({ weather: wet, round, inputs }).puddles,
    [{ x: mode.columns - 1, y: 3, team: "a" }, { x: 2, y: 0, team: "b" }]);
  assert.deepEqual(wrapRain({ weather: wet, round, inputs: { a: ["left", null], b: ["left", "left"] } }).puddles, []);
  assert.equal(wrapRain({ weather: {}, round, inputs }), undefined);
});

test("only active checkpoints and the warned Switcheroo heads gain a light", () => {
  const active = { active: true, x: 4, y: 2 };
  const later = { active: false, x: 0, y: 0 };
  assert.deepEqual(checkpointNight({ weather: night, checkpoints: [active, later] }), { lightCells: [active] });
  assert.equal(checkpointNight({ weather: {}, checkpoints: [active] }), undefined);
  assert.deepEqual(switcherooNight({ weather: night, switcheroo: { a: { warningSeat: 0 }, b: { warningSeat: null } } }), { litHeads: ["a"] });
});

test("rain shows agreement for either In Sync team but skips frozen snakes", () => {
  const a = { body: [{ x: 4, y: 2 }] };
  const round = { a, b: { ...a, frozenTicks: 1 } };
  assert.deepEqual(inSyncRain({ weather: wet, round, inputs: { a: ["right", "right"], b: ["left", "left"] } }), { ripples: ["a"] });
  assert.deepEqual(inSyncRain({ weather: wet, round, inputs: { a: ["right", "up"], b: [null, null] } }), { ripples: [] });
});

test("the catalogue covers every voting mode and visual cues leave game steps identical", () => {
  for (const mode of listRoundModes()) {
    assert.ok(mode.weather.length, mode.label);
    assert.equal(mode.tickMs, 400, mode.label);
    if (!mode.weatherCues) continue;
    const round = mode.setup(undefined, random);
    const options = { inputs: ["right", "right", "left", "left"], random, tick: 1 };
    assert.deepEqual(mode.step(round, { ...options, weather: { ...wet, ...night } }), mode.step(round, options), mode.label);
  }
});
