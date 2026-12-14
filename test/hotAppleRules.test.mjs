// Tests: fixed boards for Hot Apple possession, collisions, hold scoring and timeout.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createHotAppleRound, HOT_APPLE_HOLD_TICKS, stepHotAppleRound, timeOutHotAppleRound,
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
  assert.equal(left.holdTicks, 0);
});

test("a clean pickup starts the clock at zero and a full hold adds one point", function () {
  const { holdGoal } = getRoundMode(HOT_APPLE);
  assert.equal(holdGoal, 16);
  const round = { ...createHotAppleRound({ a: 2, b: 1 }), a: snake(9, 6), apple: { x: 10, y: 6 } };
  let next = stepHotAppleRound(round, ["right", "right", null, null]);
  assert.equal(next.carrier, "a");
  assert.equal(next.holdTicks, 0);
  assert.equal(next.apple, null);
  for (let ticks = 1; ticks < holdGoal; ticks += 1) {
    next = stepHotAppleRound(next, idle);
    assert.equal(next.holdTicks, ticks);
    assert.equal(next.outcome, null);
  }
  next = stepHotAppleRound(next, idle);
  assert.equal(next.outcome, "a");
  assert.equal(next.endCause.kind, "hotAppleHeld");
  assert.equal(next.holdTicks, holdGoal);
  assert.deepEqual(next.score, { a: 3, b: 1 });
  assert.equal(stepHotAppleRound(next, idle), next);
  assert.equal(timeOutHotAppleRound(next), next);
});

test("a last-tick carrier crash drops the apple before scoring and the other team can recover it", function () {
  const round = {
    ...createHotAppleRound(), a: snake(0, 5, "left"), b: snake(1, 5, "left"),
    apple: null, carrier: "a", holdTicks: HOT_APPLE_HOLD_TICKS - 1,
  };
  const dropped = stepHotAppleRound(round, ["left", "left", null, null], () => 0);
  assert.equal(dropped.outcome, null);
  assert.equal(dropped.carrier, null);
  assert.equal(dropped.holdTicks, 0);
  assert.deepEqual(dropped.apple, { x: 0, y: 5 });
  assert.deepEqual(dropped.stepEvents, [{ kind: "crash", team: "a", x: 0, y: 5 }]);
  assert.deepEqual(dropped.score, round.score);
  const recovered = stepHotAppleRound(dropped, [null, null, "left", "left"]);
  assert.equal(recovered.carrier, "b");
  assert.equal(recovered.holdTicks, 0);
});

test("a dropped apple stays off both bodies even when the previous head cell is occupied", function () {
  const round = {
    ...createHotAppleRound(), a: snake(10, 4),
    b: { heading: "up", body: [{ x: 10, y: 5 }, { x: 11, y: 5 }, { x: 11, y: 4 }, { x: 12, y: 4 }] },
    apple: null, carrier: "a", holdTicks: 3,
  };
  // A hits B's body as B moves into A's old cell, so the drop needs a nearby free square.
  const next = stepHotAppleRound(round, ["right", "right", "up", "up"], () => 0);
  assert.deepEqual(next.b.body[0], round.a.body[0]);
  assert.equal(next.stepEvents.length, 1);
  assert.equal(next.carrier, null);
  assert.ok(next.apple.x >= 0 && next.apple.x < COLUMNS && next.apple.y >= 0 && next.apple.y < ROWS);
  assert.ok(!hasCell([...next.a.body, ...next.b.body], next.apple));
  assert.equal(next.holdTicks, 0);
});

test("arriving at the neutral apple together crashes both snakes with neither taking possession", function () {
  const round = { ...createHotAppleRound(), a: snake(9, 5), b: snake(11, 5), apple: { x: 10, y: 5 } };
  const next = stepHotAppleRound(round, ["right", "right", "left", "left"]);
  assert.equal(next.stepEvents.length, 2);
  assert.equal(next.carrier, null);
  assert.deepEqual(next.apple, round.apple);
});

test("a chaser's collision does not interrupt the carrier's hold", function () {
  const round = { ...createHotAppleRound(), a: snake(0, 0, "up"), apple: null, carrier: "b", holdTicks: 2 };
  const next = stepHotAppleRound(round, ["up", "up", null, null]);
  assert.equal(next.carrier, "b");
  assert.equal(next.holdTicks, 3);
  assert.equal(next.stepEvents[0].team, "a");
});

test("timeout is a tie even when a team has an incomplete hold", function () {
  const round = { ...createHotAppleRound({ a: 1, b: 2 }), carrier: "a", holdTicks: 7, stepEvents: [{ kind: "crash" }] };
  const result = timeOutHotAppleRound(round);
  assert.equal(result.outcome, "tie");
  assert.equal(result.endCause.kind, "hotAppleTimeout");
  assert.deepEqual(result.score, { a: 1, b: 2 });
  assert.deepEqual(result.stepEvents, []);
});
