// Tests: Hot Apple action calls, completed movement and hold time.
import assert from "node:assert/strict";
import { test } from "node:test";
import { HOT_APPLE_CALL_TICKS } from "../src/model/hotAppleRules.js";
import { advanceRoundActions, CALL_WINDOW_TICKS, keyboardTeamSeats, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";
import { getRoundMode, HOT_APPLE } from "../src/model/roundModes.js";

const mode = getRoundMode(HOT_APPLE);
const [grip, rattle] = mode.actions.map(function actionIdCB(action) { return action.id; });
const seats = keyboardTeamSeats();
const idle = [null, null, null, null];

function request(team, actionId) {
  return { id: team + "-press", roundId: "hold", modeId: mode.id, team, seat: seats[team][0], actionId };
}

function board(held = 0) {
  return {
    ...mode.setup(),
    apple: null, carrier: "a", holds: { a: held, b: 0 },
    a: { heading: "right", body: [{ x: 10, y: 6 }] },
    b: { heading: "left", body: [{ x: 12, y: 5 }] },
  };
}

function tick(state, round, inputs, presses = [], tickNumber = 1) {
  const resolved = advanceRoundActions(state, { presses, seats, inputs, round, tick: tickNumber });
  return { ...resolved, round: mode.step(round, { inputs, actions: resolved.accepted, random: () => 0 }) };
}

test("Steady grip adds extra hold time once", function () {
  const state = startRoundActions("hold", mode);
  const round = board(20);
  const inputs = ["right", "right", null, null];
  assert.equal(tick(state, round, inputs).round.holds.a, 21);

  const pressed = tick(state, round, inputs, [request("a", grip)]);
  assert.deepEqual(pressed.accepted.map(function idCB(action) { return action.actionId; }), [grip]);
  assert.deepEqual(pressed.round.holds, { a: 21 + HOT_APPLE_CALL_TICKS, b: 0 });
  assert.equal(pressed.round.outcome, null);
  assert.equal(roundActionSnapshot(pressed.state, 1, []).a[0].state, "spent");
  assert.equal(roundActionSnapshot(startRoundActions("replay", mode), 0, []).a[0].state, "ready");
});

test("a risky grip spends its charge but drops the apple before the extra time counts", function () {
  const round = { ...board(15), a: { heading: "left", body: [{ x: 0, y: 0 }] } };
  const crash = tick(startRoundActions("hold", mode), round, ["left", "left", null, null], [request("a", grip)]);
  assert.equal(crash.accepted.length, 1);
  assert.equal(crash.state.a[0].charges, 0);
  assert.equal(crash.round.carrier, null);
  assert.deepEqual(crash.round.holds, { a: 15, b: 0 });
});

test("Rattle can intercept the carrier's new cell even when the old position was too far away", function () {
  const result = tick(startRoundActions("hold", mode), board(0),
    ["right", "right", "left", "left"], [request("b", rattle)]);
  assert.equal(result.accepted.length, 1);
  assert.deepEqual(result.round.a.body[0], { x: 11, y: 6 });
  assert.deepEqual(result.round.b.body[0], { x: 11, y: 5 });
  assert.equal(result.round.carrier, "a");
  assert.equal(result.round.holds.a, 0);
  assert.equal(result.state.b[1].charges, 0);
});

test("a chaser who crashes or misses the interception does not use a charge", function () {
  const state = startRoundActions("hold", mode);
  const press = request("b", rattle);
  const wide = tick(state, board(), [null, null, "right", "right"], [press]);
  assert.deepEqual(wide.accepted, []);
  assert.equal(roundActionSnapshot(wide.state, 1, []).b[1].state, "pending");
  const early = tick(wide.state, wide.round, idle, [press], 2);
  const expired = tick(early.state, early.round, idle, [], 1 + CALL_WINDOW_TICKS);
  assert.equal(expired.state.b[1].charges, 1);
  assert.equal(expired.state.denied.b1[1], press.id);

  const crash = tick(state, board(), ["right", "right", "up", "up"], [press]);
  assert.equal(crash.accepted.length, 0);
  const collisionBoard = {
    ...board(), b: { heading: "down", body: [{ x: 11, y: 5 }] },
  };
  const collision = tick(state, collisionBoard, ["right", "right", "down", "down"], [press]);
  assert.deepEqual(collision.accepted, []);
  assert.equal(collision.round.carrier, null);
  assert.equal(collision.state.b[1].charges, 1);
});

test("Rattle takes hold time from the carrier's total and leaves the apple", function () {
  const result = tick(startRoundActions("hold", mode), board(20),
    ["right", "right", "left", "left"], [request("b", rattle)]);
  assert.deepEqual(result.round.holds, { a: 21 - HOT_APPLE_CALL_TICKS, b: 0 });
  assert.equal(result.round.carrier, "a");
});

test("Steady grip and Rattle on the same tick cancel out", function () {
  const result = tick(startRoundActions("hold", mode), board(20), ["right", "right", "left", "left"], [
    request("a", grip), request("b", rattle),
  ]);
  assert.deepEqual(result.accepted.map(function idCB(action) { return action.actionId; }), [grip, rattle]);
  assert.deepEqual(result.round.holds, { a: 21, b: 0 });
});
