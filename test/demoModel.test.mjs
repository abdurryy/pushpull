// Model test: an interrupted hosted round preserves the score from completed rounds.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeAutoObservable, runInAction } from "mobx";
import { demoModel, makeDemoModel } from "../src/model/DemoModel.js";
import { DOUBLE_SNAKE, getRoundMode } from "../src/model/roundModes.js";
import { fixture } from "./fixtures/roundMode.js";

test("host loss discards the round and the lobby can start it again", function () {
  const room = makeAutoObservable({
    code: "K7M4",
    canStart: true,
    reconnectingHost: false,
    steering: ["left", null, null, null],
  });

  try {
    demoModel.startRound("double-snake", null, room);
    demoModel.tick();
    assert.equal(demoModel.round.outcome, "b");
    assert.deepEqual(demoModel.round.score, { a: 0, b: 1 });

    runInAction(function releaseSteeringACB() {
      room.steering = [null, null, null, null];
    });
    demoModel.startRound("double-snake", null, room);
    assert.equal(demoModel.roundNumber, 2);

    runInAction(function disconnectHostACB() {
      room.reconnectingHost = true;
      room.canStart = false;
      demoModel.deadline = performance.now() - 1;
    });
    demoModel.tick();
    assert.equal(demoModel.playing, false);
    assert.equal(demoModel.round, null);
    assert.deepEqual(demoModel.events, []);
    assert.deepEqual(demoModel.interruptedRoomRound.score, { a: 0, b: 1 });

    // The view unmounts when the host returns to the lobby.
    demoModel.leaveDemo();
    runInAction(function reconnectHostACB() {
      room.reconnectingHost = false;
      room.canStart = true;
    });
    demoModel.startRound("double-snake", null, room);
    assert.equal(demoModel.roundNumber, 2);
    assert.deepEqual(demoModel.round.score, { a: 0, b: 1 });
    assert.equal(demoModel.interruptedRoomRound, null);
  } finally {
    demoModel.leaveDemo();
  }
});

test("the keyboard starts an explicitly selected mode and sends both teammates' presses to it", function () {
  const model = makeDemoModel(function selectMode(id) { return id === fixture.id ? fixture : getRoundMode(id); });
  model.startRound(null);
  model.startRound("removed");
  assert.equal(model.round, null);

  model.startRound(fixture.id);
  model.changeKey("Digit1", true);
  model.changeKey("Digit1", true);
  model.tick();
  assert.equal(model.actionSnapshot.a[0].state, "pending");
  model.changeKey("Digit2", true);
  model.tick();

  assert.equal(model.actionSnapshot.a[0].state, "spent");
  assert.equal(model.actionSnapshot.a[1].state, "ready");
  const event = model.events.find(function actionCB(event) { return event.actionId === "fixture-duo"; });
  assert.equal(event.team, "a");
  assert.deepEqual(model.actionSnapshot.events[event.id], event);
  assert.equal(model.round.fixtureActions, 1);

  runInAction(function expireACB() { model.deadline = 0; });
  model.tick();
  assert.equal(model.round.outcome, "tie");
  assert.equal(model.actionSnapshot.active, false);
  assert.deepEqual(model.actionSnapshot.events[event.id], event);

  const firstRound = model.actionSnapshot.id;
  model.startRound(DOUBLE_SNAKE);
  assert.notEqual(model.actionSnapshot.id, firstRound);
  assert.equal(model.mode.id, DOUBLE_SNAKE);
  assert.deepEqual(model.actionSnapshot.a.map(function idCB(slot) { return slot.id; }), ["dash", "ping", "shed", "hold"]);
  assert.deepEqual(model.actionSnapshot.events, {});
  model.leaveDemo();
});

test("replaying the same board, input and random values produces the same result", function () {
  const mode = getRoundMode(DOUBLE_SNAKE);
  function run() {
    const random = () => 0.1;
    const round = mode.setup(undefined, random);
    return mode.step(round, { inputs: ["right", null, "left", null], weather: { wet: true }, tick: 1, random });
  }
  assert.deepEqual(run(), run());
});
