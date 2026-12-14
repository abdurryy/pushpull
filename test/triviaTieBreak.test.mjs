// Integration tests: the host resolves shared answers and starts the next eligible round.
import assert from "node:assert/strict";
import { test } from "node:test";
import { runInAction } from "mobx";
import { makeDemoModel } from "../src/model/DemoModel.js";
import { DOUBLE_SNAKE } from "../src/model/roundModes.js";

const question = { question: "Who said “Hello”?", answers: ["A", "B", "C", "D"], correctAnswer: "A" };

function tie(game, room) {
  game.startRound(DOUBLE_SNAKE, null, room);
  runInAction(() => { game.deadline = 0; });
  game.tick(1000);
}

async function settleQuestion(game) {
  await game.triviaPromiseState.promise.catch(() => {});
  await Promise.resolve();
}

test("a tie blocks replay, requires both sticks and awards a single point before the countdown", async () => {
  const game = makeDemoModel(undefined, async () => question);
  tie(game);
  assert.deepEqual(game.round.score, { a: 0, b: 0 });
  game.playNextRound();
  game.startRound(DOUBLE_SNAKE, null);
  assert.equal(game.roundNumber, 1);
  await settleQuestion(game);
  game.tick(1240);
  game.changeKey("KeyW", true);
  game.tick(1480);
  assert.equal(game.triviaCursors.a.index, 0);
  assert.equal(game.triviaCursors.a.ticks, 0);
  game.changeKey("KeyT", true);
  game.tick(1720);
  game.tick(1960);
  assert.equal(game.pendingTie, true);
  game.tick(2200);
  assert.equal(game.roundResult.winner, "a");
  assert.deepEqual(game.round.score, { a: 1, b: 0 });
  assert.equal(game.resultSeconds, 10);
  game.tick(12199);
  assert.equal(game.roundNumber, 1);
  game.tick(12200);
  assert.equal(game.roundNumber, 2);
  assert.deepEqual(game.round.score, { a: 1, b: 0 });
});

test("a wrong answer requires a neutral reset and the other team can still win", async () => {
  const game = makeDemoModel(undefined, async () => question);
  tie(game);
  await settleQuestion(game);
  game.tick(1240);
  game.changeKey("KeyA", true);
  game.changeKey("KeyF", true);
  game.tick(1480);
  game.tick(1720);
  game.tick(1960);
  assert.equal(game.triviaCursors.a.wrong, 1);
  game.changeKey("KeyW", true);
  game.changeKey("KeyT", true);
  game.tick(2200);
  assert.equal(game.triviaCursors.a.needsRelease, true);
  game.changeKey("KeyI", true);
  game.changeKey("ArrowUp", true);
  game.tick(2440);
  game.tick(2680);
  game.tick(2920);
  assert.equal(game.roundResult.winner, "b");
});

test("simultaneously correct teams get a fresh question without a point or another early request", async () => {
  let requests = 0;
  const game = makeDemoModel(undefined, async () => { requests += 1; return question; });
  tie(game);
  await settleQuestion(game);
  game.tick(1240);
  for (const key of ["KeyW", "KeyT", "KeyI", "ArrowUp"]) game.changeKey(key, true);
  game.tick(1480);
  game.tick(1720);
  game.tick(1960);
  assert.equal(game.pendingTie, true);
  assert.equal(game.triviaRematch, true);
  assert.deepEqual(game.round.score, { a: 0, b: 0 });
  game.tick(5999);
  assert.equal(requests, 1);
  game.tick(6000);
  await settleQuestion(game);
  assert.equal(requests, 2);
});

test("failure keeps the score tied, disables early retry and ignores a response after exit", async () => {
  let requests = 0;
  let finishRequest;
  const game = makeDemoModel(undefined, () => {
    requests += 1;
    if (requests === 1) return Promise.reject(new Error("network"));
    return new Promise(resolve => { finishRequest = resolve; });
  });
  tie(game);
  await settleQuestion(game);
  assert.equal(game.triviaPromiseState.error.message, "network");
  game.retryTieBreak(5999);
  assert.equal(requests, 1);
  game.retryTieBreak(6000);
  const pending = game.triviaPromiseState.promise;
  game.retryTieBreak(11000);
  await Promise.resolve();
  assert.equal(requests, 2);
  game.leaveDemo();
  finishRequest(question);
  await pending;
  assert.equal(game.roundResult, null);
  assert.equal(game.triviaPromiseState.data, null);
});

test("the host can accept a failed tie-break once and replay without changing the existing score", async () => {
  const game = makeDemoModel(undefined, async () => { throw new Error("offline"); });
  const room = { code: "T1ES", canStart: true, steering: ["left", "left", null, null] };
  game.startRound(DOUBLE_SNAKE, null, room);
  runInAction(() => { game.round = { ...game.round, b: { ...game.round.b, growth: 1 } }; });
  game.tick(game.deadline);
  game.playNextRound();
  runInAction(() => { game.deadline = 0; });
  game.tick(1000);
  game.acceptTie(1100);
  assert.equal(game.pendingTie, true);
  await settleQuestion(game);

  assert.equal(game.canAcceptTie, true);
  game.acceptTie(1200);
  game.acceptTie(1300);
  game.retryTieBreak(7000);
  assert.equal(game.pendingTie, false);
  assert.equal(game.resultsUntil, 11200);
  assert.equal(game.roomProgress.interrupted, false);
  assert.deepEqual(game.matchSeries.results.map(({ outcome }) => outcome), ["b", "tie"]);
  assert.deepEqual(game.round.score, { a: 0, b: 1 });
  game.playNextRound();
  assert.equal(game.roundNumber, 3);
  assert.deepEqual(game.round.score, { a: 0, b: 1 });
});

test("a rate-limited request can be retried after its cooldown and a loaded question stays playable", async () => {
  let requests = 0;
  const game = makeDemoModel(undefined, async () => {
    if (++requests === 1) throw Object.assign(new Error("busy"), { code: "rate-limit" });
    return question;
  });
  tie(game);
  await settleQuestion(game);
  const deadline = game.triviaRetryAt;
  game.retryTieBreak(deadline - 1);
  assert.equal(requests, 1);
  game.retryTieBreak(deadline);
  game.acceptTie(deadline);
  assert.equal(game.pendingTie, true);
  await settleQuestion(game);
  game.acceptTie(deadline + 1);
  assert.equal(game.pendingTie, true);
  assert.equal(game.canAcceptTie, false);
  assert.deepEqual(game.triviaPromiseState.data, question);
});
