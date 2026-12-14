// Model tests: fixed boards and inputs exercise the core Double Snake rules.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, ROWS, combineSticks, createRound, stepRound, timeOutRound } from "../src/model/doubleSnakeRules.js";

const moveRight = ["right", null, null, null];
const moveTogether = ["right", null, "left", null];

function firstFreeCell() {
  return 0;
}

function makeRound() {
  return {
    a: { heading: "right", body: [{ x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 }] },
    b: { heading: "left", body: [{ x: 8, y: 6 }, { x: 9, y: 6 }, { x: 10, y: 6 }] },
    apple: { x: 5, y: 5 },
    // Keep the box stationary and out of the way so it cannot affect these cases.
    box: { x: 10, y: 5 },
    score: { a: 2, b: 3 },
    outcome: null,
    stepEvents: [],
  };
}

test("the board is 24 × 12 and both snakes start mirrored, the same distance from their own wall", () => {
  assert.deepEqual([COLUMNS, ROWS], [24, 12]);
  const round = createRound(undefined, firstFreeCell);
  // Mirroring a cell across the board's middle turns Team A's snake into Team B's.
  const mirrored = round.a.body.map(({ x, y }) => ({ x: COLUMNS - 1 - x, y }));
  assert.deepEqual(round.b.body, mirrored);
  assert.deepEqual([round.a.heading, round.b.heading], ["right", "left"]);
});

test("matching sticks agree and opposite sticks cancel", () => {
  assert.equal(combineSticks("up", "up", "right"), "up");
  assert.equal(combineSticks("right", "left", "right"), null);
  assert.equal(combineSticks("up", "down", "left"), null);
});

test("either stick can steer alone and two idle sticks give no direction", () => {
  assert.equal(combineSticks(null, "up", "right"), "up");
  assert.equal(combineSticks("up", null, "right"), "up");
  assert.equal(combineSticks(null, null, "right"), null);
});

test("perpendicular sticks keep the current heading if offered, otherwise the first stick wins", () => {
  assert.equal(combineSticks("up", "right", "right"), "right");
  assert.equal(combineSticks("right", "up", "right"), "right");
  assert.equal(combineSticks("up", "right", "down"), "up");
});

test("cancelling sticks stop one snake while the other team can still move", () => {
  const round = makeRound();
  const next = stepRound(round, ["right", "left", null, "left"], firstFreeCell);

  assert.deepEqual(next.a.body, round.a.body);
  assert.deepEqual(next.b.body, [{ x: 7, y: 6 }, { x: 8, y: 6 }, { x: 9, y: 6 }]);
  assert.equal(next.outcome, null);
  assert.deepEqual(next.stepEvents, []);
});

test("hitting the wall gives the other team exactly one point", () => {
  const round = makeRound();
  round.a.body = [{ x: COLUMNS - 1, y: 6 }, { x: COLUMNS - 2, y: 6 }];
  const next = stepRound(round, moveRight, firstFreeCell);

  assert.equal(next.outcome, "b");
  assert.deepEqual(next.score, { a: 2, b: 4 });
  assert.deepEqual(next.stepEvents, [{ kind: "crash", team: "a", x: COLUMNS - 1, y: 6 }]);
  assert.deepEqual(next.endCause, { kind: "crash", teams: { a: "wall", b: null } });
});

test("a reverse stops each Dash substep without stopping the rival or scoring", () => {
  const round = makeRound();
  const next = stepRound(round, ["left", "left", "left", "left"], firstFreeCell, { actions: [{ team: "a", kind: "dash" }] });

  assert.deepEqual(next.a, round.a);
  assert.deepEqual(next.b.body[0], { x: 7, y: 6 });
  assert.equal(next.outcome, null);
  assert.deepEqual(next.score, round.score);
  assert.deepEqual(next.apple, round.apple);
  assert.deepEqual(next.stepEvents, []);

  const resumed = stepRound(next, ["up", "up", null, null], firstFreeCell);
  assert.deepEqual(resumed.a.body[0], { x: 4, y: 5 });
});

test("turning into a body segment other than the neck still crashes", () => {
  const round = makeRound();
  round.a.body = [{ x: 4, y: 6 }, { x: 3, y: 6 }, { x: 3, y: 5 }, { x: 4, y: 5 }, { x: 5, y: 5 }];
  const next = stepRound(round, ["up", "up", null, null], firstFreeCell);
  assert.equal(next.outcome, "b");
  assert.deepEqual(next.endCause, { kind: "crash", teams: { a: "self", b: null } });
});

