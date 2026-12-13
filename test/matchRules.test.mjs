// Model tests: match setup, round results and the win target.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createMatchSeries, recordMatchRound } from "../src/model/matchRules.js";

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

test("every length ends as soon as either team reaches its target", () => {
  for (const bestOf of [1, 3, 5, 7]) {
    const start = createMatchSeries(bestOf);
    let series = start;
    for (let i = 0; i < start.winsNeeded; i += 1) {
      assert.equal(series.winner, null);
      series = recordMatchRound(series, "round-" + i, "b");
    }
    assert.equal(series.winner, "b");
    assert.equal(series.nextRoundIndex, start.winsNeeded + 1);
    assert.deepEqual(series.score, { a: 0, b: start.winsNeeded });
    assert.equal(recordMatchRound(series, "after-win", "a"), series);
    assert.deepEqual(start.score, { a: 0, b: 0 });
  }
});

test("duplicate or conflicting delivery of a round ID cannot score twice", () => {
  const once = recordMatchRound(createMatchSeries(5), "same-id", "a");
  assert.equal(recordMatchRound(once, "same-id", "a"), once);
  assert.equal(recordMatchRound(once, "same-id", "b"), once);
  assert.equal(recordMatchRound(once, "", "a"), once);
  assert.deepEqual(once.score, { a: 1, b: 0 });
});

test("a draw earns no point and an interrupted attempt reuses its round number", () => {
  const tied = recordMatchRound(createMatchSeries(3), "draw", "tie");
  const interrupted = recordMatchRound(tied, "lost-host", "interrupted");
  assert.deepEqual(interrupted.score, { a: 0, b: 0 });
  assert.equal(interrupted.nextRoundIndex, 2);
  assert.equal(interrupted.winner, null);
  assert.equal(recordMatchRound(interrupted, "lost-host", "a"), interrupted);

  const replay = recordMatchRound(interrupted, "replay", "a");
  assert.deepEqual(replay.results.map(result => [result.index, result.outcome]), [[1, "tie"], [2, "interrupted"], [2, "a"]]);
  assert.equal(replay.nextRoundIndex, 3);
  assert.deepEqual(replay.score, { a: 1, b: 0 });
});
