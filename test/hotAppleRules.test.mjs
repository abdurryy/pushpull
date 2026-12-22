// Tests: fixed boards for Hot Apple possession, drops, total hold time and timeout.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createHotAppleRound, HOT_APPLE_IDLE_TICKS, stepHotAppleRound, timeOutHotAppleRound,
} from "../src/model/hotAppleRules.js";
import { COLUMNS, ROWS, startingSnakes } from "../src/model/doubleSnakeRules.js";
import { hasCell } from "../src/model/luckyBoxRules.js";
import { getRoundMode, HOT_APPLE } from "../src/model/roundModes.js";

const idle = [null, null, null, null];

function snake(x, y, heading = "right") {
  return { heading, body: [{ x, y }] };
}

test("a fresh round puts one neutral apple on either mirrored centre cell", function () {
  const left = createHotAppleRound(undefined, () => 0);
  const right = createHotAppleRound(undefined, () => 0.9);
  assert.deepEqual({ a: left.a, b: left.b }, startingSnakes());
  assert.deepEqual(left.apple, { x: COLUMNS - 1 - right.apple.x, y: right.apple.y });
  assert.equal(left.carrier, null);
  assert.deepEqual(left.holds, { a: 0, b: 0 });
});

// Moves Team A one cell to the right each tick.
function carry(round, ticks) {
  let next = round;
  for (let tick = 0; tick < ticks; tick += 1) next = stepHotAppleRound(next, ["right", "right", null, null]);
  return next;
}

test("wind moves a loose apple one cell on every fifth tick without changing movement or totals", function () {
  const mode = getRoundMode(HOT_APPLE);
  const round = { ...createHotAppleRound(), apple: { x: 10, y: 5 }, holds: { a: 10, b: 4 } };
  const weather = { wind: "right" };
  const inputs = ["right", "right", null, null];
  const before = mode.step(round, { inputs, weather, tick: 4 });
  const calm = mode.step(round, { inputs, tick: 5 });
  const windy = mode.step(round, { inputs, weather, tick: 5 });
  assert.equal(mode.tickMs, 400);
  assert.deepEqual(mode.weather, ["wind"]);
  assert.deepEqual(before, calm);
  assert.deepEqual(windy, { ...calm, apple: { x: 11, y: 5 } });
  assert.deepEqual(windy.a.body[0], { x: round.a.body[0].x + 1, y: round.a.body[0].y });
  assert.deepEqual(mode.step(windy, { inputs: idle, weather, tick: 6 }).apple, windy.apple);
  assert.deepEqual(mode.step(windy, { inputs: idle, weather, tick: 10 }).apple, { x: 12, y: 5 });
});

test("wind stays off the board edge and either snake, including a cell taken on the same tick", function () {
  const mode = getRoundMode(HOT_APPLE);
  const board = { ...createHotAppleRound(), a: snake(5, 6), b: snake(10, 5) };
  const cases = [
    { apple: { x: COLUMNS - 1, y: 5 }, wind: "right", inputs: idle },
    { apple: { x: 5, y: 5 }, wind: "down", inputs: idle },
    { apple: { x: 9, y: 5 }, wind: "right", inputs: idle },
    { apple: { x: 6, y: 5 }, wind: "down", inputs: ["right", "right", null, null] },
  ];
  for (const { apple, wind, inputs } of cases) {
    const next = mode.step({ ...board, apple }, { inputs, weather: { wind }, tick: 5 });
    assert.deepEqual(next.apple, apple, JSON.stringify({ apple, wind, inputs }));
  }
});

test("a pickup takes precedence over wind and the carrier keeps the apple", function () {
  const mode = getRoundMode(HOT_APPLE);
  const round = { ...createHotAppleRound(), a: snake(5, 5), apple: { x: 6, y: 5 } };
  const inputs = ["right", "right", null, null];
  const weather = { wind: "right" };
  const picked = mode.step(round, { inputs, weather, tick: 5 });
  assert.equal(picked.carrier, "a");
  assert.equal(picked.apple, null);
  const carried = mode.step(picked, { inputs, weather, tick: 10 });
  assert.equal(carried.carrier, "a");
  assert.equal(carried.apple, null);
  assert.deepEqual(carried.holds, { a: 1, b: 0 });
});

