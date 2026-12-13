// Model tests: In Sync requires agreement without changing shared snake outcomes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, createRound, directions, stepRound, timeOutRound } from "../src/model/doubleSnakeRules.js";
import { combineInSyncSticks, createInSyncRound, inSyncStopReason, stepInSyncRound } from "../src/model/inSyncRules.js";

const firstFree = () => 0;

function board() {
  const round = createInSyncRound({ a: 2, b: 3 }, firstFree);
  return { ...round, apple: { x: 8, y: 8 }, box: null, boxCooldown: 10 };
}

test("all direction pairs move only when both sticks agree on a real direction", function () {
  const choices = [...Object.keys(directions), null, "idle"];
  for (const first of choices) {
    for (const second of choices) {
      const expected = first === second && directions[first] ? first : null;
      assert.equal(combineInSyncSticks(first, second), expected);
      const round = board();
      if (expected === "left") {
        const { x, y } = round.a.body[0];
        round.a = { heading: "left", body: [{ x, y }, { x: x + 1, y }, { x: x + 2, y }] };
      }
      const next = stepInSyncRound(round, [first, second, null, null], firstFree);
      const start = round.a.body[0];
      const step = directions[expected] ?? { x: 0, y: 0 };
      assert.deepEqual(next.a.body[0], { x: start.x + step.x, y: start.y + step.y });
      assert.deepEqual(next.b.body, round.b.body);
      assert.equal(next.lastAgreed.a, expected);
    }
  }
});

test("each team agrees independently, and an intervening stop erases the previous agreement", function () {
  const round = board();
  const next = stepInSyncRound(round, ["up", "up", "right", null], firstFree);
  assert.deepEqual(next.lastAgreed, { a: "up", b: null });
  const swapped = stepInSyncRound(next, [null, "up", "down", "down"], firstFree);
  assert.deepEqual(swapped.a.body, next.a.body);
  assert.deepEqual(swapped.b.body[0], { x: round.b.body[0].x, y: round.b.body[0].y + 1 });
  assert.deepEqual(swapped.lastAgreed, { a: null, b: "down" });
});

test("agreed moves keep the shared apple growth, wall crash and scoring", function () {
  const round = board();
  round.apple = { x: round.a.body[0].x + 1, y: round.a.body[0].y };
  const eating = stepInSyncRound(round, ["right", "right", null, null], firstFree);
  assert.equal(eating.a.body.length, round.a.body.length + 1);
  assert.deepEqual(eating.stepEvents.map(event => event.kind), ["eat"]);

  round.a.body = [{ x: COLUMNS - 1, y: 4 }, { x: COLUMNS - 2, y: 4 }];
  const crashed = stepInSyncRound(round, ["right", "right", null, null], firstFree);
  assert.equal(crashed.outcome, "b");
  assert.equal(crashed.endCause.teams.a, "wall");
  assert.deepEqual(crashed.score, { a: 2, b: 4 });
  assert.equal(stepInSyncRound(crashed, ["right", "right", null, null], firstFree), crashed);
  assert.equal(timeOutRound(eating).outcome, "a");
});

test("simultaneous agreeing snakes tie at the same landing and do not claim its apple", function () {
  const round = board();
  round.a.body = [{ x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 }];
  round.b.body = [{ x: 6, y: 6 }, { x: 7, y: 6 }, { x: 8, y: 6 }];
  round.apple = { x: 5, y: 6 };
  const next = stepInSyncRound(round, ["right", "right", "left", "left"], firstFree);
  assert.equal(next.outcome, "tie");
  assert.deepEqual(next.apple, round.apple);
  assert.deepEqual(next.score, round.score);
  assert.equal(timeOutRound(round).outcome, "tie");
});

test("a fresh In Sync round starts with no agreement and Double Snake still accepts a lone stick", function () {
  const sync = createInSyncRound(undefined, firstFree);
  const original = createRound(undefined, firstFree);
  assert.deepEqual(sync.a, original.a);
  assert.deepEqual(sync.b, original.b);
  assert.deepEqual(sync.lastAgreed, { a: null, b: null });
  assert.equal(stepRound(original, ["right", null, null, null], firstFree).a.body[0].x, original.a.body[0].x + 1);
  assert.equal(stepInSyncRound(sync, ["right", null, null, null], firstFree).a.body[0].x, sync.a.body[0].x);
});

test("the stop message distinguishes one idle player from disagreement", function () {
  assert.equal(inSyncStopReason("down", null), "one-idle");
  assert.equal(inSyncStopReason("idle", "right"), "one-idle");
  assert.equal(inSyncStopReason("right", "up"), "different-directions");
  assert.equal(inSyncStopReason("left", "right"), "different-directions");
  assert.equal(inSyncStopReason(null, "idle"), null);
  assert.equal(inSyncStopReason("left", "left"), null);
});