test("hitting the other snake's body is a crash even if it is idle", () => {
  const round = makeRound();
  round.b = { heading: "down", body: [{ x: 5, y: 7 }, { x: 5, y: 6 }, { x: 6, y: 6 }] };
  const next = stepRound(round, moveRight, firstFreeCell);

  assert.equal(next.outcome, "b");
  assert.deepEqual(next.score, { a: 2, b: 4 });
  assert.deepEqual(next.endCause, { kind: "crash", teams: { a: "rival", b: null } });
});

test("moving into the same apple square crashes both snakes before either can eat", () => {
  const round = makeRound();
  round.b.body = [{ x: 6, y: 6 }, { x: 7, y: 6 }, { x: 8, y: 6 }];
  round.apple = { x: 5, y: 6 };
  const next = stepRound(round, moveTogether, firstFreeCell);

  assert.equal(next.outcome, "tie");
  assert.deepEqual(next.score, round.score);
  assert.deepEqual(next.apple, round.apple);
  assert.deepEqual(next.stepEvents.map(function teamCB(event) {
    return [event.kind, event.team];
  }), [["crash", "a"], ["crash", "b"]]);
  assert.deepEqual(next.endCause, { kind: "headOn" });
});

test("swapping head squares in the same tick is a tie", () => {
  const round = makeRound();
  round.b.body = [{ x: 5, y: 6 }, { x: 6, y: 6 }, { x: 7, y: 6 }];
  const next = stepRound(round, moveTogether, firstFreeCell);

  assert.equal(next.outcome, "tie");
  assert.deepEqual(next.score, round.score);
  assert.deepEqual(next.endCause, { kind: "headOn" });
});

test("two snakes crashing into different things in one tick each keep their own cause", () => {
  const round = makeRound();
  // Team A drives into the right wall while Team B turns up into Team A's body.
  round.a = { heading: "right", body: [{ x: COLUMNS - 1, y: 6 }, { x: COLUMNS - 2, y: 6 }, { x: COLUMNS - 3, y: 6 }] };
  round.b = { heading: "up", body: [{ x: COLUMNS - 2, y: 7 }, { x: COLUMNS - 2, y: 8 }, { x: COLUMNS - 2, y: 9 }] };
  const next = stepRound(round, ["right", null, "up", null], firstFreeCell);

  assert.equal(next.outcome, "tie");
  assert.deepEqual(next.endCause, { kind: "crash", teams: { a: "wall", b: "rival" } });
});

test("eating an apple keeps the tail and puts a new apple on a free square", () => {
  const round = makeRound();
  round.apple = { x: 5, y: 6 };
  const original = structuredClone(round);
  const next = stepRound(round, moveRight, firstFreeCell);

  assert.deepEqual(next.a.body, [{ x: 5, y: 6 }, ...original.a.body]);
  assert.deepEqual(next.apple, { x: 0, y: 0 });
  assert.deepEqual(next.stepEvents, [{ kind: "eat", team: "a", x: 5, y: 6 }]);
  assert.deepEqual(round, original);
});

test("a timeout awards a point to the longer snake", () => {
  const round = makeRound();
  round.b.body.push({ x: 11, y: 6 });
  const next = timeOutRound(round);

  assert.equal(next.outcome, "b");
  assert.deepEqual(next.score, { a: 2, b: 4 });
  assert.deepEqual(next.endCause, { kind: "timeout", lengths: { a: 3, b: 4 } });
  assert.equal(timeOutRound(next), next);
});

test("equal lengths at timeout tie without changing the score", () => {
  const round = makeRound();
  const next = timeOutRound(round);

  assert.equal(next.outcome, "tie");
  assert.deepEqual(next.score, round.score);
  assert.deepEqual(next.endCause, { kind: "timeout", lengths: { a: 3, b: 3 } });
  assert.equal(stepRound(next, moveTogether, firstFreeCell), next);
});

test("eating the apple on the last free cell ends the round as a full board, not a timeout", () => {
  const round = makeRound();
  round.box = null;
  round.apple = { x: 5, y: 6 };
  // Team B covers every cell except Team A's body and the apple, so nothing new can appear.
  const taken = [...round.a.body, round.apple];
  round.b.body = [];
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLUMNS; x += 1) {
      const cell = { x, y };
      if (!taken.some(function sameCB(other) { return other.x === x && other.y === y; })) round.b.body.push(cell);
    }
  }
  const next = stepRound(round, moveRight, firstFreeCell);

  assert.equal(next.outcome, "b");
  assert.deepEqual(next.endCause, { kind: "fullBoard", lengths: { a: 4, b: COLUMNS * ROWS - 4 } });
});

test("a new round starts without an end cause", () => {
  assert.equal(createRound(undefined, firstFreeCell).endCause, null);
});