test("wind waits until a later fifth tick after a crash drop or idle drop", function () {
  const mode = getRoundMode(HOT_APPLE);
  const base = { ...createHotAppleRound(), carrier: "a", apple: null, holds: { a: 10, b: 4 } };
  const cases = [
    { round: { ...base, a: snake(0, 5, "left") }, inputs: ["left", "left", null, null], apple: { x: 0, y: 5 } },
    { round: { ...base, a: snake(10, 6), idleTicks: HOT_APPLE_IDLE_TICKS - 1 }, inputs: idle, apple: { x: 10, y: 5 } },
  ];
  const weather = { wind: "right" };
  for (const { round, inputs, apple } of cases) {
    const random = () => 0;
    const dropped = mode.step(round, { inputs, random, weather, tick: 5 });
    assert.deepEqual(dropped, mode.step(round, { inputs, random, tick: 5 }));
    assert.equal(dropped.carrier, null);
    assert.deepEqual(dropped.apple, apple);
    assert.deepEqual(dropped.holds, { ...base.holds, a: inputs === idle ? 10 : 0 });
    const later = mode.step(dropped, { inputs: idle, weather, tick: 10 });
    assert.deepEqual(later.apple, { x: apple.x + 1, y: apple.y });
  }
});

test("rounds last 90 seconds and holding never ends one early", function () {
  assert.equal(getRoundMode(HOT_APPLE).seconds, 90);
  const round = { ...createHotAppleRound({ a: 2, b: 1 }), a: snake(1, 6), b: snake(14, 1), apple: { x: 2, y: 6 } };
  const picked = carry(round, 1);
  assert.equal(picked.carrier, "a");
  assert.equal(picked.apple, null);
  assert.deepEqual(picked.holds, { a: 0, b: 0 });
  const held = carry(picked, 12);
  assert.deepEqual(held.holds, { a: 12, b: 0 });
  assert.equal(held.outcome, null);
  assert.deepEqual(held.score, { a: 2, b: 1 });
});

test("a carrier that stands still drops the apple and keeps its total", function () {
  let next = { ...createHotAppleRound(), a: snake(10, 6), apple: null, carrier: "a", holds: { a: 10, b: 4 } };
  for (let tick = 1; tick < HOT_APPLE_IDLE_TICKS; tick += 1) {
    // Opposite sticks cancel, so pulling apart counts as standing still.
    next = stepHotAppleRound(next, tick % 2 ? idle : ["left", "right", null, null]);
    assert.equal(next.carrier, "a");
    assert.equal(next.idleTicks, tick);
  }
  next = stepHotAppleRound(next, idle, () => 0);
  assert.equal(next.carrier, null);
  assert.equal(next.idleTicks, 0);
  assert.equal(Math.abs(next.apple.x - 10) + Math.abs(next.apple.y - 6), 1);
  assert.deepEqual(next.holds, { a: 9 + HOT_APPLE_IDLE_TICKS, b: 4 });
  assert.deepEqual(next.stepEvents, []);
});

test("one move starts the standing-still count over", function () {
  const round = {
    ...createHotAppleRound(), a: snake(10, 6), apple: null, carrier: "a", idleTicks: HOT_APPLE_IDLE_TICKS - 1,
  };
  const next = carry(round, 1);
  assert.equal(next.carrier, "a");
  assert.equal(next.idleTicks, 0);
});

