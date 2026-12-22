// Model tests: a wall warning and contraction apply to both teams on the same tick.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, ROWS, createRound, stepRound, timeOutRound } from "../src/model/doubleSnakeRules.js";
import {
  createClosingWallsRound, MAX_INSET, SHRINK_INTERVAL, stepClosingWallsRound, WARNING_TICKS,
} from "../src/model/closingWallsRules.js";

const idle = [null, null, null, null];
const firstFree = () => 0;

function snake(heading, ...cells) {
  return { heading, body: cells.map(function cellCB([x, y]) { return { x, y }; }) };
}

function board() {
  const round = createClosingWallsRound({ a: 2, b: 3 }, firstFree);
  return {
    ...round, a: snake("right", [7, 3], [6, 3], [5, 3]), b: snake("left", [10, 4], [11, 4], [12, 4]),
    apple: { x: 8, y: 5 },
  };
}

test("each warning previews the smaller area before any cell is lost, and shrinking stops at the minimum", function () {
  let round = board();
  for (let inset = 1; inset <= MAX_INSET; inset += 1) {
    const scheduled = inset * SHRINK_INTERVAL;
    const before = stepClosingWallsRound(round, idle, scheduled - WARNING_TICKS - 1, firstFree);
    assert.equal(before.wallWarning, null);
    const warning = stepClosingWallsRound(before, idle, scheduled - WARNING_TICKS, firstFree);
    assert.equal(warning.safeArea.left, inset - 1);
    assert.equal(warning.wallWarning.ticksLeft, WARNING_TICKS);
    assert.equal(warning.wallWarning.area.left, inset);
    round = stepClosingWallsRound(warning, idle, scheduled, firstFree);
    assert.deepEqual(round.safeArea, warning.wallWarning.area);
    assert.equal(round.outcome, null);
  }
  assert.equal(round.nextShrinkAt, null);
  assert.equal(round.safeArea.right - round.safeArea.left + 1, 12);
  assert.equal(round.safeArea.bottom - round.safeArea.top + 1, 5);
  assert.deepEqual(stepClosingWallsRound(round, idle, 20 * SHRINK_INTERVAL, firstFree).safeArea, round.safeArea);
});

test("an inward move that clears the last outer cell survives the narrowing", function () {
  const round = board();
  round.a = snake("right", [1, 5], [0, 5]);
  const next = stepClosingWallsRound(round, ["right", "right", null, null], SHRINK_INTERVAL, firstFree);
  assert.equal(next.outcome, null);
  assert.deepEqual(next.a.body, [{ x: 2, y: 5 }, { x: 1, y: 5 }]);
  assert.equal(next.safeArea.left, 1);
});

test("a stationary tail outside the closing wall costs a point, including when both sticks cancel", function () {
  const round = board();
  round.a = snake("right", [1, 5], [0, 5]);
  const next = stepClosingWallsRound(round, ["right", "left", null, null], SHRINK_INTERVAL, firstFree);
  assert.equal(next.outcome, "b");
  assert.deepEqual(next.endCause.teams, { a: "wall", b: null });
  assert.deepEqual(next.score, { a: 2, b: 4 });
});

test("the same narrowing tick can catch both teams, which ties without a point", function () {
  const round = board();
  round.a = snake("right", [1, 5], [0, 5]);
  round.b = snake("left", [COLUMNS - 2, 6], [COLUMNS - 1, 6]);
  const next = stepClosingWallsRound(round, ["left", "right", "left", "right"], SHRINK_INTERVAL, firstFree);
  assert.equal(next.outcome, "tie");
  assert.deepEqual(next.endCause.teams, { a: "wall", b: "wall" });
  assert.deepEqual(next.score, round.score);
  assert.deepEqual(next.stepEvents.map(event => event.team), ["a", "b"]);
});

test("an unsafe apple relocates inside the new walls and later pickups spawn only on safe cells", function () {
  const round = board();
  round.apple = { x: 0, y: 0 };
  const narrowed = stepClosingWallsRound(round, idle, SHRINK_INTERVAL, firstFree);
  assert.deepEqual(narrowed.apple, { x: 1, y: 1 });
  narrowed.apple = { x: 8, y: 3 };
  const ate = stepClosingWallsRound(narrowed, ["right", "right", null, null], SHRINK_INTERVAL + 1, firstFree);
  assert.deepEqual(ate.apple, { x: 1, y: 1 });
  assert.deepEqual(ate.stepEvents, [{ kind: "eat", team: "a", x: 8, y: 3, amount: 1 }]);
  assert.equal(ate.box, undefined);
});

test("replay restores the full rectangle and Double Snake still has its original board and wall rules", function () {
  const original = createRound(undefined, firstFree);
  const fresh = createClosingWallsRound(undefined, firstFree);
  assert.deepEqual(fresh.safeArea, { left: 0, top: 0, right: COLUMNS - 1, bottom: ROWS - 1 });
  assert.equal(fresh.nextShrinkAt, SHRINK_INTERVAL);
  assert.deepEqual([fresh.a, fresh.b, fresh.apple], [original.a, original.b, original.apple]);
  assert.ok(original.box);
  assert.equal(original.safeArea, undefined);
  original.a.body = [{ x: 0, y: 4 }, { x: 1, y: 4 }];
  assert.equal(stepRound(original, ["left", "left", null, null], firstFree).endCause.teams.a, "wall");
  assert.equal(timeOutRound(fresh).outcome, "tie");
});
