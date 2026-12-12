// Model regressions: count the actual pickup events, even when one tick has several steps.
import assert from "node:assert/strict";
import { test } from "node:test";
import { countRoundApples, summarizeRound } from "../src/model/roundResults.js";
import { createRound, timeOutRound } from "../src/model/doubleSnakeRules.js";

test("the results count each apple while ignoring crates and crashes", () => {
  const start = { a: 0, b: 0 };
  const apples = countRoundApples(start, [
    { kind: "eat", team: "a" }, { kind: "luckyGain", team: "a" },
    { kind: "eat", team: "b" }, { kind: "eat", team: "a" }, { kind: "crash", team: "b" },
  ]);
  assert.deepEqual(apples, { a: 2, b: 1 });
  assert.deepEqual(start, { a: 0, b: 0 });
  assert.equal(summarizeRound({ outcome: null }, apples), null);
  const score = { a: 3, b: 1 };
  assert.deepEqual(summarizeRound({ outcome: "a", score }, apples), { winner: "a", score, apples, endCause: null });
  assert.deepEqual(summarizeRound({ outcome: "tie", score }, apples), { winner: null, score, apples, endCause: null });
});

test("the summary keeps why the round ended", () => {
  const score = { a: 1, b: 2 };
  const endCause = { kind: "crash", teams: { a: "wall", b: null } };
  const summary = summarizeRound({ outcome: "b", score, endCause }, { a: 3, b: 0 });

  assert.deepEqual(summary.endCause, endCause);
  assert.equal(summary.winner, "b");
});

test("a mode that records no end cause still gives a result", () => {
  const summary = summarizeRound({ outcome: "a", score: { a: 1, b: 0 } }, { a: 0, b: 0 });

  assert.equal(summary.winner, "a");
  assert.equal(summary.endCause, null);
});

test("a new round does not keep the previous round's end cause", () => {
  const first = timeOutRound(createRound(undefined, () => 0));
  assert.equal(summarizeRound(first, { a: 0, b: 0 }).endCause.kind, "timeout");

  const second = createRound(first.score, () => 0);
  assert.equal(second.endCause, null);
  assert.equal(summarizeRound(second, { a: 0, b: 0 }), null);
});
