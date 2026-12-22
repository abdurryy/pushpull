// Model tests: partner input, action charges, and the actual landing or extra cell.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, ROWS } from "../src/model/doubleSnakeRules.js";
import { advanceRoundActions, CALL_WINDOW_TICKS, keyboardTeamSeats, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";
import { getRoundMode, WRAPAROUND } from "../src/model/roundModes.js";
import { EDGE_HOOK, SLIPSTREAM } from "../src/model/wraparoundRules.js";

const mode = getRoundMode(WRAPAROUND);
const lastColumn = COLUMNS - 1;
const lastRow = ROWS - 1;
const seats = keyboardTeamSeats();
const rightTogether = ["right", "right", null, null];

function snake(heading, ...cells) {
  return { heading, body: cells.map(function pointCB([x, y]) { return { x, y }; }) };
}

function atRightEdge(y, b = snake("left", [10, 7], [11, 7], [12, 7])) {
  return {
    a: snake("right", [lastColumn, y], [lastColumn - 1, y], [lastColumn - 2, y]),
    b, apple: { x: 8, y: 8 }, score: { a: 2, b: 3 }, outcome: null, stepEvents: [],
  };
}

function press(actionId, team = "a", seat = "a1", id = "press-1") {
  return { id, roundId: "round-1", modeId: WRAPAROUND, team, seat, actionId };
}

function advance(round, inputs, presses, tick = 1, state = startRoundActions("round-1", mode)) {
  return advanceRoundActions(state, { round, inputs, presses, tick, seats });
}

function step(round, inputs, actions) {
  return mode.step(round, { inputs, actions, random: () => 0 });
}

test("Edge hook accepts either caller seat, lands to the side and faces that turn", function () {
  const round = atRightEdge(5, snake("up", [0, 5], [0, 6], [0, 7]));
  const inputs = ["up", "up", null, null];
  const { accepted, state } = advance(round, inputs, [press(EDGE_HOOK, "a", "a2")]);
  assert.equal(accepted.length, 1);
  assert.equal(accepted[0].actionId, EDGE_HOOK);
  const next = step(round, inputs, accepted);
  assert.equal(next.outcome, null);
  assert.deepEqual(next.a.body[0], { x: 0, y: 4 });
  assert.equal(next.a.heading, "up");
  assert.equal(next.a.body.length, round.a.body.length);
  assert.equal(roundActionSnapshot(state, 1, []).a[0].state, "spent");

  const otherTurn = ["down", "down", null, null];
  const clear = atRightEdge(5);
  assert.deepEqual(step(clear, otherTurn, advance(clear, otherTurn, [press(EDGE_HOOK)]).accepted).a.body[0], { x: 0, y: 6 });
});

test("Edge hook checks its real landing, including a corner that wraps both axes", function () {
  const inputs = ["up", "up", null, null];
  const round = atRightEdge(0);
  const hook = advance(round, inputs, [press(EDGE_HOOK)]).accepted;
  assert.deepEqual(step(round, inputs, hook).a.body[0], { x: 0, y: lastRow });

  const blocked = atRightEdge(0, snake("right", [0, lastRow], [1, lastRow], [2, lastRow]));
  const { accepted, state } = advance(blocked, inputs, [press(EDGE_HOOK)]);
  const crash = step(blocked, inputs, accepted);
  assert.equal(crash.endCause.teams.a, "rival");
  assert.equal(state.a[0].charges, 0);
});

test("disagreeing sticks wait, can confirm on the last tick, and a duplicate cannot extend the window", function () {
  const round = atRightEdge(5);
  const wrong = ["up", "right", null, null];
  const request = press(EDGE_HOOK);
  const waiting = advance(round, wrong, [request]);
  const pending = roundActionSnapshot(waiting.state, 1, []).a[0];
  assert.equal(pending.state, "pending");
  assert.equal(pending.charges, 1);
  const right = ["up", "up", null, null];
  assert.equal(advance(round, right, [], 2, waiting.state).accepted.length, 1);

  const repeated = advance(round, wrong, [request, { ...request, id: "another-tap" }], 2, waiting.state);
  const expired = advance(round, right, [], 1 + CALL_WINDOW_TICKS, repeated.state);
  assert.equal(expired.accepted.length, 0);
  assert.deepEqual(roundActionSnapshot(expired.state, 1 + CALL_WINDOW_TICKS, []).a.map(slot => [slot.state, slot.charges]),
    [["cooldown", 1], ["ready", 1]]);
});

test("Slipstream waits until a crossing and checks the first and extra cell separately", function () {
  const early = atRightEdge(5);
  early.a = snake("right", [lastColumn - 1, 5], [lastColumn - 2, 5], [lastColumn - 3, 5]);
  assert.equal(advance(early, rightTogether, [press(SLIPSTREAM)]).accepted.length, 0);
  const edge = atRightEdge(5);
  assert.equal(advance(edge, ["right", null, null, null], [press(SLIPSTREAM)]).accepted.length, 0);
  const firstBlocked = atRightEdge(5, snake("up", [0, 5], [0, 6], [0, 7]));
  const first = step(firstBlocked, rightTogether, advance(firstBlocked, rightTogether, [press(SLIPSTREAM)]).accepted);
  assert.equal(first.endCause.teams.a, "rival");
  assert.deepEqual(first.a.body[0], firstBlocked.a.body[0]);

  const extraBlocked = atRightEdge(5, snake("up", [1, 5], [1, 6], [1, 7]));
  extraBlocked.apple = { x: 0, y: 5 };
  const second = step(extraBlocked, rightTogether, advance(extraBlocked, rightTogether, [press(SLIPSTREAM)]).accepted);
  assert.equal(second.endCause.teams.a, "rival");
  assert.deepEqual(second.a.body[0], { x: 0, y: 5 });
  assert.deepEqual(second.stepEvents.map(event => event.kind), ["eat", "crash"]);
});

test("Slipstream can collect on both moves and two extra moves can tie", function () {
  const round = atRightEdge(0);
  round.apple = { x: 0, y: 0 };
  const request = press(SLIPSTREAM);
  const { accepted, state } = advance(round, rightTogether, [request]);
  const next = step(round, rightTogether, accepted);
  assert.deepEqual(next.a.body[0], { x: 1, y: 0 });
  assert.equal(next.a.body.length, round.a.body.length + 2);
  assert.deepEqual(next.stepEvents.map(({ kind, x, y }) => [kind, x, y]), [["eat", 0, 0], ["eat", 1, 0]]);
  assert.equal(advance(round, rightTogether, [request], 2, state).accepted.length, 0);
  assert.deepEqual(roundActionSnapshot(startRoundActions("round-2", mode), 0, []).a.map(slot => [slot.state, slot.charges]),
    [["ready", 1], ["ready", 1]]);

  const both = atRightEdge(1, snake("down", [1, lastRow], [1, lastRow - 1], [1, lastRow - 2]));
  const racing = ["right", "right", "down", "down"];
  const calls = [request, press(SLIPSTREAM, "b", "b1")];
  const tie = step(both, racing, advance(both, racing, calls).accepted);
  assert.equal(tie.outcome, "tie");
  assert.deepEqual(tie.endCause, { kind: "headOn" });
  assert.deepEqual(tie.score, both.score);
});
