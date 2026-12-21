// Rules regressions: run Switcheroo's calls through the same action state as the hosted modes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceRoundActions, keyboardTeamSeats, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";
import {
  createSwitcherooRound, FLIP_INTERVAL_TICKS, FLIP_WARNING_TICKS, PASS_THE_FLIP, STEADY_STICK, stepSwitcherooRound, switcherooPhase,
} from "../src/model/switcherooRules.js";
import { switcherooActions } from "../src/model/switcherooActions.js";

const mode = { id: "switcheroo", actions: switcherooActions };
const seats = keyboardTeamSeats();
const random = () => 0;
const flip = FLIP_INTERVAL_TICKS;
const warning = flip - FLIP_WARNING_TICKS;
const idle = [null, null, null, null];
const agree = ["right", "right", "left", "left"];

function start(id = "round-one") {
  return { round: createSwitcherooRound(undefined, random), state: startRoundActions(id, mode) };
}

function tap(actionId, seat, id = actionId + seat, roundId = "round-one") {
  return { id, actionId, seat, team: seat[0], roundId, modeId: mode.id };
}

function step(game, tick, inputs, presses = []) {
  const { state, accepted } = advanceRoundActions(game.state, { round: game.round, tick, inputs, seats, presses });
  const round = stepSwitcherooRound(game.round, { inputs, tick, random, actions: accepted });
  return { state, round, accepted, snapshot: roundActionSnapshot(state, tick, []) };
}

test("Steady stick uses one charge per team for one tick, including simultaneous calls", () => {
  const game = start();
  const waiting = step(game, flip, agree);
  const calls = [tap(STEADY_STICK, "a1"), tap(STEADY_STICK, "b2")];
  const steady = step(waiting, flip + 1, agree, calls);
  assert.deepEqual(steady.accepted.map(({ team, kind }) => [team, kind]), [["a", STEADY_STICK], ["b", STEADY_STICK]]);
  assert.equal(steady.round.a.body[0].x, game.round.a.body[0].x + 1);
  assert.equal(steady.round.b.body[0].x, game.round.b.body[0].x - 1);
  assert.equal(steady.snapshot.a[0].state, "spent");
  assert.equal(steady.snapshot.b[0].state, "spent");
  const after = step(steady, flip + 2, agree, [...calls, tap(STEADY_STICK, "a2")]);
  assert.deepEqual(after.accepted, []);
  assert.deepEqual(after.round.a.body, steady.round.a.body);
  assert.deepEqual(after.round.b.body, steady.round.b.body);
});

test("Steady stick also restores matching vertical inputs for one tick", () => {
  const game = start();
  const inputs = ["up", "up", "down", "down"];
  const steady = step(game, flip, inputs, [tap(STEADY_STICK, "a1"), tap(STEADY_STICK, "b2")]);
  assert.equal(steady.round.a.body[0].y, game.round.a.body[0].y - 1);
  assert.equal(steady.round.b.body[0].y, game.round.b.body[0].y + 1);
  const after = step(steady, flip + 1, inputs);
  assert.deepEqual(after.round.a.body, steady.round.a.body);
  assert.deepEqual(after.round.b.body, steady.round.b.body);
});

test("Steady stick rejects an early call and lets a mismatched request expire", () => {
  const early = step(start(), flip - 1, idle, [tap(STEADY_STICK, "a1")]);
  const active = step(early, flip, agree);
  assert.deepEqual(active.accepted, []);
  assert.equal(active.snapshot.a[0].charges, 1);

  const first = step(start(), flip, idle, [tap(STEADY_STICK, "a1")]);
  assert.equal(first.snapshot.a[0].state, "pending");
  const invalid = step(first, flip + 1, ["up", "down", null, null]);
  const expired = step(invalid, flip + FLIP_WARNING_TICKS, agree);
  assert.deepEqual(expired.accepted, []);
  assert.equal(expired.snapshot.a[0].state, "cooldown");
});

test("Pass the flip needs both seats within the window and affects one team for one phase", () => {
  const first = step(start(), warning, idle, [tap(PASS_THE_FLIP, "a1")]);
  assert.equal(first.snapshot.a[1].state, "pending");
  const passed = step(first, warning + 1, idle, [tap(PASS_THE_FLIP, "a1", "repeat"), tap(PASS_THE_FLIP, "a2")]);
  assert.deepEqual(passed.accepted.map(({ team, kind }) => [team, kind]), [["a", PASS_THE_FLIP]]);
  assert.equal(passed.snapshot.a[1].state, "spent");
  assert.equal(passed.snapshot.b[1].state, "ready");
  assert.equal(switcherooPhase(passed.round, "a", warning + 1).warningSeat, 1);
  assert.equal(switcherooPhase(passed.round, "b", warning + 1).warningSeat, 0);
  const flipped = step(passed, flip, ["left", "left", null, null]);
  assert.equal(switcherooPhase(flipped.round, "a", flip).activeSeat, 1);
  assert.equal(switcherooPhase(flipped.round, "a", 2 * flip).activeSeat, 1);
  assert.equal(switcherooPhase(flipped.round, "a", 3 * flip).activeSeat, 0);
  assert.deepEqual(flipped.round.a.body, passed.round.a.body);

  const replay = step(start("round-two"), 1, idle, [tap(PASS_THE_FLIP, "a1"), tap(PASS_THE_FLIP, "a2")]);
  assert.equal(switcherooPhase(replay.round, "a", flip).activeSeat, 0);
  assert.deepEqual(replay.snapshot.a.map(({ state, charges }) => [state, charges]), [["ready", 1], ["ready", 1]]);
});

test("duplicate taps and calls straddling a warning boundary preserve the Pass the flip charge", () => {
  const early = step(start(), warning - 1, idle, [tap(PASS_THE_FLIP, "a1")]);
  const warningStarted = step(early, warning, idle, [tap(PASS_THE_FLIP, "a2")]);
  assert.deepEqual(warningStarted.accepted, []);
  assert.equal(warningStarted.snapshot.a[1].charges, 1);

  const first = step(start(), flip - 1, idle, [tap(PASS_THE_FLIP, "a1"), tap(PASS_THE_FLIP, "a1", "repeat")]);
  const late = step(first, flip, idle, [tap(PASS_THE_FLIP, "a2")]);
  assert.deepEqual(late.accepted, []);
  const expired = step(late, flip + FLIP_WARNING_TICKS, idle);
  assert.equal(expired.snapshot.a[1].state, "cooldown");
  assert.equal(switcherooPhase(expired.round, "a", flip + FLIP_WARNING_TICKS).activeSeat, 0);
});
