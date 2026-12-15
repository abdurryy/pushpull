// Tests: fixed boards for ordering, movement, collisions and scoring in Checkpoint Chase.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHECKPOINT_COUNT, checkpointMarkers, createCheckpointRound, nextCheckpoint, stepCheckpointRound, timeOutCheckpointRound,
} from "../src/model/checkpointChaseRules.js";
import { COLUMNS, createRound } from "../src/model/doubleSnakeRules.js";

function snakeAt(x, y, heading = "right") {
  return { heading, body: [{ x, y }] };
}

test("the three checkpoints are mirrored and a fresh round uses the shared starting snakes", function () {
  const race = createCheckpointRound();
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
  let round = { ...createCheckpointRound({ a: 2, b: 1 }), a: snakeAt(7, 4, "up") };
  round = stepCheckpointRound(round, ["up", "up", null, null]);
  assert.equal(round.progress.a, 0);

  for (const [direction, steps] of [["down", 3], ["up", 3], ["right", 3]]) {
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
    ...createCheckpointRound(), a: snakeAt(9, 3), b: snakeAt(14, 3, "left"),
    progress: { a: 2, b: 2 },
  };
  const tied = stepCheckpointRound(round, ["right", "right", "left", "left"]);
  assert.equal(tied.outcome, "tie");
  assert.deepEqual(tied.score, { a: 0, b: 0 });
  assert.deepEqual(tied.progress, { a: 3, b: 3 });

  const otherWins = stepCheckpointRound(round, ["right", "left", "left", "left"]);
  assert.equal(otherWins.outcome, "b");
  assert.deepEqual(otherWins.progress, { a: 2, b: 3 });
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
  assert.deepEqual(teamA.map(function labelCB(marker) { return marker.label; }), ["A2", "A3"]);
  assert.deepEqual(teamB.map(function labelCB(marker) { return marker.label; }), ["B1", "B2", "B3"]);
  assert.deepEqual(teamA.map(function activeCB(marker) { return marker.active; }), [true, false]);
  assert.deepEqual(teamB.map(function activeCB(marker) { return marker.active; }), [true, false, false]);
  assert.deepEqual({ x: teamA[0].x, y: teamA[0].y }, nextCheckpoint(round, "a"));
  assert.deepEqual(checkpointMarkers({ ...round, progress: { a: CHECKPOINT_COUNT, b: CHECKPOINT_COUNT } }), []);
});
