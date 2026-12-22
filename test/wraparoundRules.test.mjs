// Model tests: both heads use their wrapped landing cells before apples or collisions are resolved.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, ROWS, createRound, stepRound, timeOutRound } from "../src/model/doubleSnakeRules.js";
import { createWraparoundRound, stepWraparoundRound } from "../src/model/wraparoundRules.js";

const lastColumn = COLUMNS - 1;
const lastRow = ROWS - 1;
const firstFree = () => 0;

function snake(heading, ...cells) {
  return { heading, body: cells.map(function pointCB([x, y]) { return { x, y }; }) };
}

function makeRound(a, b = snake("left", [10, 7], [11, 7], [12, 7])) {
  return { a, b, apple: { x: 8, y: 8 }, score: { a: 2, b: 3 }, outcome: null, stepEvents: [] };
}

test("all four edges preserve heading and length", function () {
  const edges = [
    { a: snake("left", [0, 5], [1, 5], [2, 5]), head: { x: lastColumn, y: 5 } },
    { a: snake("right", [lastColumn, 5], [lastColumn - 1, 5], [lastColumn - 2, 5]), head: { x: 0, y: 5 } },
    { a: snake("up", [5, 0], [5, 1], [5, 2]), head: { x: 5, y: lastRow } },
    { a: snake("down", [5, lastRow], [5, lastRow - 1], [5, lastRow - 2]), head: { x: 5, y: 0 } },
  ];
  for (const { a, head } of edges) {
    const next = stepWraparoundRound(makeRound(a), [a.heading, a.heading, null, null], firstFree);
    assert.deepEqual(next.a.body, [head, ...a.body.slice(0, -1)]);
    assert.equal(next.a.heading, a.heading);
    assert.equal(next.outcome, null);
  }
});

test("eating at the wrapped landing grows once and respawns the apple off both snakes", function () {
  const round = makeRound(snake("left", [0, 5], [1, 5], [2, 5]));
  round.apple = { x: lastColumn, y: 5 };
  const next = stepWraparoundRound(round, ["left", "left", null, null], firstFree);
  assert.deepEqual(next.a.body, [round.apple, ...round.a.body]);
  assert.deepEqual(next.stepEvents, [{ kind: "eat", team: "a", ...round.apple, amount: 1 }]);
  assert.deepEqual(next.score, round.score);
  assert.deepEqual(next.apple, { x: 0, y: 0 });
});

test("a wrapped reverse stops at the neck but a rival still blocks the landing", function () {
  const ownBody = makeRound(snake("right", [lastColumn, 5], [0, 5], [1, 5]));
  const self = stepWraparoundRound(ownBody, ["right", "right", null, null], firstFree);
  assert.deepEqual(self.a, ownBody.a);
  assert.equal(self.outcome, null);

  const rival = makeRound(
    snake("right", [lastColumn, 5], [lastColumn - 1, 5], [lastColumn - 2, 5]),
    snake("right", [2, 5], [1, 5], [0, 5]),
  );
  const crash = stepWraparoundRound(rival, ["right", "right", null, null], firstFree);
  assert.equal(crash.endCause.teams.a, "rival");
  assert.deepEqual(crash.score, { a: 2, b: 4 });
  const safe = stepWraparoundRound(rival, ["right", "right", "right", "right"], firstFree);
  assert.equal(safe.outcome, null);
  assert.deepEqual(safe.a.body[0], { x: 0, y: 5 });
});

test("two heads wrapping into the same cell tie before either can collect the apple", function () {
  const round = makeRound(
    snake("right", [lastColumn, 0], [lastColumn - 1, 0], [lastColumn - 2, 0]),
    snake("down", [0, lastRow], [0, lastRow - 1], [0, lastRow - 2]),
  );
  round.apple = { x: 0, y: 0 };
  const next = stepWraparoundRound(round, ["right", "right", "down", "down"], firstFree);
  assert.equal(next.outcome, "tie");
  assert.deepEqual(next.endCause, { kind: "headOn" });
  assert.deepEqual(next.apple, round.apple);
  assert.deepEqual(next.score, round.score);
  assert.deepEqual(next.stepEvents.map(event => event.kind), ["crash", "crash"]);
});

test("swapping heads across the seam also ties", function () {
  const round = makeRound(
    snake("right", [lastColumn, 5], [lastColumn - 1, 5], [lastColumn - 2, 5]),
    snake("left", [0, 5], [1, 5], [2, 5]),
  );
  assert.equal(stepWraparoundRound(round, ["right", "right", "left", "left"], firstFree).outcome, "tie");
});

test("fresh boards use the shared grid and score, and only Double Snake crashes at the wall", function () {
  const sample = makeRound(snake("left", [0, 5], [1, 5], [2, 5]));
  assert.equal(stepRound(sample, ["left", "left", null, null], firstFree).endCause.teams.a, "wall");

  const wrap = createWraparoundRound(sample.score, firstFree);
  const original = createRound(sample.score, firstFree);
  assert.deepEqual([wrap.a, wrap.b, wrap.score], [original.a, original.b, sample.score]);
  assert.equal(wrap.box, undefined);
  assert.ok(original.box);
  assert.equal(timeOutRound(wrap).outcome, "tie");
  assert.equal(timeOutRound({ ...wrap, a: sample.a, b: snake("right", [3, 4], [2, 4]) }).outcome, "a");
});
