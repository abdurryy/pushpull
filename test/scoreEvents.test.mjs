// Model tests: claiming a checkpoint, grabbing the hot apple and the fifth pickup each say so once (#669).
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceRoundActions, keyboardTeamSeats, startRoundActions } from "../src/model/roundActions.js";
import { CHECKPOINT_CHASE, HOT_APPLE, ORCHARD_SPRINT, getRoundMode } from "../src/model/roundModes.js";

const seats = keyboardTeamSeats();
const random = () => 0;
const right = ["right", "right", null, null];
const bothMove = ["right", "right", "left", "left"];
const farAway = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }];

function snakeAt(x, y, heading = "right") {
  const back = heading === "right" ? -1 : 1;
  return { heading, body: [0, 1, 2].map(index => ({ x: x + back * index, y })) };
}

function setup(modeId, changes) {
  const round = getRoundMode(modeId).setup(undefined, random);
  return { ...round, a: snakeAt(3, 4), b: snakeAt(12, 6, "left"), ...changes };
}

// One real tick, where a tapped ability goes through the shared action engine first.
function play(modeId, round, inputs, taps = []) {
  const mode = getRoundMode(modeId);
  const presses = taps.map(([team, actionId]) => ({
    id: team + actionId, roundId: "round", modeId, team, seat: seats[team][0], actionId,
  }));
  const { accepted } = advanceRoundActions(startRoundActions("round", mode), { presses, seats, inputs, round, tick: 1 });
  assert.equal(accepted.length, taps.length, "Every tapped ability lands");
  return mode.step(round, { inputs, random, tick: 1, actions: accepted, wallRespawn: true });
}

function scores(round) {
  return round.stepEvents.filter(event => ["checkpoint", "grab", "five"].includes(event.kind));
}

// A race where a team has cleared "done" checkpoints and its next ones are the given flags.
function race(flagsA, flagsB = [], done = 0) {
  function courseCB(flags) { return [...farAway.slice(0, done), ...flags, ...farAway].slice(0, 5); }
  return setup(CHECKPOINT_CHASE, { course: { a: courseCB(flagsA), b: courseCB(flagsB) }, progress: { a: done, b: flagsB.length ? done : 0 } });
}

test("claiming a checkpoint gives one event with its cell and label, for both teams at once", () => {
  const next = play(CHECKPOINT_CHASE, race([{ x: 4, y: 4 }], [{ x: 11, y: 6 }], 3), bothMove);
  assert.deepEqual(scores(next), [
    { kind: "checkpoint", team: "a", x: 4, y: 4, label: "A4" },
    { kind: "checkpoint", team: "b", x: 11, y: 6, label: "B4" },
  ]);
  assert.deepEqual(next.progress, { a: 4, b: 4 });
  assert.deepEqual(scores(play(CHECKPOINT_CHASE, next, right)), [], "The event doesn't repeat on the next tick");
});

test("Dash marks only the checkpoint on its second tile, and Reach marks its own", () => {
  const first = play(CHECKPOINT_CHASE, race([{ x: 4, y: 4 }]), right, [["a", "dash"]]);
  assert.deepEqual(scores(first), [{ kind: "checkpoint", team: "a", x: 4, y: 4, label: "A1" }]);
  const second = play(CHECKPOINT_CHASE, race([{ x: 5, y: 4 }]), right, [["a", "dash"]]);
  assert.deepEqual(scores(second), [{ kind: "checkpoint", team: "a", x: 5, y: 4, by: "dash", label: "A1" }]);
  const both = play(CHECKPOINT_CHASE, race([{ x: 4, y: 4 }, { x: 5, y: 4 }]), right, [["a", "dash"]]);
  assert.deepEqual(scores(both).map(({ label, by }) => [label, by]), [["A1", undefined], ["A2", "dash"]]);
  for (const y of [3, 5]) {
    const reached = play(CHECKPOINT_CHASE, race([{ x: 4, y }]), right, [["a", "reach"]]);
    assert.deepEqual(scores(reached), [{ kind: "checkpoint", team: "a", x: 4, y, by: "reach", label: "A1" }]);
  }
});

test("driving past the next checkpoint or onto a later one gives no event", () => {
  assert.deepEqual(scores(play(CHECKPOINT_CHASE, race([{ x: 4, y: 3 }]), right)), []);
  assert.deepEqual(scores(play(CHECKPOINT_CHASE, race([{ x: 9, y: 1 }, { x: 4, y: 4 }]), right)), []);
});

