// Model tests: team cooperation, slot order and stale action requests at the tick boundary.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  advanceRoundActions, CALL_WINDOW_TICKS, grantRoundActions, keyboardTeamSeats, roundActionSnapshot, startRoundActions,
} from "../src/model/roundActions.js";
import { allRoundModes } from "../src/model/roundModes.js";
import { START_ROW, TEAM_A_START_X, TEAM_B_START_X } from "../src/model/doubleSnakeRules.js";
import { fixture, fixtureDuo, fixtureSolo } from "./fixtures/roundMode.js";

const round = fixture.setup(undefined, () => 0);
const seats = keyboardTeamSeats();

function press(id, seat, actionId = fixtureDuo.id) {
  return { id, actionId, seat, team: seat[0], roundId: "round", modeId: fixture.id };
}

function step(state, tick, presses) {
  return advanceRoundActions(state, { tick, presses, seats, round, inputs: [] });
}

test("two distinct seats are required and a duplicate cannot extend the window", function () {
  const firstTap = press("one", "a1");
  let next = step(startRoundActions("round", fixture), 1, [firstTap]);
  next = step(next.state, 2, [firstTap, press("same-seat", "a1")]);
  assert.deepEqual(next.accepted, []);
  assert.equal(roundActionSnapshot(next.state, 2, []).denied.a1[0], "same-seat");

  const expiry = 1 + CALL_WINDOW_TICKS;
  next = step(next.state, expiry, [firstTap, press("two", "a2")]);
  assert.deepEqual(next.accepted, []);
  const snapshot = roundActionSnapshot(next.state, expiry, []);
  assert.equal(snapshot.denied.a1[0], "one");
  assert.deepEqual(next.missed.map(({ kind, team, actionId }) => [kind, team, actionId]),
    [["action-miss", "a", fixtureDuo.id]]);
  assert.equal(snapshot.a[0].charges, 1);
  assert.equal(snapshot.a[0].state, "cooldown");
  assert.equal(snapshot.a[0].cooldownProgress, 0);
  assert.equal(snapshot.a[1].state, "ready");
  assert.equal(snapshot.b[0].state, "ready");

  const earlyRetry = press("too-early", "a1");
  next = step(next.state, expiry + 1, [earlyRetry]);
  assert.deepEqual(next.missed, []);
  assert.equal(roundActionSnapshot(next.state, expiry + 1, []).a[0].cooldownProgress, 1 - 2 / 3);
  next = step(next.state, expiry + 3, [earlyRetry, press("fresh", "a1"), press("fresh", "a2")]);
  assert.deepEqual(next.accepted.map(function teamCB(event) { return event.team; }), ["a"]);
});

test("a teammate can still confirm on the last eligible tick", function () {
  const first = press("one", "a1");
  const started = step(startRoundActions("round", fixture), 1, [first]);
  const next = step(started.state, CALL_WINDOW_TICKS, [first, press("two", "a2")]);
  assert.equal(next.accepted.length, 1);
  assert.deepEqual(next.missed, []);
});

test("each tap says which seat it came from, and whether the ability landed", function () {
  const first = press("one", "a1");
  const started = step(startRoundActions("round", fixture), 1, [first]);
  assert.deepEqual(started.taps, []);
  // Both teammates tapped, so both landed it.
  assert.deepEqual(step(started.state, 2, [first, press("two", "a2")]).taps,
    [{ seatKey: "a1", landed: true }, { seatKey: "a2", landed: true }]);
  // Nobody helped in time, so only the player who tapped wasted it, and only once.
  const expired = step(started.state, 1 + CALL_WINDOW_TICKS, [first]);
  assert.deepEqual(expired.taps, [{ seatKey: "a1", landed: false }]);
  assert.deepEqual(step(expired.state, 2 + CALL_WINDOW_TICKS, [first]).taps, []);
  // One tap is enough for this ability, so the teammate gets nothing for it.
  assert.deepEqual(step(startRoundActions("round", fixture), 1, [press("solo", "b2", fixtureSolo.id)]).taps,
    [{ seatKey: "b2", landed: true }]);
});

test("a tap that is refused, or loses its teammate, is not wasted", function () {
  const solo = press("solo", "a1", fixtureSolo.id);
  const used = step(startRoundActions("round", fixture), 1, [solo]);
  assert.deepEqual(step(used.state, 2, [press("cooling down", "a1", fixtureSolo.id)]).taps, []);

  const first = press("one", "a1");
  const started = step(startRoundActions("round", fixture), 1, [first]);
  const alone = { presses: [first], seats, round, inputs: [], livePresses: true, connectedSeats: { ...seats, a: ["a1"] } };
  const waiting = advanceRoundActions(started.state, { ...alone, tick: 2 });
  assert.deepEqual(advanceRoundActions(waiting.state, { ...alone, tick: 1 + CALL_WINDOW_TICKS }).taps, []);
  // Also when the teammate leaves on the very tick the time runs out.
  assert.deepEqual(advanceRoundActions(started.state, { ...alone, tick: 1 + CALL_WINDOW_TICKS }).taps, []);
});

