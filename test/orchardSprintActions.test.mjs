// Rules regressions: run Orchard Sprint's Sprint and Reel apple actions (#83) through the shared mode interface.
import assert from "node:assert/strict";
import { test } from "node:test";
import { runInAction } from "mobx";
import { makeDemoModel } from "../src/model/DemoModel.js";
import { advanceRoundActions, CALL_WINDOW_TICKS, keyboardTeamSeats, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";
import { COLUMNS, START_ROW, TEAM_A_START_X } from "../src/model/doubleSnakeRules.js";
import { ORCHARD_SPRINT, getRoundMode } from "../src/model/roundModes.js";

const mode = getRoundMode(ORCHARD_SPRINT);
const seats = keyboardTeamSeats();
const random = () => 0;
const right = ["right", "right", null, null];
const SPRINT = 0;
const REEL = 1;

function row(headX, y, back) {
  return [0, 1, 2].map((index) => ({ x: headX + back * index, y }));
}

function setup(changes = {}) {
  const round = mode.setup(undefined, random);
  return { round: { ...round, apple: { x: 0, y: 0 }, ...changes }, state: startRoundActions("round-one", mode) };
}

function tap(actionId, seat = "a1", id = actionId + seat) {
  return { id, actionId, seat, team: seat[0], roundId: "round-one", modeId: mode.id };
}

function tick(game, tick, inputs, presses = []) {
  const { state, accepted, missed } = advanceRoundActions(game.state, { round: game.round, tick, inputs, seats, presses });
  const round = mode.step(game.round, { inputs, tick, random, actions: accepted });
  const snapshot = roundActionSnapshot(state, tick, []);
  return { round, state, accepted, missed, slots: snapshot.a, slotsB: snapshot.b };
}

test("both actions have distinct labels and start ready with one charge", () => {
  const { slots } = tick(setup(), 1, [null, null, null, null]);
  assert.deepEqual(slots.map(({ id, label, charges, state }) => [id, label, charges, state]), [
    ["orchard-sprint", "Sprint", 1, "ready"],
    ["orchard-reel", "Reel apple", 1, "ready"],
  ]);
});

test("Sprint waits for both sticks in one lane, takes two steps and spends once", () => {
  const press = tap("orchard-sprint");
  const waiting = tick(setup(), 1, ["right", "up", null, null], [press]);
  assert.equal(waiting.slots[SPRINT].state, "pending");
  const sprinted = tick(waiting, 2, right, [press]);
  assert.deepEqual(sprinted.accepted.map(({ kind, team }) => [kind, team]), [["orchard-sprint", "a"]]);
  assert.equal(sprinted.round.a.body[0].x, TEAM_A_START_X + 2);
  assert.equal(sprinted.slots[SPRINT].state, "spent");
  assert.deepEqual(tick(sprinted, 3, right, [tap("orchard-sprint", "a1", "again")]).accepted, []);
});

test("Sprint collects an apple on either substep", () => {
  const first = tick(setup({ apple: { x: TEAM_A_START_X + 1, y: START_ROW } }), 1, right, [tap("orchard-sprint")]);
  assert.deepEqual(first.round.pickups, { a: 1, b: 0 });
  const second = tick(setup({ apple: { x: TEAM_A_START_X + 2, y: START_ROW } }), 1, right, [tap("orchard-sprint")]);
  assert.deepEqual(second.round.pickups, { a: 1, b: 0 });
  assert.equal(second.round.a.body[0].x, TEAM_A_START_X + 2);
});

test("an early Sprint can crash on its second step, which burns the charge and costs a respawn", () => {
  const a = { heading: "right", body: row(COLUMNS - 2, 2, -1) };
  const result = tick(setup({ a }), 1, right, [tap("orchard-sprint")]);
  assert.deepEqual(result.round.stepEvents.map(({ kind, team }) => [kind, team]), [["crash", "a"]]);
  assert.deepEqual(result.round.a.body[0], { x: TEAM_A_START_X, y: START_ROW });
  assert.equal(result.slots[SPRINT].state, "spent");
  assert.equal(result.round.outcome, null);
});

test("Reel apple pulls an apple five cells ahead to the head, and the snake eats it that tick", () => {
  const result = tick(setup({ apple: { x: TEAM_A_START_X + 5, y: START_ROW } }), 1, right, [tap("orchard-reel")]);
  assert.deepEqual(result.accepted.map(({ kind, apple, to }) => [kind, apple, to]),
    [["orchard-reel", { x: TEAM_A_START_X + 5, y: START_ROW }, { x: TEAM_A_START_X + 1, y: START_ROW }]]);
  assert.equal(result.round.a.body[0].x, TEAM_A_START_X + 1);
  assert.deepEqual(result.round.pickups, { a: 1, b: 0 });
  assert.equal(result.slots[REEL].state, "spent");
});

test("Reel apple reaches two to five cells ahead, and no further", () => {
  for (const distance of [2, 3, 4, 5]) {
    const result = tick(setup({ apple: { x: TEAM_A_START_X + distance, y: START_ROW } }), 1, right, [tap("orchard-reel")]);
    assert.deepEqual(result.round.pickups, { a: 1, b: 0 }, "apple " + distance + " cells ahead");
  }
  const tooFar = tick(setup({ apple: { x: TEAM_A_START_X + 6, y: START_ROW } }), 1, right, [tap("orchard-reel")]);
  assert.deepEqual(tooFar.accepted, []);
  assert.equal(tooFar.slots[REEL].state, "pending");
});

test("a blocked pull leaves the apple and the charge where they were", () => {
  const apple = { x: TEAM_A_START_X + 5, y: START_ROW };
  // Team B's head sits in the lane the apple would slide along.
  const b = { heading: "down", body: [{ x: TEAM_A_START_X + 3, y: START_ROW }, { x: TEAM_A_START_X + 3, y: START_ROW - 1 }, { x: TEAM_A_START_X + 3, y: START_ROW - 2 }] };
  const result = tick(setup({ apple, b }), 1, right, [tap("orchard-reel")]);
  assert.deepEqual(result.accepted, []);
  assert.deepEqual(result.round.apple, apple);
  assert.equal(result.slots[REEL].charges, 1);
  assert.equal(result.slots[REEL].state, "pending");
});

test("Reel misses keep the charge and distinguish an empty lane from an obstacle", () => {
  const b = { heading: "down", body: [{ x: TEAM_A_START_X + 3, y: START_ROW }] };
  const apple = { x: TEAM_A_START_X + 5, y: START_ROW };
  const cases = [
    { game: setup(), reason: "out-of-reach", reach: 5 },
    { game: setup({ apple, b }), reason: "path-blocked", reach: 2 },
  ];
  for (const { game, reason, reach } of cases) {
    const press = tap("orchard-reel");
    const start = tick(game, 1, right, [press]);
    const expired = tick({ ...start, round: game.round }, 1 + CALL_WINDOW_TICKS, right, [press]);
    assert.deepEqual(expired.accepted, []);
    assert.deepEqual(expired.missed.map(event => [event.kind, event.reason, event.reach]), [["action-miss", reason, reach]]);
    assert.equal(expired.slots[REEL].missReason, reason);
    assert.equal(expired.slots[REEL].charges, 1);
    assert.equal(expired.slots[REEL].state, "cooldown");
    assert.equal(expired.slots[SPRINT].state, "ready");
    assert.equal(expired.slotsB[REEL].state, "ready");
  }
});

test("both teams reeling the same apple leave it in place and both keep the charge", () => {
  const a = { heading: "right", body: row(8, START_ROW, -1) };
  const b = { heading: "left", body: row(12, START_ROW, 1) };
  const apple = { x: 10, y: START_ROW };
  const result = tick(setup({ a, b, apple }), 1, ["right", "right", "left", "left"],
    [tap("orchard-reel", "a1"), tap("orchard-reel", "b1")]);
  assert.deepEqual(result.accepted, []);
  assert.deepEqual(result.round.apple, apple);
  assert.deepEqual(result.missed.map(event => [event.kind, event.team]), [["action-clash", "a"], ["action-clash", "b"]]);
  assert.equal(result.slots[REEL].charges, 1);
  assert.equal(result.slotsB[REEL].charges, 1);
  assert.equal(result.slots[REEL].state, "ready");
});

test("playing another round after a win starts both actions ready again", () => {
  const game = makeDemoModel();
  game.startRound(ORCHARD_SPRINT);
  // Team A agrees on right (D and H) and A1 calls Sprint (key 1).
  game.changeKey("KeyD", true);
  game.changeKey("KeyH", true);
  game.changeKey("Digit1", true);
  game.tick();
  assert.equal(game.actionSnapshot.a[SPRINT].state, "spent");

  runInAction(function winOnTimeACB() {
    game.round = { ...game.round, pickups: { a: 1, b: 0 } };
    game.deadline = 0;
  });
  game.tick();
  assert.equal(game.round.outcome, "a");
  game.playNextRound();
  assert.equal(game.playing, true);
  assert.deepEqual(game.actionSnapshot.a.map(({ state }) => state), ["ready", "ready"]);
  game.leaveDemo();
});
