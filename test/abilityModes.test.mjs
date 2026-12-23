// Rules regressions (#656): every apple mode offers Dash and Hook, and both work the same way in each of them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceRoundActions, CALL_WINDOW_TICKS, keyboardTeamSeats, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";
import { COLUMNS, START_ROW, TEAM_A_START_X } from "../src/model/doubleSnakeRules.js";
import { getRoundMode, listRoundModes } from "../src/model/roundModes.js";
import { FLIP_INTERVAL_TICKS } from "../src/model/switcherooRules.js";
import { makeDemoModel, roundActionKeyLabels } from "../src/model/DemoModel.js";

const APPLE_MODES = ["double-snake", "orchard-sprint", "orchard-sprint-crates", "closing-walls", "switcheroo", "wraparound", "hot-apple"];
const seats = keyboardTeamSeats();
const random = () => 0;
const right = ["right", "right", null, null];
const start = { x: TEAM_A_START_X, y: START_ROW };

function setup(mode, changes = {}) {
  const round = mode.setup(undefined, random);
  return { mode, round: { ...round, box: null, apple: { x: 0, y: 0 }, ...changes }, state: startRoundActions("round-one", mode) };
}

function tap(mode, actionId, seat = "a1") {
  return { id: actionId + seat, actionId, seat, team: seat[0], roundId: "round-one", modeId: mode.id };
}

function tick(game, tickNumber, inputs, presses = []) {
  const { mode } = game;
  const { state, accepted, missed } = advanceRoundActions(game.state, { round: game.round, tick: tickNumber, inputs, seats, presses });
  const round = mode.step(game.round, { inputs, tick: tickNumber, random, actions: accepted });
  const snapshot = roundActionSnapshot(state, tickNumber, []);
  return { mode, round, state, accepted, missed, slots: snapshot.a };
}

// Eating in the length modes, a pickup in Orchard Sprint, or picking the apple up in Hot Apple.
function collectedByA(round) {
  return round.carrier === "a" || round.stepEvents.some(event => event.kind === "eat" && event.team === "a");
}

test("every playable mode offers exactly Dash and Hook, or Dash and Reach in Checkpoint Chase", () => {
  for (const mode of listRoundModes({ includePilots: true })) {
    const expected = mode.id === "checkpoint-chase" ? ["dash", "reach"] : ["dash", "hook"];
    assert.deepEqual(mode.actions.map(action => action.id), expected, mode.id);
    assert.deepEqual(mode.actions.map(action => action.icon), expected.map(id => ({ dash: "rocket_launch", hook: "phishing", reach: "front_hand" })[id]), mode.id);
  }
});

for (const id of APPLE_MODES) {
  const mode = getRoundMode(id);

  test(id + ": Dash moves one extra tile and spends its charge once", () => {
    const dashed = tick(setup(mode), 1, right, [tap(mode, "dash")]);
    assert.deepEqual(dashed.accepted.map(({ kind, team }) => [kind, team]), [["dash", "a"]]);
    assert.deepEqual(dashed.round.a.body[0], { x: start.x + 2, y: start.y });
    assert.deepEqual(dashed.slots.map(slot => slot.state), ["spent", "ready"]);
    const normal = tick(dashed, 2, right, [tap(mode, "dash", "a2")]);
    assert.deepEqual(normal.round.a.body[0], { x: start.x + 3, y: start.y });
  });

  test(id + ": Dash collects an apple on its extra step", () => {
    const dashed = tick(setup(mode, { apple: { x: start.x + 2, y: start.y } }), 1, right, [tap(mode, "dash")]);
    assert.ok(collectedByA(dashed.round));
  });

  test(id + ": Hook pulls an apple from 2 to 5 tiles away and normal movement collects it", () => {
    for (const distance of [2, 5]) {
      const hooked = tick(setup(mode, { apple: { x: start.x + distance, y: start.y } }), 1, right, [tap(mode, "hook")]);
      assert.deepEqual(hooked.accepted.map(({ kind, to }) => [kind, to]), [["hook", { x: start.x + 1, y: start.y }]], distance + " tiles");
      assert.deepEqual(hooked.round.a.body[0], { x: start.x + 1, y: start.y });
      assert.ok(collectedByA(hooked.round), distance + " tiles");
      assert.equal(hooked.slots[1].state, "spent");
    }
  });

  test(id + ": Hook at 1 or 6 tiles keeps waiting, then misses as out of reach with its charge", () => {
    for (const distance of [1, 6]) {
      const game = setup(mode, { apple: { x: start.x + distance, y: start.y } });
      const press = tap(mode, "hook");
      const waiting = tick(game, 1, right, [press]);
      assert.deepEqual(waiting.accepted, []);
      const expired = tick({ ...waiting, round: { ...game.round, apple: { x: 0, y: 0 } } }, 1 + CALL_WINDOW_TICKS, right, [press]);
      assert.deepEqual(expired.missed.map(event => [event.kind, event.actionId, event.reason]), [["action-miss", "hook", "out-of-reach"]]);
      assert.equal(expired.slots[1].charges, 1);
      assert.equal(expired.slots[1].state, "cooldown");
      assert.equal(expired.slots[0].state, "ready", "the other button still works");
    }
  });
}

