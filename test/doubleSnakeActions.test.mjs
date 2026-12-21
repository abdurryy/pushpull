// Rules regressions: run Double Snake's confirmations and effects through the shared mode interface.
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceRoundActions, CALL_WINDOW_TICKS, keyboardTeamSeats, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";
import { COLUMNS, TEAM_B_START_X } from "../src/model/doubleSnakeRules.js";
import { DOUBLE_SNAKE, getRoundMode } from "../src/model/roundModes.js";

const mode = getRoundMode(DOUBLE_SNAKE);
const seats = keyboardTeamSeats();
const random = () => 0;
const right = ["right", "right", null, null];
const up = ["up", "up", null, null];
const idle = [null, null, null, null];
// The rightmost column: Ping marks nothing past it.
const EDGE = COLUMNS - 1;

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
  assert.equal(dashed.round.a.body[0].x, 6);
  assert.equal(dashed.round.b.body[0].x, TEAM_B_START_X - 1);
  assert.equal(dashed.slots[0].charges, 0);
  assert.deepEqual(tick(dashed, 3, right, [press]).accepted, []);
});

test("an expired request and a repeated press preserve the charge", () => {
  const press = tap("dash");
  const waiting = tick(setup(), 1, idle, [press]);
  const stillWaiting = tick(waiting, 2, idle, [press]);
  const expired = tick(stillWaiting, 1 + CALL_WINDOW_TICKS, right, [press]);
  assert.equal(expired.round.a.body[0].x, 5);
  assert.equal(expired.slots[0].state, "ready");
  assert.equal(expired.slots[0].charges, 1);
  assert.deepEqual(expired.accepted, []);
});

test("a rainy Dash checks its normal move, slide and extra step for pickups", () => {
  const game = setup();
  game.round.box = { x: 6, y: 6 };
  game.round.apple = { x: 7, y: 6 };
  const { round } = tick(game, 1, ["right", "right", "left", "left"], [tap("dash")], { wet: true });
  assert.equal(round.a.body[0].x, 7);
  assert.equal(round.b.body[0].x, TEAM_B_START_X - 2);
  assert.deepEqual(round.stepEvents.map(({ kind, x }) => [kind, x]), [["luckyGain", 6], ["eat", 7]]);
  assert.equal(round.stepEvents[0].outcome, "growth");
});

test("both teams can Dash together and tie on the third rainy cell", () => {
  const game = setup();
  game.round.b.body = [{ x: 10, y: 6 }, { x: 11, y: 6 }, { x: 12, y: 6 }];
  const { round, accepted } = tick(game, 1, ["right", "right", "left", "left"],
    [tap("dash"), tap("dash", "b2")], { wet: true });
  assert.deepEqual(accepted.map(({ team }) => team), ["a", "b"]);
  assert.equal(round.outcome, "tie");
  assert.deepEqual(round.score, { a: 0, b: 0 });
  assert.deepEqual(round.stepEvents.map(({ kind, team }) => [kind, team]), [["crash", "a"], ["crash", "b"]]);
});

test("an agreed Dash still crashes into a rival who has finished moving", () => {
  const game = setup();
  game.round.b.body = [{ x: 6, y: 5 }, { x: 7, y: 5 }, { x: 8, y: 5 }];
  const { round, slots } = tick(game, 1, ["right", "right", "down", "down"], [tap("dash")]);
  assert.equal(round.outcome, "b");
  assert.equal(round.score.b, 1);
  assert.equal(slots[0].charges, 0);
});

test("Ping uses the starting head, clips at the edge, expires after two ticks and refires after four", () => {
  const game = setup();
  game.round.a.body = [{ x: EDGE - 2, y: 6 }, { x: EDGE - 3, y: 6 }, { x: EDGE - 4, y: 6 }];
  game.round.b.body = [{ x: 12, y: 6 }, { x: 13, y: 6 }, { x: 14, y: 6 }];
  const ping = tick(game, 1, right, [tap("ping")]);
  assert.deepEqual(ping.round.pings, [{
    team: "a", direction: "right", cells: [{ x: EDGE - 1, y: 6 }, { x: EDGE, y: 6 }], untilTick: 3,
  }]);
  assert.equal(ping.slots[1].state, "cooldown");
  assert.equal(ping.slots[1].charges, 1);
  const early = tap("ping", "a2");
  const next = tick(ping, 2, up, [early]);
  assert.deepEqual(next.round.pings, ping.round.pings);
  assert.deepEqual(next.accepted, []);
  const expired = tick(next, 3, up);
  assert.deepEqual(expired.round.pings, []);
  const cooling = tick(expired, 4, up, [tap("ping", "a1", "another-early-tap")]);
  assert.equal(cooling.slots[1].state, "cooldown");
  const ready = tick(cooling, 5, up, [early]);
  assert.equal(ready.slots[1].state, "ready");
  const secondPing = tick(cooling, 5, up, [tap("ping", "a2", "fresh-ping")]);
  assert.equal(secondPing.round.pings[0].cells.length, 3);
  assert.equal(secondPing.slots[1].state, "spent");
});

