// Model tests: the tug and in-sync moments (#149), with Double Snake's own stick rule.
import assert from "node:assert/strict";
import { test } from "node:test";
import { combineSticks } from "../src/model/doubleSnakeRules.js";
import { SYNC_TICKS, startTeamwork, teamworkEvents } from "../src/model/teamworkEvents.js";

const ROUND = { a: { body: [{ x: 3, y: 4 }, { x: 2, y: 4 }] }, b: { body: [{ x: 9, y: 1 }, { x: 9, y: 2 }] } };

// Runs several ticks with the same sticks and returns every event and the last state.
function run(ticks, inputs, round = ROUND, state = startTeamwork()) {
  const events = [];
  for (let tick = 0; tick < ticks; tick += 1) {
    const result = teamworkEvents(state, inputs, round, combineSticks);
    state = result.state;
    events.push(...result.events);
  }
  return { events, state };
}

test("teammates pulling apart make one tug when it starts, at the snake's head", function () {
  const { events, state } = run(3, { a: ["left", "right"], b: [null, null] });
  assert.deepEqual(events, [{ kind: "tug", team: "a", x: 3, y: 4, direction: "left" }]);
  // Letting go and pulling apart again is a new tug.
  const released = run(1, { a: ["left", null], b: [] }, ROUND, state);
  assert.deepEqual(released.events, []);
  assert.equal(run(1, { a: ["up", "down"], b: [] }, ROUND, released.state).events.length, 1);
});

test("different but not opposite sticks are no tug", function () {
  assert.deepEqual(run(3, { a: ["up", "left"], b: ["up", null] }).events, []);
});

test("pushing the same way for a few ticks makes one in-sync moment", function () {
  assert.deepEqual(run(SYNC_TICKS - 1, { a: [], b: ["down", "down"] }).events, []);
  const { events, state } = run(SYNC_TICKS * 3, { a: [], b: ["down", "down"] });
  assert.deepEqual(events, [{ kind: "sync", team: "b", x: 9, y: 1, direction: "down" }]);
  // A changed stick breaks the streak, and a new streak can call out again.
  const broken = run(1, { a: [], b: ["down", "left"] }, ROUND, state);
  assert.equal(broken.state.b.streak, 0);
  assert.equal(run(SYNC_TICKS, { a: [], b: ["left", "left"] }, ROUND, broken.state).events.length, 1);
});

test("a frozen or missing snake has no moments", function () {
  const frozen = { a: { ...ROUND.a, frozenTicks: 2 }, b: null };
  assert.deepEqual(run(SYNC_TICKS, { a: ["up", "up"], b: ["up", "up"] }, frozen).events, []);
  assert.deepEqual(run(1, { a: ["up", "down"], b: [] }, frozen).events, []);
});
