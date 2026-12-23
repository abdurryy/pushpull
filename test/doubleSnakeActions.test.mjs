// Rules regressions: run Dash and Hook (#656) through Double Snake and the shared mode interface.
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceRoundActions, CALL_WINDOW_TICKS, keyboardTeamSeats, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";
import { TEAM_B_START_X } from "../src/model/doubleSnakeRules.js";
import { DOUBLE_SNAKE, getRoundMode } from "../src/model/roundModes.js";

const mode = getRoundMode(DOUBLE_SNAKE);
const seats = keyboardTeamSeats();
const random = () => 0;
const right = ["right", "right", null, null];
const idle = [null, null, null, null];

function setup() {
  const round = mode.setup(undefined, random);
  return {
    round: { ...round, apple: { x: 1, y: 1 }, box: null, boxCooldown: 10 },
    state: startRoundActions("round-one", mode),
  };
}

function tap(actionId, seat = "a1", id = actionId + seat) {
  return { id, actionId, seat, team: seat[0], roundId: "round-one", modeId: mode.id };
}

function tick(game, tick, inputs, presses = [], weather = null) {
  const { state, accepted } = advanceRoundActions(game.state, { round: game.round, tick, inputs, seats, presses });
  const round = mode.step(game.round, { inputs, weather, tick, random, actions: accepted });
  return { round, state, accepted, slots: roundActionSnapshot(state, tick, []).a };
}

test("idle room values work with both keyboard and phone steering", () => {
  assert.equal(mode.combineSticks("idle", "up", "right"), null);
  assert.equal(mode.combineSticks("right", "idle", "up"), null);
  assert.equal(mode.combineSticks("idle", "idle", "right"), null);
});

test("Dash waits for matching sticks, works on the last tick of its window and spends once", () => {
  const press = tap("dash");
  const waiting = tick(setup(), 1, ["right", "left", null, null], [press]);
  assert.equal(waiting.slots[0].state, "pending");
  assert.equal(waiting.slots[0].charges, 1);
  const dashed = tick(waiting, 2, ["right", "right", "left", "left"], [press]);
  assert.deepEqual(dashed.accepted.map(({ kind, team }) => [kind, team]), [["dash", "a"]]);
  assert.equal(dashed.round.a.body[0].x, 5);
  assert.equal(dashed.round.b.body[0].x, TEAM_B_START_X - 1);
  assert.equal(dashed.slots[0].charges, 0);
  assert.deepEqual(tick(dashed, 3, right, [press]).accepted, []);
});

test("an expired request and a repeated press preserve the charge", () => {
  const press = tap("dash");
  const waiting = tick(setup(), 1, idle, [press]);
  const stillWaiting = tick(waiting, 2, idle, [press]);
  const expired = tick(stillWaiting, 1 + CALL_WINDOW_TICKS, right, [press]);
  assert.equal(expired.round.a.body[0].x, 4);
  assert.equal(expired.slots[0].state, "cooldown");
  assert.equal(expired.slots[0].charges, 1);
  assert.deepEqual(expired.accepted, []);
});

test("a rainy Dash checks both steps for pickups while the other snake moves once", () => {
  const game = setup();
  game.round.box = { x: 4, y: 4 };
  game.round.apple = { x: 5, y: 4 };
  const { round } = tick(game, 1, ["right", "right", "left", "left"], [tap("dash")], { wet: true });
  assert.equal(round.a.body[0].x, 5);
  assert.equal(round.b.body[0].x, TEAM_B_START_X - 1);
  assert.deepEqual(round.stepEvents.map(({ kind, x }) => [kind, x]), [["luckyGain", 4], ["eat", 5]]);
  assert.equal(round.stepEvents[0].outcome, "growth");
});

test("both teams can Dash together and tie on the second cell in rain", () => {
  const game = setup();
  game.round.b.body = [{ x: 7, y: 4 }, { x: 8, y: 4 }, { x: 9, y: 4 }];
  const { round, accepted } = tick(game, 1, ["right", "right", "left", "left"],
    [tap("dash"), tap("dash", "b2")], { wet: true });
  assert.deepEqual(accepted.map(({ team }) => team), ["a", "b"]);
  assert.equal(round.outcome, "tie");
  assert.deepEqual(round.score, { a: 0, b: 0 });
  assert.deepEqual(round.stepEvents.map(({ kind, team }) => [kind, team]), [["crash", "a"], ["crash", "b"]]);
});

test("an agreed Dash still crashes into a rival who has finished moving", () => {
  const game = setup();
  game.round.b.body = [{ x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 }];
  const { round, slots } = tick(game, 1, ["right", "right", "down", "down"], [tap("dash")]);
  assert.equal(round.outcome, "b");
  assert.equal(round.score.b, 1);
  assert.equal(slots[0].charges, 0);
});

test("Double Snake ignores retired action IDs and exposes Dash and Hook", () => {
  const retired = ["ping", "shed", "hold", "orchard-sprint", "orchard-reel"].map(id => tap(id));
  const { accepted, slots } = tick(setup(), 1, right, retired);
  assert.deepEqual(accepted, []);
  assert.deepEqual(slots.map(slot => [slot.id, slot.state, slot.charges]), [["dash", "ready", 1], ["hook", "ready", 1]]);
});

test("Hook pulls the apple in Double Snake and the snake grows as it eats it", () => {
  const game = setup();
  game.round.apple = { x: 7, y: 4 };
  const { round, accepted, slots } = tick(game, 1, right, [tap("hook")]);
  assert.deepEqual(accepted.map(({ kind, to }) => [kind, to]), [["hook", { x: 4, y: 4 }]]);
  assert.deepEqual(round.a.body[0], { x: 4, y: 4 });
  assert.deepEqual(round.stepEvents.map(({ kind, team }) => [kind, team]), [["eat", "a"]]);
  assert.equal(slots[1].charges, 0);
});

test("a frozen snake preserves its Dash and Hook charges", () => {
  const game = setup();
  game.round.a.frozenTicks = 2;
  game.round.apple = { x: 7, y: 4 };
  const frozen = tick(game, 1, right, [tap("dash"), tap("hook")]);
  assert.deepEqual(frozen.accepted, []);
  assert.equal(frozen.slots[0].charges, 1);
  assert.equal(frozen.slots[1].charges, 1);
});
