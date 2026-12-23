// Rules regressions (#656): Dash and Reach in Checkpoint Chase, through the shared action engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeDemoModel } from "../src/model/DemoModel.js";
import { advanceRoundActions, CALL_WINDOW_TICKS, keyboardTeamSeats, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";
import { CHECKPOINT_CHASE, getRoundMode } from "../src/model/roundModes.js";

const mode = getRoundMode(CHECKPOINT_CHASE);
const seats = keyboardTeamSeats();
const right = ["right", "right", null, null];
const DASH = 0;
const REACH = 1;

function snakeAt(x, y, heading = "right") {
  const back = heading === "right" ? -1 : 1;
  return { heading, body: [0, 1, 2].map(index => ({ x: x + back * index, y })) };
}

// Team A's course starts with the given flags. The rest is far away in the top-left corner.
function race(flags, changes = {}) {
  const round = mode.setup(undefined, () => 0);
  const rest = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }];
  const a = [...flags, ...rest].slice(0, 5);
  return { ...round, a: snakeAt(3, 4), course: { ...round.course, a }, ...changes };
}

function request(team, actionId, id = team + actionId) {
  return { id, roundId: "race", modeId: mode.id, team, seat: seats[team][0], actionId };
}

function tick(state, round, inputs, presses = [], tickNumber = 1) {
  const { state: nextState, accepted, missed } = advanceRoundActions(state, { presses, seats, inputs, round, tick: tickNumber });
  return { state: nextState, accepted, missed, round: mode.step(round, { inputs, actions: accepted }), slots: roundActionSnapshot(nextState, tickNumber, []).a };
}

test("Reach collects the next flag on the left or the right of the head without moving it", () => {
  for (const flag of [{ x: 4, y: 3 }, { x: 4, y: 5 }]) {
    const round = race([flag]);
    const result = tick(startRoundActions("race", mode), round, right, [request("a", "reach")]);
    assert.deepEqual(result.accepted.map(({ kind, side, target }) => [kind, side, target]), [["reach", flag.y < 4 ? "up" : "down", flag]]);
    assert.deepEqual(result.round.a.body[0], { x: 4, y: 4 });
    assert.equal(result.round.progress.a, 1);
    assert.deepEqual(result.round.course.a[0], flag, "the checkpoint stays on the course");
    assert.equal(result.slots[REACH].state, "spent");
  }
});

test("Reach works for Team B too, relative to its own way of travel", () => {
  const round = race([{ x: 0, y: 0 }]);
  round.b = snakeAt(12, 4, "left");
  round.course = { ...round.course, b: [{ x: 11, y: 5 }, ...round.course.b.slice(1)] };
  const result = tick(startRoundActions("race", mode), round, [null, null, "left", "left"], [request("b", "reach")]);
  assert.deepEqual(result.accepted.map(({ team, side }) => [team, side]), [["b", "down"]]);
  assert.equal(result.round.progress.b, 1);
});

test("Reach ignores a diagonal flag and a later flag, then misses with its charge and a reason", () => {
  for (const flags of [[{ x: 5, y: 3 }], [{ x: 0, y: 0 }, { x: 4, y: 3 }]]) {
    const round = race(flags);
    const press = request("a", "reach");
    const waiting = tick(startRoundActions("race", mode), round, right, [press]);
    assert.deepEqual(waiting.accepted, []);
    assert.equal(waiting.round.progress.a, 0);
    const expired = tick(waiting.state, round, right, [press], 1 + CALL_WINDOW_TICKS);
    assert.deepEqual(expired.missed.map(event => [event.actionId, event.reason]), [["reach", "no-flag"]]);
    assert.equal(expired.slots[REACH].charges, 1);
    assert.equal(expired.slots[REACH].state, "cooldown");
    assert.equal(expired.slots[DASH].state, "ready");
  }
});

test("Reach with the flag two tiles away misses, and the glove grabs on the flag's side", () => {
  const round = race([{ x: 4, y: 2 }]);
  const press = request("a", "reach");
  const waiting = tick(startRoundActions("race", mode), round, right, [press]);
  const expired = tick(waiting.state, round, right, [press], 1 + CALL_WINDOW_TICKS);
  assert.deepEqual(expired.missed.map(({ reason, side, target }) => [reason, side, target]), [["no-flag", "up", { x: 4, y: 3 }]]);
});

test("Reach needs both players steering together", () => {
  const round = race([{ x: 4, y: 3 }]);
  const press = request("a", "reach");
  const apart = ["right", "up", null, null];
  const waiting = tick(startRoundActions("race", mode), round, apart, [press]);
  assert.deepEqual(waiting.accepted, []);
  const expired = tick(waiting.state, round, apart, [press], 1 + CALL_WINDOW_TICKS);
  assert.deepEqual(expired.missed.map(event => event.reason), ["aim-together"]);
});

test("a normal pickup comes first, so one move never clears two flags", () => {
  // The next flag is straight ahead and the one after it would be beside the head.
  const round = race([{ x: 4, y: 4 }, { x: 4, y: 3 }]);
  const result = tick(startRoundActions("race", mode), round, right, [request("a", "reach")]);
  assert.deepEqual(result.accepted, []);
  assert.equal(result.round.progress.a, 1);
  assert.equal(result.slots[REACH].state, "pending");
});

test("Dash drives through two checkpoints in one tick, collecting both in order", () => {
  const round = race([{ x: 4, y: 4 }, { x: 5, y: 4 }]);
  const result = tick(startRoundActions("race", mode), round, right, [request("a", "dash")]);
  assert.deepEqual(result.round.a.body[0], { x: 5, y: 4 });
  assert.equal(result.round.progress.a, 2);
  assert.equal(result.slots[DASH].state, "spent");
});

test("Dash toward a wall crashes on its extra step, which sends the snake back and clears its flags", () => {
  const round = race([{ x: 0, y: 0 }], { a: snakeAt(14, 2), progress: { a: 2, b: 0 } });
  const result = tick(startRoundActions("race", mode), round, right, [request("a", "dash")]);
  assert.equal(result.round.outcome, null);
  assert.deepEqual(result.round.stepEvents.map(({ kind, team, x, cause }) => [kind, team, x, cause]), [["crash", "a", 15, "wall"]]);
  assert.equal(result.round.progress.a, 0);
});

test("a Reach and a normal pickup finishing on the same tick tie through the normal rules", () => {
  const round = race([{ x: 0, y: 0 }], { progress: { a: 4, b: 4 } });
  round.course = {
    a: [...round.course.a.slice(0, 4), { x: 4, y: 3 }],
    b: [...round.course.b.slice(0, 4), { x: 11, y: 4 }],
  };
  round.b = snakeAt(12, 4, "left");
  const result = tick(startRoundActions("race", mode), round, ["right", "right", "left", "left"], [request("a", "reach")]);
  assert.deepEqual(result.round.progress, { a: 5, b: 5 });
  assert.equal(result.round.outcome, "tie");
  assert.deepEqual(result.round.score, { a: 0, b: 0 });
});

test("on the keyboard A1's second key calls Reach", function () {
  const game = makeDemoModel();
  game.startRound(CHECKPOINT_CHASE, null);
  game.changeKey("Digit5", true);
  game.tick();
  assert.equal(game.actionSnapshot.a[REACH].id, "reach");
  assert.equal(game.actionSnapshot.a[REACH].state, "pending");
  game.leaveDemo();
});
