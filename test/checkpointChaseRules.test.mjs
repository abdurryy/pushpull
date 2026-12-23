// Tests: fixed boards for ordering, movement, collisions and scoring in Checkpoint Chase.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHECKPOINT_COUNT, checkpointMarkers, createCheckpointRound, nextCheckpoint, stepCheckpointRound, timeOutCheckpointRound,
} from "../src/model/checkpointChaseRules.js";
import { COLUMNS, ROWS, createRound } from "../src/model/doubleSnakeRules.js";

function snakeAt(x, y, heading = "right") {
  return { heading, body: [{ x, y }] };
}

// Real courses are random, so the tests that steer through one use this course.
const switchback = [{ x: 5, y: 4 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 6, y: 6 }, { x: 2, y: 6 }];

function switchbackRound(score) {
  const course = { a: switchback, b: switchback.map(({ x, y }) => ({ x: COLUMNS - 1 - x, y })) };
  return { ...createCheckpointRound(score), course };
}

test("a thousand random courses are valid, mirrored and use a team's whole half", function () {
  const used = new Set();
  let previous = null;
  for (let count = 0; count < 1000; count += 1) {
    const race = createCheckpointRound(undefined, Math.random, previous);
    const { a, b } = race.course;
    assert.equal(a.length, CHECKPOINT_COUNT);
    assert.equal(new Set(a.map(({ x, y }) => x + ":" + y)).size, CHECKPOINT_COUNT);
    a.forEach(function checkCB(cell, index) {
      const from = a[index - 1] ?? race.a.body[0];
      assert.ok(cell.x > 0 && cell.x < COLUMNS / 2 && cell.y > 0 && cell.y < ROWS - 1);
      assert.ok(!race.a.body.some(({ x, y }) => x === cell.x && y === cell.y));
      assert.ok(Math.abs(cell.x - from.x) + Math.abs(cell.y - from.y) >= 3);
      assert.deepEqual(b[index], { x: COLUMNS - 1 - cell.x, y: cell.y });
      if (previous) assert.notDeepEqual(cell, previous[index]);
      used.add(cell.x + ":" + cell.y);
    });
    previous = a;
  }
  // 7 columns by 7 rows, without the three cells of the starting snake.
  assert.equal(used.size, 46);
});

test("the five checkpoints are mirrored and a fresh round uses the shared starting snakes", function () {
  const race = createCheckpointRound(undefined, () => 0.4);
  assert.equal(CHECKPOINT_COUNT, 5);
  assert.deepEqual(createCheckpointRound(undefined, () => 0.4).course, race.course);
  assert.notDeepEqual(createCheckpointRound(undefined, () => 0.4, race.course.a).course, race.course);
  const cells = [...race.course.a, ...race.course.b];
  assert.equal(new Set(cells.map(({ x, y }) => x + ":" + y)).size, cells.length);
  for (const { x, y } of cells) {
    assert.ok(x > 0 && x < COLUMNS - 1 && y > 0 && y < ROWS - 1);
    assert.ok(![...race.a.body, ...race.b.body].some(cell => cell.x === x && cell.y === y));
  }
  const classic = createRound(undefined, () => 0);
  assert.deepEqual(race.a, classic.a);
  assert.deepEqual(race.b, classic.b);
  assert.ok(classic.apple);
  assert.equal(race.apple, undefined);
  for (let index = 0; index < CHECKPOINT_COUNT; index += 1) {
    const current = { ...race, progress: { a: index, b: index } };
    const a = nextCheckpoint(current, "a");
    const b = nextCheckpoint(current, "b");
    assert.deepEqual(b, { x: COLUMNS - 1 - a.x, y: a.y });
  }
});

test("future checkpoints never count, and an ordered course ends the round once", function () {
  let round = { ...switchbackRound({ a: 2, b: 1 }), a: snakeAt(5, 3, "up") };
  round = stepCheckpointRound(round, ["up", "up", null, null]);
  assert.equal(round.progress.a, 0);

  round = { ...round, a: snakeAt(3, 4) };
  for (const [direction, steps] of [["right", 2], ["up", 2], ["right", 1], ["down", 4], ["left", 4]]) {
    for (let index = 0; index < steps; index += 1) {
      round = stepCheckpointRound(round, [direction, direction, null, null]);
    }
  }
  assert.equal(round.outcome, "a");
  assert.equal(round.progress.a, CHECKPOINT_COUNT);
  assert.equal(nextCheckpoint(round, "a"), null);
  assert.deepEqual(round.score, { a: 3, b: 1 });
  assert.equal(stepCheckpointRound(round, ["right", "right", null, null]), round);
});

