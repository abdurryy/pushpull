// Model tests: match setup, round results and the win target.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeDemoModel } from "../src/model/DemoModel.js";
import { openVote } from "../src/model/roomVoting.js";
import { DOUBLE_SNAKE, ORCHARD_SPRINT } from "../src/model/roundModes.js";
import { createMatchSeries, recordMatchRound, summarizeMatch } from "../src/model/matchRules.js";

test("each preset sets the match length, featured mode and forecast", function () {
  const forecast = { weather: { precipitation: 1 } };
  for (const [id, length, mode, weather] of [
    ["quick", 1, DOUBLE_SNAKE, null],
    ["standard", 3, null, forecast],
    ["extended", 5, ORCHARD_SPRINT, forecast],
  ]) {
    const game = makeDemoModel();
    const room = {
      code: "PLAY",
      openRoundVote(voteForecast, featuredModeId, rematchOf, notice, bestOf) {
        return { voteForecast, featuredModeId, bestOf };
      },
    };
    game.applyPreset(id, room.code);
    assert.deepEqual(game.openMatchVote(room, forecast),
      { voteForecast: weather, featuredModeId: mode, bestOf: length });
    assert.equal(game.matchSettingsFor(room.code).bestOf, length);

    game.setMatchLength(7, room.code);
    assert.equal(game.matchSettingsFor("NEXT").bestOf, 3);
    assert.deepEqual(game.openMatchVote(room, forecast),
      { voteForecast: weather, featuredModeId: mode, bestOf: 7 });
  }
});

test("series use the format announced to phones and keep the preset after a host reload", function () {
  const game = makeDemoModel();
  const match = openVote(null, {
    epoch: "host", id: "round", eligible: {}, modeIds: [DOUBLE_SNAKE, ORCHARD_SPRINT],
    now: 1_000, expiresAt: 60_000, tieBreakChoice: "first", bestOf: 5,
  });
  const room = { code: "PLAY", canStart: true, votedRound: match.rounds.round };
  game.applyPreset("quick", room.code);
  game.startRound(DOUBLE_SNAKE, null, room);
  assert.equal(game.matchSeries.bestOf, 5);
  game.applyPreset("standard", room.code);
  assert.equal(game.presetFor(room.code).id, "quick");

  const restored = makeDemoModel();
  restored.restoreRoomProgress({ code: room.code, roundNumber: 1, score: { a: 0, b: 0 }, series: game.matchSeries });
  assert.equal(restored.presetFor(room.code).id, "quick");
  assert.equal(restored.matchSettingsFor(room.code).bestOf, 5);
  assert.equal(restored.presetFor("NEXT"), undefined);
});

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

test("the match summary lists each played round with its mode, a draw included, and skips interrupted rounds", () => {
  let series = createMatchSeries(3);
  series = recordMatchRound(series, "r1", "tie", "double-snake");
  assert.equal(summarizeMatch(series), null);
  series = recordMatchRound(series, "r2", "interrupted", "orchard-sprint");
  series = recordMatchRound(series, "r3", "b", "orchard-sprint");
  series = recordMatchRound(series, "r4", "b", "double-snake");
  assert.deepEqual(summarizeMatch(series), {
    winner: "b",
    score: { a: 0, b: 2 },
    bestOf: 3,
    rounds: [
      { index: 1, winner: null, modeId: "double-snake" },
      { index: 2, winner: "b", modeId: "orchard-sprint" },
      { index: 3, winner: "b", modeId: "double-snake" },
    ],
  });
});
