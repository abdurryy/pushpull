// Tests: Checkpoint Chase action confirmation, charges and movement through the shared action engine.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeDemoModel, roundActionKeyLabels } from "../src/model/DemoModel.js";
import { nextCheckpoint } from "../src/model/checkpointChaseRules.js";
import { advanceRoundActions, CALL_WINDOW_TICKS, keyboardTeamSeats, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";
import { CHECKPOINT_CHASE, getRoundMode } from "../src/model/roundModes.js";

const mode = getRoundMode(CHECKPOINT_CHASE);
const [tag, corner] = mode.actions.map(function actionIdCB(action) { return action.id; });
const seats = keyboardTeamSeats();

function snakeAt(x, y, heading = "right") {
  return { heading, body: [{ x, y }] };
}

function request(team, actionId, id = team + "-press") {
  return { id, roundId: "race", modeId: mode.id, team, seat: seats[team][0], actionId };
}

function tick(state, round, inputs, presses = [], tickNumber = 1) {
  const { state: nextState, accepted } = advanceRoundActions(state, { presses, seats, inputs, round, tick: tickNumber });
  return { state: nextState, accepted, round: mode.step(round, { inputs, actions: accepted }) };
}

test("Tag keeps the snake in place, advances only the current marker and spends the charge once", function () {
  const start = { ...mode.setup(), a: snakeAt(4, 4) };
  const state = startRoundActions("race", mode);
  const press = request("a", tag);
  const play = tick(state, start, ["right", "right", null, null], [press]);
  assert.equal(play.accepted.length, 1);
  assert.equal(play.accepted[0].actionId, tag);
  assert.deepEqual(play.round.a, start.a);
  assert.equal(play.round.progress.a, 1);
  assert.notDeepEqual(nextCheckpoint(play.round, "a"), nextCheckpoint(start, "a"));
  assert.equal(roundActionSnapshot(play.state, 1, []).a[0].state, "spent");
  const duplicate = tick(play.state, play.round, [null, null, null, null], [press], 2);
  assert.deepEqual(duplicate.accepted, []);
  assert.equal(duplicate.state.a[0].charges, 0);
  assert.equal(roundActionSnapshot(startRoundActions("replay", mode), 0, []).a[0].state, "ready");

  const future = { ...mode.setup(undefined, () => 0), a: snakeAt(5, 3, "up") };
  const early = tick(state, future, ["up", "up", null, null], [press]);
  assert.deepEqual(early.accepted, []);
  assert.equal(early.round.progress.a, 0);
  assert.equal(early.state.a[0].charges, 1);
});

test("a request can be confirmed on the second tick and a mistimed request expires with its charge", function () {
  const round = { ...mode.setup(), a: snakeAt(4, 4) };
  const press = request("a", tag);
  const idle = [null, null, null, null];
  const waiting = tick(startRoundActions("race", mode), round, idle, [press]);
  assert.equal(roundActionSnapshot(waiting.state, 1, []).a[0].state, "pending");
  const confirmed = tick(waiting.state, waiting.round, ["right", "right", null, null], [], 2);
  assert.equal(confirmed.round.progress.a, 1);
  assert.equal(confirmed.state.a[0].charges, 0);

  const stillWaiting = tick(waiting.state, waiting.round, idle, [press], 2);
  const expired = tick(stillWaiting.state, stillWaiting.round, idle, [], 1 + CALL_WINDOW_TICKS);
  assert.equal(expired.state.a[0].charges, 1);
  assert.equal(expired.state.denied.a1[0], press.id);
  assert.equal(roundActionSnapshot(expired.state, 1 + CALL_WINDOW_TICKS, []).a[0].state, "cooldown");
});

test("Corner cut waits for an agreed turn, collects on entry and then turns", function () {
  for (const [first, second] of [["up", "up"], ["up", "right"], ["up", null]]) {
    const round = { ...mode.setup(undefined, () => 0), a: snakeAt(4, 4) };
    const turned = tick(startRoundActions("race", mode), round, [first, second, null, null], [request("a", corner)]);
    if (first !== second) {
      assert.deepEqual(turned.accepted, []);
      assert.deepEqual(turned.round.a, round.a);
      continue;
    }
    assert.equal(turned.accepted.length, 1);
    assert.deepEqual(turned.round.a.body[0], { x: 5, y: 3 });
    assert.equal(turned.round.a.heading, "up");
    assert.equal(turned.round.progress.a, 1);
    assert.equal(turned.state.a[1].charges, 0);
  }
});

test("Corner cut checks entry and exit collisions, preserving only a checkpoint safely entered", function () {
  for (const [rivalRow, expectedProgress] of [[4, 0], [3, 1]]) {
    const round = { ...mode.setup(undefined, () => 0), a: snakeAt(4, 4), b: snakeAt(5, rivalRow) };
    const crashed = tick(startRoundActions("race", mode), round, ["up", "up", null, null], [request("a", corner)]);
    assert.equal(crashed.round.outcome, "b");
    assert.equal(crashed.round.endCause.teams.a, "rival");
    assert.equal(crashed.round.progress.a, expectedProgress);
    assert.equal(crashed.state.a[1].charges, 0);
  }
});

test("the keyboard guide lists each player's binding and 5 calls Team A's Corner cut", function () {
  assert.deepEqual(roundActionKeyLabels.slice(0, 2), [["1", "2", "3", "4"], ["5", "6", "7", "8"]]);
  const game = makeDemoModel();
  game.startRound(CHECKPOINT_CHASE, null);
  game.changeKey("KeyD", true);
  game.changeKey("KeyH", true);
  game.tick();
  game.changeKey("KeyH", false);
  game.changeKey("KeyD", false);
  game.changeKey("KeyW", true);
  game.changeKey("KeyT", true);
  game.changeKey("Digit5", true);
  game.tick();
  assert.equal(game.events.filter(function isCornerCB(event) { return event.actionId === corner; }).length, 1);
  assert.deepEqual(game.round.a.body[0], { x: 5, y: 3 });
  assert.equal(game.actionSnapshot.a[1].state, "spent");
});

test("both teams' actions can finish on the same tick without awarding either team the round", function () {
  const round = {
    ...mode.setup(undefined, () => 0), a: snakeAt(1, 6), b: snakeAt(14, 6, "left"), progress: { a: 4, b: 4 },
  };
  const result = tick(startRoundActions("race", mode), round, ["up", "up", "left", "left"], [
    request("a", corner), request("b", tag),
  ]);
  assert.equal(result.accepted.length, 2);
  assert.deepEqual(result.round.progress, { a: 5, b: 5 });
  assert.equal(result.round.outcome, "tie");
  assert.deepEqual(result.round.score, { a: 0, b: 0 });
  assert.deepEqual(result.round.a.body[0], { x: 2, y: 5 });
  assert.deepEqual(result.round.b.body[0], { x: 14, y: 6 });
});