test("Hot Apple: a carrier's Dash counts the hold once and a carried apple can't be hooked", () => {
  const mode = getRoundMode("hot-apple");
  const carrying = setup(mode, { apple: null, carrier: "a", target: null, holds: { a: 10, b: 0 }, idleTicks: 0 });
  const dashed = tick(carrying, 1, right, [tap(mode, "dash")]);
  assert.deepEqual(dashed.round.a.body[0], { x: start.x + 2, y: start.y });
  assert.deepEqual(dashed.round.holds, { a: 11, b: 0 });

  // Team B can't steal it: with no loose apple the Hook keeps waiting and then misses as out of reach.
  const press = tap(mode, "hook", "b1");
  const left = [null, null, "left", "left"];
  const waiting = tick(carrying, 1, left, [press]);
  assert.deepEqual(waiting.accepted, []);
  const expired = tick({ ...waiting, round: carrying.round }, 1 + CALL_WINDOW_TICKS, left, [press]);
  assert.deepEqual(expired.missed.map(event => [event.team, event.reason]), [["b", "out-of-reach"]]);
});

test("Hot Apple: a Dash that crashes on its first step doesn't move the respawned snake again", () => {
  const mode = getRoundMode("hot-apple");
  const a = { heading: "right", body: [{ x: COLUMNS - 1, y: 2 }, { x: COLUMNS - 2, y: 2 }, { x: COLUMNS - 3, y: 2 }] };
  const crashed = tick(setup(mode, { a }), 1, right, [tap(mode, "dash")]);
  assert.deepEqual(crashed.round.stepEvents.map(({ kind, team }) => [kind, team]), [["crash", "a"]]);
  assert.deepEqual(crashed.round.a.body[0], { x: start.x, y: start.y });
});

test("Wraparound: a Dash can carry the snake across an edge", () => {
  const mode = getRoundMode("wraparound");
  const a = { heading: "right", body: [{ x: COLUMNS - 1, y: 2 }, { x: COLUMNS - 2, y: 2 }, { x: COLUMNS - 3, y: 2 }] };
  const dashed = tick(setup(mode, { a }), 1, right, [tap(mode, "dash")]);
  assert.equal(dashed.round.outcome, null);
  assert.deepEqual(dashed.round.a.body[0], { x: 1, y: 2 });
});

test("Closing Walls: a Dash into the closing wall crashes on its extra step", () => {
  const mode = getRoundMode("closing-walls");
  const a = { heading: "right", body: [{ x: COLUMNS - 2, y: 2 }, { x: COLUMNS - 3, y: 2 }, { x: COLUMNS - 4, y: 2 }] };
  const dashed = tick(setup(mode, { a }), 1, right, [tap(mode, "dash")]);
  assert.deepEqual(dashed.round.stepEvents.filter(event => event.kind === "crash").map(event => event.team), ["a"]);
});

test("a press from the previous mode, a retired ability or the other mode's second button never fires", () => {
  const mode = getRoundMode("checkpoint-chase");
  const game = setup(mode);
  const retired = ["shed", "hold", "orchard-sprint", "orchard-reel", "checkpoint-tag", "checkpoint-corner-cut", "wrap-edge-hook",
    "wrap-slipstream", "hot-apple-steady-grip", "hot-apple-rattle", "walls-tuck-tail", "walls-hold-wall", "switch-steady-stick",
    "switch-pass-flip", "hook"];
  const stale = { ...tap(mode, "dash"), modeId: "orchard-sprint" };
  const result = tick(game, 1, right, [stale, ...retired.map(id => tap(mode, id))]);
  assert.deepEqual(result.accepted, []);
  assert.deepEqual(result.slots.map(slot => slot.state), ["ready", "ready"]);
  assert.equal(result.round.a.body[0].x, start.x + 1);
});

test("the keyboard has two ability keys per player and the old third and fourth keys do nothing", () => {
  assert.deepEqual(roundActionKeyLabels, [["1", "2", "3", "4"], ["5", "6", "7", "8"]]);
  const game = makeDemoModel();
  game.startRound("double-snake", null);
  for (const key of ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma"]) game.changeKey(key, true);
  game.tick();
  assert.deepEqual(game.actionSnapshot.a.map(slot => slot.state), ["ready", "ready"]);
  assert.deepEqual(game.actionSnapshot.b.map(slot => slot.state), ["ready", "ready"]);
  game.leaveDemo();
});

test("switcheroo: during a flip, Dash reads the flipped steering the snake moves by", () => {
  const mode = getRoundMode("switcheroo");
  const game = setup(mode);
  const flipTick = FLIP_INTERVAL_TICKS + 1;
  // The flipped teammate pushes left, so after the flip both sticks steer right.
  const raw = [["left", "right", null, null], ["right", "left", null, null]]
    .find(inputs => mode.actionInputs(game.round, inputs, flipTick).slice(0, 2).every(stick => stick === "right"));
  const steering = mode.actionInputs(game.round, raw, flipTick);
  const { accepted } = advanceRoundActions(game.state, { round: game.round, tick: flipTick, inputs: steering, seats, presses: [tap(mode, "dash")] });
  assert.deepEqual(accepted.map(action => action.kind), ["dash"]);
  const round = mode.step(game.round, { inputs: raw, tick: flipTick, random, actions: accepted });
  assert.deepEqual(round.a.body[0], { x: start.x + 2, y: start.y });
  // Two raw sticks that agree disagree after the flip, so the Dash waits instead of spending its charge.
  const agreedRaw = mode.actionInputs(game.round, right, flipTick);
  const waiting = advanceRoundActions(game.state, { round: game.round, tick: flipTick, inputs: agreedRaw, seats, presses: [tap(mode, "dash")] });
  assert.deepEqual(waiting.accepted, []);
});
