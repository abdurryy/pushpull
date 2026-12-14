// Tests: Hot Apple action calls, completed movement and score ordering.
import assert from "node:assert/strict";
import { test } from "node:test";
import { HOT_APPLE_HOLD_TICKS } from "../src/model/hotAppleRules.js";
import { advanceRoundActions, keyboardTeamSeats, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";
import { getRoundMode, HOT_APPLE } from "../src/model/roundModes.js";

const mode = getRoundMode(HOT_APPLE);
const [grip, rattle] = mode.actions.map(function actionIdCB(action) { return action.id; });
const seats = keyboardTeamSeats();
const idle = [null, null, null, null];

function request(team, actionId) {
  return { id: team + "-press", roundId: "hold", modeId: mode.id, team, seat: seats[team][0], actionId };
}

function board(holdTicks = 0) {
  return {
    ...mode.setup(),
    apple: null, carrier: "a", holdTicks,
    a: { heading: "right", body: [{ x: 10, y: 6 }] },
    b: { heading: "left", body: [{ x: 12, y: 5 }] },
  };
}

function tick(state, round, inputs, presses = [], tickNumber = 1) {
  const resolved = advanceRoundActions(state, { presses, seats, inputs, round, tick: tickNumber });
  return { ...resolved, round: mode.step(round, { inputs, actions: resolved.accepted, random: () => 0 }) };
}

test("Steady grip banks one extra tick, reports once and scores just one point", function () {
  const state = startRoundActions("hold", mode);
  const round = board(HOT_APPLE_HOLD_TICKS - 2);
  const inputs = ["right", "right", null, null];
  const normal = tick(state, round, inputs);
  assert.equal(normal.round.holdTicks, HOT_APPLE_HOLD_TICKS - 1);
  assert.equal(normal.round.outcome, null);

  const pressed = tick(state, round, inputs, [request("a", grip)]);
  assert.deepEqual(pressed.accepted.map(function idCB(action) { return action.actionId; }), [grip]);
  assert.equal(pressed.round.holdTicks, HOT_APPLE_HOLD_TICKS);
  assert.equal(pressed.round.outcome, "a");
  assert.deepEqual(pressed.round.score, { a: 1, b: 0 });
  assert.equal(roundActionSnapshot(pressed.state, 1, []).a[0].state, "spent");
  assert.equal(roundActionSnapshot(startRoundActions("replay", mode), 0, []).a[0].state, "ready");
});

test("the chaser can reach a normal pickup lead after the old grip deadline", function () {
  let round = mode.setup(undefined, () => 0);
  const stepsToApple = round.apple.x - round.a.body[0].x;
  for (let step = 0; step < stepsToApple; step += 1) {
    round = mode.step(round, { inputs: ["right", "right", null, null] });
  }
  assert.equal(round.carrier, "a");

  let result = tick(startRoundActions("hold", mode), round,
    ["right", "right", null, null], [request("a", grip)]);
  assert.equal(result.round.holdTicks, 2);
  result = tick(result.state, result.round, idle, [], 2);
  for (let elapsed = 3; elapsed <= 7; elapsed += 1) {
    result = tick(result.state, result.round, [null, null, "left", "left"], [], elapsed);
  }
  assert.equal(result.round.holdTicks, 8);
  assert.equal(result.round.outcome, null);

  result = tick(result.state, result.round, [null, null, "left", "left"], [request("b", rattle)], 8);
  assert.equal(result.accepted[0]?.actionId, rattle);
  assert.equal(result.round.holdTicks, 8);
  assert.equal(result.round.outcome, null);
});

test("a risky grip spends its charge but drops the apple before any scoring", function () {
  const round = { ...board(HOT_APPLE_HOLD_TICKS - 1), a: { heading: "left", body: [{ x: 0, y: 0 }] } };
  const crash = tick(startRoundActions("hold", mode), round, ["left", "left", null, null], [request("a", grip)]);
  assert.equal(crash.accepted.length, 1);
  assert.equal(crash.state.a[0].charges, 0);
  assert.equal(crash.round.carrier, null);
  assert.equal(crash.round.holdTicks, 0);
  assert.equal(crash.round.outcome, null);
  assert.deepEqual(crash.round.score, { a: 0, b: 0 });
});

test("Rattle can intercept the carrier's new cell even when the old position was too far away", function () {
  const result = tick(startRoundActions("hold", mode), board(0),
    ["right", "right", "left", "left"], [request("b", rattle)]);
  assert.equal(result.accepted.length, 1);
  assert.deepEqual(result.round.a.body[0], { x: 11, y: 6 });
  assert.deepEqual(result.round.b.body[0], { x: 11, y: 5 });
  assert.equal(result.round.carrier, "a");
  assert.equal(result.round.holdTicks, 0);
  assert.equal(result.state.b[1].charges, 0);
});

test("a chaser who crashes or misses the interception does not use a charge", function () {
  const state = startRoundActions("hold", mode);
  const press = request("b", rattle);
  const wide = tick(state, board(), [null, null, "right", "right"], [press]);
  assert.deepEqual(wide.accepted, []);
  assert.equal(roundActionSnapshot(wide.state, 1, []).b[1].state, "pending");
  const early = tick(wide.state, wide.round, idle, [press], 2);
  const expired = tick(early.state, early.round, idle, [], 3);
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

test("Rattle beats the scoring check when both teams execute an action on the last tick", function () {
  const round = board(HOT_APPLE_HOLD_TICKS - 1);
  const result = tick(startRoundActions("hold", mode), round, ["right", "right", "left", "left"], [
    request("a", grip), request("b", rattle),
  ]);
  assert.deepEqual(result.accepted.map(function idCB(action) { return action.actionId; }), [grip, rattle]);
  assert.equal(result.round.holdTicks, HOT_APPLE_HOLD_TICKS - 1);
  assert.equal(result.round.carrier, "a");
  assert.equal(result.round.outcome, null);
  assert.deepEqual(result.round.score, { a: 0, b: 0 });
  const held = tick(result.state, result.round, idle, [], 2);
  assert.equal(held.round.outcome, "a");
  assert.deepEqual(held.round.score, { a: 1, b: 0 });
});
