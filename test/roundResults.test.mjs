// Model regressions: count the actual pickup events, even when one tick has several steps.
import assert from "node:assert/strict";
import { test } from "node:test";
import { countRoundApples, summarizeRound } from "../src/model/roundResults.js";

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
