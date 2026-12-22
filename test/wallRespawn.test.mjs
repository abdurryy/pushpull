// Model regressions: apply wall recovery through the modes used by the demo and hosted rooms.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, ROWS, START_ROW, startingSnakes } from "../src/model/boardGrid.js";
import { openLuckyBox } from "../src/model/luckyBoxRules.js";
import { advanceRoundActions, keyboardTeamSeats, startRoundActions } from "../src/model/roundActions.js";
import { getRoundMode, listRoundModes } from "../src/model/roundModes.js";

const random = () => 0.99;
const idle = [null, null, null, null];
const up = ["up", "up", null, null];
const start = startingSnakes();

test("wall crashes reset only the affected team's progress in every mode with walls", function () {
  for (const mode of listRoundModes({ includePilots: true })) {
    if (mode.id === "wraparound") continue;
    const round = mode.setup({ a: 2, b: 1 }, random);
    round.a = { heading: "up", body: [{ x: 4, y: 0 }, { x: 4, y: 1 }, { x: 4, y: 2 }, { x: 4, y: 3 }], growth: 1, bonusApples: 1 };
    const counter = round.progress ? "progress" : round.pickups ? "pickups" : round.holds ? "holds" : null;
    if (counter) round[counter] = { a: 2, b: 1 };
    const next = mode.step(round, { inputs: up, random, tick: 1, actions: [] });
    assert.equal(next.outcome, null, mode.id);
    assert.deepEqual(next.score, { a: 2, b: 1 }, mode.id);
    assert.deepEqual(next.a, { ...start.a, frozenTicks: 3 }, mode.id);
    assert.equal(next.stepEvents[0].cause, "wall", mode.id);
    if (counter) assert.deepEqual(next[counter], { a: 0, b: 1 }, mode.id);
    if (round.course) assert.equal(next.course, round.course);
  }
});

test("both wall crashes on one tick respawn and leave the match score alone", function () {
  const mode = getRoundMode("double-snake");
  const round = mode.setup(undefined, random);
  const a = { heading: "up", body: [{ x: 4, y: 0 }, { x: 4, y: 1 }] };
  const b = { heading: "up", body: [{ x: 11, y: 0 }, { x: 11, y: 1 }] };
  const next = mode.step({ ...round, a, b }, { inputs: ["up", "up", "up", "up"], random, tick: 1 });
  assert.equal(next.outcome, null);
  assert.deepEqual(next.score, { a: 0, b: 0 });
  assert.deepEqual(next.stepEvents.map(({ team, cause }) => [team, cause]), [["a", "wall"], ["b", "wall"]]);
  assert.deepEqual([next.a.body, next.b.body], [start.a.body, start.b.body]);
});

test("a blocked team waits, cannot trigger an action, and moves after three full respawn ticks", function () {
  const mode = getRoundMode("double-snake");
  const round = mode.setup(undefined, random);
  const a = { heading: "up", body: [{ x: 2, y: 0 }, { x: 2, y: 1 }, { x: 2, y: 2 }] };
  const b = { heading: "up", body: Array.from({ length: ROWS }, (_, y) => ({ x: start.a.body[0].x, y })) };
  let next = mode.step({ ...round, a, b }, { inputs: up, random, tick: 1 });
  assert.deepEqual(next.a.body, []);
  assert.equal(next.a.waitingForSpawn, true);
  assert.equal(next.outcome, null);
  assert.deepEqual(mode.timeout(next).endCause.lengths, { a: 3, b: ROWS });

  const state = startRoundActions("round", mode);
  const presses = [{ id: "dash1", actionId: "dash", team: "a", seat: "a1", modeId: mode.id, roundId: state.id }];
  const skipped = advanceRoundActions(state, { round: next, inputs: up, tick: 2, seats: keyboardTeamSeats(), presses });
  assert.deepEqual(skipped.accepted, []);
  assert.equal(skipped.state.a[0].charges, 1);
  assert.equal(skipped.state.denied.a1[0], "dash1");

  next = mode.step(next, { inputs: idle, random, tick: 2 });
  assert.equal(next.a.waitingForSpawn, true);
  assert.deepEqual(next.stepEvents, []);
  next = mode.step({ ...next, b: start.b }, { inputs: up, random, tick: 3 });
  assert.deepEqual(next.a, { ...start.a, frozenTicks: 3 });
  for (let tick = 4; tick <= 6; tick += 1) {
    next = mode.step(next, { inputs: up, random, tick });
    assert.deepEqual(next.a.body, start.a.body);
  }
  next = mode.step(next, { inputs: up, random, tick: 7 });
  assert.deepEqual(next.a.body[0], { x: start.a.body[0].x, y: START_ROW - 1 });
});

test("a contraction clears a trapped tail and places it inside the current safe area", function () {
  const mode = getRoundMode("closing-walls");
  const round = mode.setup(undefined, random);
  round.a = { heading: "right", body: [{ x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }] };
  round.safeArea = { left: 1, right: 14, top: 1, bottom: 7 };
  const next = mode.step(round, { inputs: idle, random, tick: round.nextShrinkAt });
  assert.equal(next.outcome, null);
  assert.deepEqual(next.a.body, [{ x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }]);
  assert.deepEqual(next.safeArea, { left: 2, right: 13, top: 2, bottom: 6 });
  assert.equal(next.nextShrinkAt, null);
});

test("a Hot Apple chaser's wall crash clears only its hold time while the carrier continues", function () {
  const mode = getRoundMode("hot-apple");
  const round = mode.setup(undefined, random);
  const a = { heading: "up", body: [{ x: 4, y: 0 }, { x: 4, y: 1 }] };
  const next = mode.step({ ...round, a, carrier: "b", apple: null, holds: { a: 10, b: 8 } },
    { inputs: up, random, tick: 1 });
  assert.equal(next.carrier, "b");
  assert.deepEqual(next.holds, { a: 0, b: 9 });
  assert.equal(next.outcome, null);
});

test("a playable Double Snake round still ends on a body collision", function () {
  const mode = getRoundMode("double-snake");
  const round = mode.setup(undefined, random);
  const a = { heading: "up", body: [{ x: 5, y: 6 }, { x: 5, y: 7 }] };
  const b = { heading: "right", body: [{ x: 6, y: 5 }, { x: 5, y: 5 }, { x: 4, y: 5 }] };
  const next = mode.step({ ...round, a, b }, { inputs: up, random, tick: 1 });
  assert.equal(next.outcome, "b");
  assert.deepEqual(next.endCause.teams, { a: "rival", b: null });
});

test("a Lucky Box reports no effect when its target is waiting off the board", function () {
  const round = getRoundMode("double-snake").setup(undefined, random);
  const waiting = { heading: "left", body: [], waitingForSpawn: true };
  for (const [outcome, roll] of [["steal", 0.3], ["snip", 0.4], ["swap", 0.55], ["freeze", 0.8]]) {
    const next = openLuckyBox({ ...round, b: waiting }, "a", COLUMNS, ROWS, () => roll);
    assert.deepEqual(next.a, round.a);
    assert.deepEqual(next.b, waiting);
    const { amount, outcome: result, targetWaiting } = next.stepEvents[0];
    assert.deepEqual({ amount, result, targetWaiting }, { amount: 0, result: outcome, targetWaiting: true });
  }
});