test("Ping cannot spend a charge when there are no cells to mark", () => {
  const game = setup();
  game.round.a.body = [{ x: EDGE, y: 6 }, { x: EDGE - 1, y: 6 }, { x: EDGE - 2, y: 6 }];
  const { accepted, slots } = tick(game, 1, right, [tap("ping")]);
  assert.deepEqual(accepted, []);
  assert.equal(slots[1].charges, 2);
});

test("Shed needs a tight turn and leaves the two-cell minimum intact", () => {
  const short = setup();
  short.round.a.body = short.round.a.body.slice(0, 2);
  assert.equal(tick(short, 1, up, [tap("shed")]).slots[2].charges, 1);
  const straight = tick(setup(), 1, right, [tap("shed")]);
  assert.equal(straight.slots[2].charges, 1);
  const turn = tick(straight, 2, up);
  assert.deepEqual(turn.accepted[0], { kind: "shed", actionId: "shed", team: "a", x: 3, y: 6, direction: "right" });
  assert.equal(turn.round.a.body.length, 2);
  assert.equal(turn.slots[2].charges, 0);
  assert.equal(mode.timeout(turn.round).outcome, "b");
});

test("Shed clears a cell before checking the other team's movement", () => {
  const game = setup();
  game.round.a.body = [{ x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 }, { x: 1, y: 6 }];
  game.round.a.growth = 1;
  game.round.b.body = [{ x: 1, y: 5 }, { x: 1, y: 4 }, { x: 1, y: 3 }];
  const inputs = ["up", "up", "down", "down"];
  assert.equal(tick(game, 1, inputs).round.outcome, "a");
  const shed = tick(game, 1, inputs, [tap("shed")]);
  assert.equal(shed.round.outcome, null);
  assert.deepEqual(shed.round.b.body[0], { x: 1, y: 6 });
});

test("Hold up brakes for one whole wet tick, while the other snake and wind keep going", () => {
  const game = setup();
  const press = tap("hold", "a2");
  const waiting = tick(game, 4, idle, [press]);
  assert.equal(waiting.slots[3].charges, 1);
  assert.deepEqual(tick(game, 4, ["right", null, null, null], [press]).accepted, []);
  assert.deepEqual(tick(game, 4, right, [press]).accepted, []);
  const inputs = [null, "right", "left", "left"];
  const weather = { wet: true, wind: "right" };
  const stopped = tick(waiting, 5, inputs, [], weather);
  assert.deepEqual(stopped.round.a.body, waiting.round.a.body);
  assert.equal(stopped.round.b.body[0].x, TEAM_B_START_X - 2);
  assert.deepEqual(stopped.round.apple, { x: 2, y: 1 });
  assert.equal(stopped.slots[3].charges, 0);
  const resumed = tick(stopped, 6, ["right", "right", "left", "left"], [press], weather);
  assert.equal(resumed.round.a.body[0].x, 6);
  assert.deepEqual(resumed.accepted, []);
});

test("a frozen snake preserves its Dash, Shed and Hold up charges", () => {
  const game = setup();
  game.round.a.frozenTicks = 2;
  const frozen = tick(game, 1, up, [tap("dash"), tap("shed")]);
  assert.deepEqual(frozen.accepted, []);
  assert.equal(frozen.slots[0].charges, 1);
  assert.equal(frozen.slots[2].charges, 1);
  const hold = tick(game, 1, ["right", null, null, null], [tap("hold")]);
  assert.deepEqual(hold.accepted, []);
  assert.equal(hold.slots[3].charges, 1);
});