test("a disconnect or cleared input cannot turn into a miss", function () {
  const first = press("one", "a1");
  const started = step(startRoundActions("round", fixture), 1, [first]);
  const tick = 1 + CALL_WINDOW_TICKS;
  for (const [presses, connectedSeats] of [[[], seats], [[first], { ...seats, a: ["a1"] }]]) {
    const next = advanceRoundActions(started.state, { tick, presses, seats, round, inputs: [], livePresses: true, connectedSeats });
    assert.deepEqual(next.missed, []);
    assert.equal(roundActionSnapshot(next.state, tick, []).a[0].state, "ready");
  }
});

test("a replacement request from the same phone cannot extend the window", function () {
  const started = step(startRoundActions("round", fixture), 1, [press("old", "a1")]);
  const duplicate = press("replacement", "a1");
  const pending = advanceRoundActions(started.state, { tick: 2, presses: [duplicate], seats, round, inputs: [], livePresses: true });
  assert.equal(pending.state.denied.a1[0], duplicate.id);
  const tick = 1 + CALL_WINDOW_TICKS;
  const expired = advanceRoundActions(pending.state, { tick, presses: [duplicate], seats, round, inputs: [], livePresses: true });
  assert.deepEqual(expired.accepted, []);
  assert.equal(expired.missed.length, 1);
});

test("wrong round, wrong mode and wrong seat cannot spend a charge", function () {
  const next = step(startRoundActions("round", fixture), 1, [
    { ...press("one", "a1", fixtureSolo.id), roundId: "previous" },
    { ...press("two", "a1", fixtureSolo.id), modeId: "other-mode" },
    { ...press("three", "a1", fixtureSolo.id), seat: "b2" },
  ]);
  assert.deepEqual(next.accepted, []);
  assert.equal(roundActionSnapshot(next.state, 1, []).a[1].charges, 2);
});

test("each team can act on the same tick and visible slot order preserves the other charge", function () {
  let next = step(startRoundActions("round", fixture), 1, [
    press("1", "a1"), press("2", "a2"), press("1", "b1"), press("2", "b2"),
    press("solo", "a1", fixtureSolo.id),
  ]);
  assert.deepEqual(next.accepted, [
    { kind: fixtureDuo.id, actionId: fixtureDuo.id, team: "a", x: TEAM_A_START_X, y: START_ROW },
    { kind: fixtureDuo.id, actionId: fixtureDuo.id, team: "b", x: TEAM_B_START_X, y: START_ROW },
  ]);
  assert.equal(roundActionSnapshot(next.state, 1, []).a[1].charges, 2);

  next = step(next.state, 2, []);
  assert.equal(next.accepted[0].actionId, fixtureSolo.id);
  assert.equal(roundActionSnapshot(next.state, 2, []).a[1].state, "cooldown");
  next = step(next.state, 3, [press("during cooldown", "a1", fixtureSolo.id)]);
  assert.deepEqual(next.accepted, []);
  assert.equal(roundActionSnapshot(next.state, 3, []).a[1].cooldownProgress, 0.25);
  assert.equal(roundActionSnapshot(next.state, 3, []).denied.a1[1], "during cooldown");
  next = step(next.state, 6, [press("during cooldown", "a1", fixtureSolo.id)]);
  assert.deepEqual(next.accepted, []);
  assert.equal(roundActionSnapshot(next.state, 6, []).a[1].state, "ready");
  next = step(next.state, 7, [press("after cooldown", "a1", fixtureSolo.id)]);
  assert.equal(next.accepted.length, 1);
});

test("a crate grant can refill or replace a spent slot and leaves a ready slot alone", function () {
  const { state } = step(startRoundActions("round", fixture), 1, [press("1", "a1"), press("2", "a2")]);
  const replacement = { ...fixtureSolo, id: "fixture-replacement" };
  const replaced = grantRoundActions(state, [{ team: "a", slot: 0, replacement }, { team: "a", slot: 1, replacement }]);
  assert.deepEqual(roundActionSnapshot(replaced, 1, []).a.map(function slotCB(slot) {
    return [slot.id, slot.charges, slot.state];
  }), [["fixture-replacement", 1, "ready"], [fixtureSolo.id, 2, "ready"]]);
  const refilled = grantRoundActions(state, [{ team: "a", slot: 0 }]);
  assert.equal(roundActionSnapshot(refilled, 1, []).a[0].id, fixtureDuo.id);
  assert.equal(roundActionSnapshot(refilled, 1, []).a[0].charges, 1);
});

// A line the TV can show: a string with more than spaces in it.
function isText(value) {
  return typeof value === "string" && value.trim() !== "";
}

// The TV rules card (#104) needs every mode to say how to win and when to use each action.
test("every registered mode has a rule, a goal and a call with its moment for each action", function () {
  for (const mode of allRoundModes()) {
    assert.ok(isText(mode.rule), mode.id + " has a rule");
    assert.ok(isText(mode.goal), mode.id + " has a goal");
    assert.ok(mode.actions.length > 0, mode.id + " has actions");
    for (const action of mode.actions) {
      assert.ok([action.label, action.call, action.when].every(isText), mode.id + " explains " + action.id);
    }
  }
});
