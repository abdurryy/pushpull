// Model tests: In Sync actions keep the shared timing and charge rules.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ECHO_STEP, IN_SYNC, UNISON } from "../src/model/inSyncRules.js";
import { advanceRoundActions, keyboardTeamSeats, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";
import { getRoundMode } from "../src/model/roundModes.js";

const mode = getRoundMode(IN_SYNC);
const seats = keyboardTeamSeats();
const together = ["right", "right", null, null];

function board() {
  const round = mode.setup({ a: 2, b: 3 }, () => 0);
  return { ...round, apple: { x: 8, y: 8 }, box: null, boxCooldown: 10 };
}

function press(actionId, seat = "a1", id = seat) {
  return { id, roundId: "round-1", modeId: IN_SYNC, team: seat[0], seat, actionId };
}

function advance(round, inputs, presses, tick = 1, state = startRoundActions("round-1", mode)) {
  return advanceRoundActions(state, { round, inputs, presses, tick, seats });
}

function step(round, inputs, actions = []) {
  return mode.step(round, { inputs, actions, random: () => 0 });
}

test("Echo step carries one straight step after agreement and then stops", function () {
  const before = step(board(), together);
  const x = before.a.body[0].x;
  const oneStick = ["right", null, null, null];
  const { accepted, state } = advance(before, oneStick, [press(ECHO_STEP)]);
  assert.deepEqual(accepted.map(event => event.actionId), [ECHO_STEP]);
  assert.equal(roundActionSnapshot(state, 1, []).a[0].state, "spent");
  const after = step(before, oneStick, accepted);
  assert.deepEqual(after.a.body[0], { x: x + 1, y: 6 });
  assert.equal(after.a.heading, "right");
  assert.equal(after.lastAgreed.a, null);
  const repeated = advance(after, oneStick, [press(ECHO_STEP, "a1", "second-tap")], 2, state);
  assert.deepEqual(repeated.accepted, []);
  assert.deepEqual(step(after, oneStick, repeated.accepted).a.body, after.a.body);
});

test("Echo step needs recent agreement, exactly one neutral stick and the same direction", function () {
  const initial = board();
  const afterAgreement = step(initial, together);
  const oneStick = ["right", null, null, null];
  const stopped = step(afterAgreement, oneStick);
  const cases = [
    [initial, oneStick],
    [stopped, oneStick],
    [afterAgreement, [null, null, null, null]],
    [afterAgreement, ["up", null, null, null]],
    [afterAgreement, ["right", "up", null, null]],
    [afterAgreement, together],
  ];
  for (const [round, inputs] of cases) {
    const { state, accepted } = advance(round, inputs, [press(ECHO_STEP)]);
    assert.equal(state.a[0].charges, 1);
    assert.deepEqual(accepted, []);
  }
  assert.equal(advance(afterAgreement, ["idle", "right", null, null], [press(ECHO_STEP)]).accepted.length, 1);
});

test("Unison needs two distinct seats on time and matching directions", function () {
  const round = board();
  const first = press(UNISON);
  const other = press(UNISON, "a2");
  const start = advance(round, together, [first]);
  assert.deepEqual(start.accepted, []);
  assert.equal(roundActionSnapshot(start.state, 1, []).a[1].state, "pending");
  const timely = advance(round, together, [other], 2, start.state);
  assert.deepEqual(timely.accepted.map(event => event.actionId), [UNISON]);
  assert.equal(timely.state.a[1].charges, 0);
  assert.deepEqual(step(round, together, timely.accepted).a.body[0], { x: round.a.body[0].x + 2, y: 6 });

  const sameSeat = advance(round, together, [first, press(UNISON, "a1", "second-tap")], 2, start.state);
  const missed = advance(round, together, [other], 3, sameSeat.state);
  assert.deepEqual(missed.accepted, []);
  assert.equal(missed.state.a[1].charges, 1);
  const different = advance(round, ["right", "up", null, null], [first, other]);
  assert.deepEqual(different.accepted, []);
  assert.equal(different.state.a[1].charges, 1);
  assert.equal(roundActionSnapshot(startRoundActions("round-2", mode), 1, []).a[1].state, "ready");
});

test("both teams' Unison extra steps check collisions together and preserve an earlier apple", function () {
  const round = board();
  round.a.body = [{ x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 }];
  round.b.body = [{ x: 8, y: 6 }, { x: 9, y: 6 }, { x: 10, y: 6 }];
  round.apple = { x: 5, y: 6 };
  const racing = ["right", "right", "left", "left"];
  const calls = ["a1", "a2", "b1", "b2"].map(seat => press(UNISON, seat));
  const { accepted, state } = advance(round, racing, calls);
  assert.deepEqual(accepted.map(event => event.team), ["a", "b"]);
  assert.deepEqual([state.a[1].charges, state.b[1].charges], [0, 0]);
  const next = step(round, racing, accepted);
  assert.equal(next.outcome, "tie");
  assert.deepEqual(next.endCause, { kind: "headOn" });
  assert.deepEqual(next.stepEvents.map(event => [event.kind, event.team]), [["eat", "a"], ["crash", "a"], ["crash", "b"]]);
  assert.deepEqual(next.score, round.score);
});

test("Echo step uses the ordinary crash rule when a teammate is holding toward a wall", function () {
  const round = board();
  round.a.body = [{ x: 0, y: 6 }, { x: 1, y: 6 }, { x: 2, y: 6 }];
  round.lastAgreed.a = "left";
  const inputs = ["left", null, null, null];
  const { accepted, state } = advance(round, inputs, [press(ECHO_STEP)]);
  assert.equal(state.a[0].charges, 0);
  const crash = step(round, inputs, accepted);
  assert.equal(crash.endCause.teams.a, "wall");
  assert.deepEqual(crash.score, { a: 2, b: 4 });
});
