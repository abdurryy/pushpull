// Model tests: both wall actions use the host's shared round and seat checks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CLOSING_WALLS, HOLD_WALL, SHRINK_INTERVAL, TUCK_TAIL, WARNING_TICKS } from "../src/model/closingWallsRules.js";
import { getRoundMode } from "../src/model/roundModes.js";
import { advanceRoundActions, keyboardTeamSeats, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";

const mode = getRoundMode(CLOSING_WALLS);
const seats = keyboardTeamSeats();
const closingTick = SHRINK_INTERVAL;
const inward = ["right", "right", null, null];
const idle = [null, null, null, null];

function board() {
  const round = mode.setup({ a: 2, b: 3 }, () => 0);
  return {
    ...round,
    a: { heading: "right", body: [{ x: 1, y: 5 }, { x: 0, y: 5 }, { x: 0, y: 6 }] },
    apple: { x: 8, y: 8 },
  };
}

function press(actionId, seat = "a1", id = seat) {
  return { id, roundId: "round-1", modeId: CLOSING_WALLS, team: seat[0], seat, actionId };
}

function advance(round, inputs, presses, tick = closingTick, state = startRoundActions("round-1", mode)) {
  return advanceRoundActions(state, { round, inputs, presses, tick, seats });
}

function step(round, inputs, tick, actions = []) {
  return mode.step(round, { inputs, tick, actions, random: () => 0 });
}

test("Tuck tail removes one segment before movement, saving a tail still outside", function () {
  const round = board();
  const hit = step(round, inward, closingTick);
  assert.equal(hit.outcome, null);
  assert.equal(hit.a.frozenTicks, 3);
  const { accepted, state } = advance(round, inward, [press(TUCK_TAIL)]);
  assert.deepEqual(accepted.map(event => event.actionId), [TUCK_TAIL]);
  assert.equal(state.a[0].charges, 0);
  const escaped = step(round, inward, closingTick, accepted);
  assert.deepEqual(escaped.a.body, [{ x: 2, y: 5 }, { x: 1, y: 5 }]);
  assert.equal(escaped.outcome, null);
  assert.deepEqual(escaped.score, round.score);
});

test("Tuck tail needs a warning, two inward sticks and more than the minimum length", function () {
  const round = board();
  const early = closingTick - WARNING_TICKS - 1;
  const cases = [
    [round, inward, early],
    [round, ["left", "left", null, null], closingTick],
    [round, ["right", "up", null, null], closingTick],
    [{ ...round, a: { ...round.a, body: round.a.body.slice(0, 2) } }, inward, closingTick],
  ];
  for (const [current, inputs, tick] of cases) {
    const { state, accepted } = advance(current, inputs, [press(TUCK_TAIL)], tick);
    assert.deepEqual(accepted, []);
    assert.equal(state.a[0].charges, 1);
  }
  const towardNeck = board();
  towardNeck.a.body = [{ x: 2, y: 5 }, { x: 3, y: 5 }, { x: 4, y: 5 }, { x: 5, y: 5 }];
  const used = advance(towardNeck, inward, [press(TUCK_TAIL)]);
  assert.deepEqual(step(towardNeck, inward, closingTick, used.accepted).a.body[0], towardNeck.a.body[0]);
});

test("Hold wall requires both seats to tap in the last second, without duplicates or early carry-over", function () {
  const round = board();
  const first = press(HOLD_WALL);
  const partner = press(HOLD_WALL, "a2");
  const early = advance(round, idle, [first, partner], closingTick - 3);
  assert.deepEqual(early.accepted, []);
  const missed = advance(round, idle, [partner], closingTick, early.state);
  assert.deepEqual(missed.accepted, []);
  assert.equal(missed.state.a[1].charges, 1);
  const waiting = advance(round, idle, [first], closingTick - 2);
  assert.equal(advance(round, idle, [partner], closingTick, waiting.state).accepted.length, 1);
  assert.deepEqual(advance(round, idle, [first, press(HOLD_WALL, "a1", "second-tap")]).accepted, []);
  assert.equal(advance(round, idle, [first, partner]).state.a[1].charges, 0);
  const narrowed = step(round, inward, closingTick, advance(round, idle, [first]).accepted);
  assert.equal(narrowed.safeArea.left, 1);
});

test("both teams can spend Hold wall together, but a delayed boundary still closes next tick", function () {
  const round = board();
  round.a.body = [{ x: 2, y: 5 }, { x: 3, y: 5 }, { x: 4, y: 5 }];
  const calls = ["a1", "a2", "b1", "b2"].map(seat => press(HOLD_WALL, seat));
  const { accepted, state } = advance(round, idle, calls);
  assert.deepEqual(accepted.map(event => event.team), ["a", "b"]);
  assert.deepEqual([state.a[1].charges, state.b[1].charges], [0, 0]);
  const held = step(round, idle, closingTick, accepted);
  assert.equal(held.safeArea.left, 0);
  assert.equal(held.wallWarning.ticksLeft, 1);
  assert.equal(held.wallDelayed, true);
  assert.deepEqual(advance(held, idle, calls, closingTick + 1).accepted, []);
  const narrowed = step(held, idle, closingTick + 1, accepted);
  assert.equal(narrowed.safeArea.left, 1);
  assert.equal(narrowed.nextShrinkAt, SHRINK_INTERVAL * 2);
  assert.equal(narrowed.wallDelayed, false);
  assert.deepEqual(roundActionSnapshot(startRoundActions("round-2", mode), 0, []).a.map(slot => [slot.state, slot.charges]),
    [["ready", 1], ["ready", 1]]);
});