test("simultaneous finishes tie, and opposite inputs cancel at the last checkpoint", function () {
  const round = {
    ...switchbackRound(), a: snakeAt(1, 6), b: snakeAt(14, 6, "left"),
    progress: { a: 4, b: 4 },
  };
  const tied = stepCheckpointRound(round, ["right", "right", "left", "left"]);
  assert.equal(tied.outcome, "tie");
  assert.deepEqual(tied.score, { a: 0, b: 0 });
  assert.deepEqual(tied.progress, { a: 5, b: 5 });

  const otherWins = stepCheckpointRound(round, ["right", "left", "left", "left"]);
  assert.equal(otherWins.outcome, "b");
  assert.deepEqual(otherWins.progress, { a: 4, b: 5 });
});

test("wall, body and head-on collisions use the shared snake rules", function () {
  const round = createCheckpointRound();
  const wall = stepCheckpointRound({ ...round, a: snakeAt(0, 0) }, ["up", "up", null, null]);
  assert.equal(wall.outcome, "b");
  assert.equal(wall.endCause.teams.a, "wall");

  const loop = { ...round.a, body: [{ x: 4, y: 6 }, { x: 3, y: 6 }, { x: 3, y: 5 }, { x: 4, y: 5 }, { x: 5, y: 5 }] };
  const self = stepCheckpointRound({ ...round, a: loop }, ["up", "up", null, null]);
  assert.equal(self.endCause.teams.a, "self");

  const rival = stepCheckpointRound({ ...round, a: snakeAt(9, 5), b: snakeAt(10, 5) }, ["right", "right", null, null]);
  assert.equal(rival.endCause.teams.a, "rival");

  const headOn = stepCheckpointRound({ ...round, a: snakeAt(9, 5), b: snakeAt(10, 5) }, ["right", "right", "left", "left"]);
  assert.equal(headOn.outcome, "tie");
  assert.equal(headOn.endCause.kind, "headOn");
  assert.equal(headOn.stepEvents.length, 2);
});

test("time out compares progress, clears old events and awards only a winning team", function () {
  const round = createCheckpointRound({ a: 1, b: 2 });
  const result = timeOutCheckpointRound({ ...round, progress: { a: 1, b: 2 }, stepEvents: [{ kind: "crash" }] });
  assert.equal(result.outcome, "b");
  assert.equal(result.endCause.kind, "checkpointTimeout");
  assert.deepEqual(result.score, { a: 1, b: 3 });
  assert.deepEqual(result.stepEvents, []);
  assert.equal(timeOutCheckpointRound(round).outcome, "tie");
});

test("the board gets every checkpoint still to clear, with its label and only the next one active", function () {
  const round = { ...createCheckpointRound(), progress: { a: 1, b: 0 } };
  const markers = checkpointMarkers(round);
  const teamA = markers.filter(function teamACB(marker) { return marker.team === "a"; });
  const teamB = markers.filter(function teamBCB(marker) { return marker.team === "b"; });
  assert.deepEqual(teamA.map(function labelCB(marker) { return marker.label; }), ["A2", "A3", "A4", "A5"]);
  assert.deepEqual(teamB.map(function labelCB(marker) { return marker.label; }), ["B1", "B2", "B3", "B4", "B5"]);
  assert.deepEqual(teamA.map(function activeCB(marker) { return marker.active; }), [true, false, false, false]);
  assert.deepEqual(teamB.map(function activeCB(marker) { return marker.active; }), [true, false, false, false, false]);
  assert.deepEqual({ x: teamA[0].x, y: teamA[0].y }, nextCheckpoint(round, "a"));
  assert.deepEqual(checkpointMarkers({ ...round, progress: { a: CHECKPOINT_COUNT, b: CHECKPOINT_COUNT } }), []);
});
