// Model tests: the tug and in-sync moments (#149), with Double Snake's own stick rule.
import assert from "node:assert/strict";
import { test } from "node:test";
import { combineSticks } from "../src/model/doubleSnakeRules.js";
import { HIGHLIGHT_STREAK_TICKS, SYNC_TICKS, startTeamwork, teamworkEvents } from "../src/model/teamworkEvents.js";

const ROUND = { a: { body: [{ x: 3, y: 4 }, { x: 2, y: 4 }] }, b: { body: [{ x: 9, y: 1 }, { x: 9, y: 2 }] } };

// Runs several ticks with the same sticks and returns every event and the last state.
function run(ticks, inputs, round = ROUND, state = startTeamwork(), seconds) {
  const events = [];
  for (let tick = 0; tick < ticks; tick += 1) {
    const result = teamworkEvents(state, inputs, round, combineSticks, seconds);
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

test("different sticks tug while a lone stick stays quiet", function () {
  assert.deepEqual(run(3, { a: ["up", "left"], b: ["up", null] }).events, [{ kind: "tug", team: "a", x: 3, y: 4, direction: "up" }]);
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

test("the highlight streak is bounded and stays recorded after the sticks release", () => {
  const match = run(HIGHLIGHT_STREAK_TICKS * 20, { a: ["up", "up"] });
  assert.equal(match.state.a.streak, HIGHLIGHT_STREAK_TICKS);
  assert.equal(match.state.a.longestStreak, HIGHLIGHT_STREAK_TICKS);
  assert.equal(match.events.filter(event => event.kind === "sync").length, 1);
  const release = run(1, { a: [] }, ROUND, match.state);
  assert.equal(release.state.a.streak, 0);
  assert.equal(release.state.a.longestStreak, HIGHLIGHT_STREAK_TICKS);
  assert.equal(startTeamwork().a.longestStreak, 0);
});

test("only a fresh cancel in the closing seconds records a late tug", () => {
  const opposite = { a: ["left", "right"] };
  const early = run(1, opposite, ROUND, startTeamwork(), 4);
  const held = run(1, opposite, ROUND, early.state, 3);
  assert.equal(held.state.a.lateTug, false);

  const released = run(1, { a: [] }, ROUND, held.state, 2);
  const late = run(1, opposite, ROUND, released.state, 1);
  assert.equal(late.state.a.lateTug, true);
  assert.equal(late.state.b.lateTug, false);
  assert.equal(run(1, { a: [] }, ROUND, late.state, 1).state.a.lateTug, true);
  assert.equal(startTeamwork().a.lateTug, false);
});

test("an input on the crash tick does not become a highlight", () => {
  const crashed = { ...ROUND, stepEvents: [{ kind: "crash", team: "a" }] };
  const result = run(1, { a: ["up", "down"], b: ["up", "down"] }, crashed, startTeamwork(), 2);
  assert.equal(result.state.a.lateTug, false);
  assert.equal(result.state.b.lateTug, true);
});