test("the fifth checkpoint gives five with every label instead of a checkpoint event", () => {
  const labels = ["A1", "A2", "A3", "A4", "A5"];
  const driven = play(CHECKPOINT_CHASE, race([{ x: 4, y: 4 }], [], 4), right);
  assert.equal(driven.endCause.kind, "checkpointFinish");
  assert.deepEqual(scores(driven), [{ kind: "five", team: "a", x: 4, y: 4, labels }]);
  const reached = play(CHECKPOINT_CHASE, race([{ x: 4, y: 3 }], [], 4), right, [["a", "reach"]]);
  assert.deepEqual(scores(reached), [{ kind: "five", team: "a", x: 4, y: 3, by: "reach", labels }]);
  const dashed = play(CHECKPOINT_CHASE, race([{ x: 4, y: 4 }, { x: 5, y: 4 }], [], 3), right, [["a", "dash"]]);
  assert.deepEqual(scores(dashed).map(({ kind, label, by }) => [kind, label, by]), [["checkpoint", "A4", undefined], ["five", undefined, "dash"]]);
});

test("both teams finishing together each get five, and a rival's fourth keeps its own event", () => {
  const tied = play(CHECKPOINT_CHASE, race([{ x: 4, y: 4 }], [{ x: 11, y: 6 }], 4), bothMove);
  assert.equal(tied.outcome, "tie");
  assert.deepEqual(scores(tied).map(({ kind, team, labels }) => [kind, team, labels.at(-1)]), [["five", "a", "A5"], ["five", "b", "B5"]]);
  const round = race([{ x: 4, y: 4 }], [{ x: 11, y: 6 }], 4);
  round.course.b = [...farAway.slice(0, 3), { x: 11, y: 6 }, { x: 9, y: 1 }];
  round.progress.b = 3;
  const won = play(CHECKPOINT_CHASE, round, bothMove);
  assert.equal(won.outcome, "a");
  assert.deepEqual(scores(won).map(({ kind, team }) => [kind, team]), [["five", "a"], ["checkpoint", "b"]]);
});

test("a fifth checkpoint lost to a wall on the Dash's second tile doesn't count as five", () => {
  const round = { ...race([{ x: 15, y: 4 }], [], 4), a: snakeAt(14, 4) };
  const next = play(CHECKPOINT_CHASE, round, right, [["a", "dash"]]);
  assert.equal(next.outcome, null);
  assert.equal(next.progress.a, 0);
  assert.deepEqual(next.stepEvents.map(({ kind, label }) => [kind, label]), [["checkpoint", "A5"], ["crash", undefined]]);
});

test("grabbing the hot apple gives one event, also with Dash and Hook", () => {
  function grab(x, taps) { return play(HOT_APPLE, setup(HOT_APPLE, { apple: { x, y: 4 } }), right, taps); }
  const driven = grab(4);
  assert.equal(driven.carrier, "a");
  assert.deepEqual(scores(driven), [{ kind: "grab", team: "a", x: 4, y: 4 }]);
  assert.deepEqual(scores(play(HOT_APPLE, driven, right)), [], "Carrying it on is not a new grab");
  assert.deepEqual(scores(grab(4, [["a", "dash"]])), [{ kind: "grab", team: "a", x: 4, y: 4 }]);
  assert.deepEqual(scores(grab(5, [["a", "dash"]])), [{ kind: "grab", team: "a", x: 5, y: 4, by: "dash" }]);
  assert.deepEqual(scores(grab(7, [["a", "hook"]])), [{ kind: "grab", team: "a", x: 4, y: 4, by: "hook" }], "The hook brings it to the head");
});

test("Team B's grab names Team B", () => {
  const round = setup(HOT_APPLE, { apple: { x: 11, y: 6 } });
  assert.deepEqual(scores(play(HOT_APPLE, round, [null, null, "left", "left"])), [{ kind: "grab", team: "b", x: 11, y: 6 }]);
});

test("the fifth apple gives eat and five on the same cell, also with Dash and Hook", () => {
  function eat(x, pickups, taps) {
    return play(ORCHARD_SPRINT, setup(ORCHARD_SPRINT, { apple: { x, y: 4 }, pickups: { a: pickups, b: 0 } }), right, taps);
  }
  for (const [x, taps, cell] of [[4, [], 4], [5, [["a", "dash"]], 5], [7, [["a", "hook"]], 4]]) {
    const next = eat(x, 4, taps);
    assert.equal(next.endCause.kind, "orchardFive");
    assert.deepEqual(next.stepEvents.map(({ kind, team, x: at, y }) => [kind, team, at, y]), [["eat", "a", cell, 4], ["five", "a", cell, 4]]);
  }
  assert.deepEqual(scores(eat(4, 3)), [], "The fourth apple is an ordinary one");
});

test("a round that ends on time has no scoring event", () => {
  for (const modeId of [CHECKPOINT_CHASE, HOT_APPLE, ORCHARD_SPRINT]) {
    const mode = getRoundMode(modeId);
    assert.deepEqual(scores({ stepEvents: [], ...mode.timeout(setup(modeId, {})) }), [], modeId);
  }
});
