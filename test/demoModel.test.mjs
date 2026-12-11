// Model test: an interrupted hosted round preserves the score from completed rounds.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeAutoObservable, runInAction } from "mobx";
import { demoModel } from "../src/model/DemoModel.js";

test("host loss discards the round and the lobby can start it again", function () {
  const room = makeAutoObservable({
    code: "K7M4",
    canStart: true,
    reconnectingHost: false,
    steering: ["left", null, null, null],
  });

  try {
    demoModel.startRound(null, room);
    demoModel.tick();
    assert.equal(demoModel.round.outcome, "b");
    assert.deepEqual(demoModel.round.score, { a: 0, b: 1 });

    runInAction(function releaseSteeringACB() {
      room.steering = [null, null, null, null];
    });
    demoModel.startRound(null, room);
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
    demoModel.startRound(null, room);
    assert.equal(demoModel.roundNumber, 2);
    assert.deepEqual(demoModel.round.score, { a: 0, b: 1 });
    assert.equal(demoModel.interruptedRoomRound, null);
  } finally {
    demoModel.leaveDemo();
  }
});

test("a reload in the middle of a round continues from the completed score without a point", function () {
  const room = makeAutoObservable({ code: "Q7RT", canStart: true, reconnectingHost: false, steering: [null, null, null, null] });
  try {
    demoModel.restoreRoomProgress({ code: "Q7RT", score: { a: 2, b: 1 }, roundNumber: 3, interrupted: true });
    assert.deepEqual(demoModel.interruptedRoomRound, { code: "Q7RT", score: { a: 2, b: 1 }, roundNumber: 3 });

    demoModel.startRound(null, room);
    assert.equal(demoModel.roundNumber, 4);
    assert.deepEqual(demoModel.round.score, { a: 2, b: 1 });
    // While the replayed round runs, a second reload would replay it again from the same score.
    assert.deepEqual(demoModel.roomProgress, { code: "Q7RT", score: { a: 2, b: 1 }, roundNumber: 3, interrupted: true });
  } finally {
    demoModel.leaveDemo();
    demoModel.interruptedRoomRound = null;
  }
});

test("a reload between rounds keeps the score and the next round number, even after leaving the board", function () {
  const room = makeAutoObservable({ code: "Q7RT", canStart: true, reconnectingHost: false, steering: [null, null, null, null] });
  try {
    demoModel.restoreRoomProgress({ code: "Q7RT", score: { a: 0, b: 2 }, roundNumber: 2, interrupted: false });
    assert.equal(demoModel.interruptedRoomRound, null);
    // "Back to room" before the next round must not lose the restored score.
    demoModel.leaveDemo();
    demoModel.startRound(null, room);
    assert.equal(demoModel.roundNumber, 3);
    assert.deepEqual(demoModel.round.score, { a: 0, b: 2 });
    assert.equal(demoModel.restoredRoomRound, null);
  } finally {
    demoModel.leaveDemo();
  }
});

test("a keyboard round running during the reload check does not lose the restored score", function () {
  const room = makeAutoObservable({ code: "Q7RT", canStart: true, reconnectingHost: false, steering: [null, null, null, null] });
  try {
    demoModel.startRound(null);
    demoModel.restoreRoomProgress({ code: "Q7RT", score: { a: 1, b: 2 }, roundNumber: 3, interrupted: false });
    demoModel.leaveDemo();
    demoModel.startRound(null, room);
    assert.equal(demoModel.roundNumber, 4);
    assert.deepEqual(demoModel.round.score, { a: 1, b: 2 });
  } finally {
    demoModel.leaveDemo();
    demoModel.restoredRoomRound = null;
  }
});

test("a restored score stays with its own room, so a new room starts at 0-0", function () {
  const newRoom = makeAutoObservable({ code: "N3WR", canStart: true, reconnectingHost: false, steering: [null, null, null, null] });
  try {
    demoModel.restoreRoomProgress({ code: "Q7RT", score: { a: 2, b: 1 }, roundNumber: 3, interrupted: false });
    demoModel.startRound(null, newRoom);
    assert.equal(demoModel.roundNumber, 1);
    assert.deepEqual(demoModel.round.score, { a: 0, b: 0 });
  } finally {
    demoModel.leaveDemo();
    demoModel.restoredRoomRound = null;
  }
});
