// Model tests: match setup, round results and the win target.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createMatchSeries } from "../src/model/matchRules.js";

test("best-of 1, 3, 5 and 7 need 1, 2, 3 and 4 wins", () => {
  for (const [bestOf, winsNeeded] of [[1, 1], [3, 2], [5, 3], [7, 4]]) {
    assert.deepEqual(createMatchSeries(bestOf), {
      bestOf, winsNeeded, score: { a: 0, b: 0 }, results: [], nextRoundIndex: 1, winner: null,
    });
  }
  assert.equal(createMatchSeries(2), null);
  assert.equal(createMatchSeries("3"), null);
  assert.equal(createMatchSeries().bestOf, 3);
});