test("a carrier crash drops the apple, keeps both totals and lets the other team recover it", function () {
  const round = {
    ...createHotAppleRound(), a: snake(0, 5, "left"), b: snake(1, 5, "left"),
    apple: null, carrier: "a", holds: { a: 15, b: 3 },
  };
  const dropped = stepHotAppleRound(round, ["left", "left", null, null], () => 0);
  assert.equal(dropped.outcome, null);
  assert.equal(dropped.carrier, null);
  assert.deepEqual(dropped.holds, { a: 15, b: 3 });
  assert.deepEqual(dropped.apple, { x: 0, y: 5 });
  assert.deepEqual(dropped.stepEvents, [{ kind: "crash", team: "a", x: 0, y: 5 }]);
  assert.deepEqual(dropped.score, round.score);
  const recovered = stepHotAppleRound(dropped, [null, null, "left", "left"]);
  assert.equal(recovered.carrier, "b");
  assert.deepEqual(recovered.holds, { a: 15, b: 3 });
});

test("a dropped apple stays off both bodies even when the previous head cell is occupied", function () {
  const round = {
    ...createHotAppleRound(), a: snake(10, 4),
    b: { heading: "up", body: [{ x: 10, y: 5 }, { x: 11, y: 5 }, { x: 11, y: 4 }, { x: 12, y: 4 }] },
    apple: null, carrier: "a", holds: { a: 3, b: 0 },
  };
  // A hits B's body as B moves into A's old cell, so the drop needs a nearby free square.
  const next = stepHotAppleRound(round, ["right", "right", "up", "up"], () => 0);
  assert.deepEqual(next.b.body[0], round.a.body[0]);
  assert.equal(next.stepEvents.length, 1);
  assert.equal(next.carrier, null);
  assert.ok(next.apple.x >= 0 && next.apple.x < COLUMNS && next.apple.y >= 0 && next.apple.y < ROWS);
  assert.ok(!hasCell([...next.a.body, ...next.b.body], next.apple));
  assert.deepEqual(next.holds, { a: 3, b: 0 });
});

test("arriving at the neutral apple together crashes both snakes with neither taking possession", function () {
  const round = { ...createHotAppleRound(), a: snake(9, 5), b: snake(11, 5), apple: { x: 10, y: 5 } };
  const next = stepHotAppleRound(round, ["right", "right", "left", "left"]);
  assert.equal(next.stepEvents.length, 2);
  assert.equal(next.carrier, null);
  assert.deepEqual(next.apple, round.apple);
});

test("a chaser's collision does not interrupt the carrier's hold", function () {
  const round = { ...createHotAppleRound(), a: snake(0, 0, "up"), apple: null, carrier: "b", holds: { a: 0, b: 2 } };
  const next = stepHotAppleRound(round, ["up", "up", null, null]);
  assert.equal(next.carrier, "b");
  assert.equal(next.holds.b, 3);
  assert.equal(next.stepEvents[0].team, "a");
});

test("the longest total hold wins at timeout, whoever has the apple then", function () {
  const round = { ...createHotAppleRound({ a: 1, b: 2 }), carrier: "a", holds: { a: 20, b: 40 }, stepEvents: [{ kind: "crash" }] };
  const result = timeOutHotAppleRound(round);
  assert.equal(result.outcome, "b");
  assert.deepEqual(result.endCause, { kind: "hotAppleTimeout", holdSeconds: { a: 8, b: 16 } });
  assert.deepEqual(result.score, { a: 1, b: 3 });
  assert.deepEqual(result.stepEvents, []);
  assert.equal(timeOutHotAppleRound(result), result);
  assert.equal(stepHotAppleRound(result, idle), result);
  assert.equal(timeOutHotAppleRound({ ...round, holds: { a: 41, b: 40 } }).outcome, "a");
});

test("equal totals at timeout are a tie", function () {
  const result = timeOutHotAppleRound({ ...createHotAppleRound({ a: 1, b: 2 }), holds: { a: 12, b: 12 } });
  assert.equal(result.outcome, "tie");
  assert.deepEqual(result.score, { a: 1, b: 2 });
});
