// Model tests: the points for one round, and the score as an average of the last rounds (#680).
import assert from "node:assert/strict";
import { test } from "node:test";
import { SCORE_PARTS, averagePoints, roundPoints } from "../src/model/playerScore.js";

const QUIET = {
  pulls: 0, fixes: 0, scored: 0, teamScores: 0, landed: 0, wasted: 0, crashes: 0, lateScores: 0, turns: 0, followed: 0,
};

function round(counts = {}, fields = {}) {
  return { team: "a", outcome: "b", finishedAt: 1000, counts: { ...QUIET, ...counts }, ...fields };
}

function rounds(count, makeRound) {
  return Array.from({ length: count }, (_empty, index) => makeRound(index));
}

test("the mockup's round gives 778 points", function () {
  const played = round({ fixes: 4, pulls: 1, scored: 3, teamScores: 4, landed: 2, wasted: 1 }, { outcome: "a" });
  assert.deepEqual(roundPoints(played), { total: 778, reading: 240, winning: 250, scoring: 188, abilities: 100 });
});

test("reading your teammate starts at 150 and stays between 0 and 300", function () {
  const reading = counts => roundPoints(round(counts)).reading;
  assert.equal(reading({}), 150);
  assert.equal(reading({ pulls: 5 }), 0);
  assert.equal(reading({ pulls: 6 }), 0);
  assert.equal(reading({ fixes: 5 }), 300);
  assert.equal(reading({ fixes: 9 }), 300);
  assert.equal(reading({ fixes: 9, pulls: 4 }), 300);
});

test("winning gives 250, a tie 125 and a loss nothing", function () {
  assert.equal(roundPoints(round({}, { outcome: "a" })).winning, 250);
  assert.equal(roundPoints(round({}, { outcome: "tie" })).winning, 125);
  assert.equal(roundPoints(round({}, { outcome: "b" })).winning, 0);
  assert.equal(roundPoints(round({}, { team: "b", outcome: "b" })).winning, 250);
});

test("scoring is the share of the team's scores, and half if the team never scored", function () {
  const scoring = counts => roundPoints(round(counts)).scoring;
  assert.equal(scoring({}), 125);
  assert.equal(scoring({ teamScores: 3 }), 0);
  assert.equal(scoring({ teamScores: 3, scored: 1 }), 83);
  assert.equal(scoring({ teamScores: 3, scored: 3 }), 250);
});

test("abilities give 60 each, a wasted tap costs 20, and the part stays between 0 and 200", function () {
  const abilities = counts => roundPoints(round(counts)).abilities;
  assert.equal(abilities({}), 0);
  assert.equal(abilities({ wasted: 3 }), 0);
  assert.equal(abilities({ landed: 3, wasted: 1 }), 160);
  assert.equal(abilities({ landed: 4 }), 200);
});

test("a round is worth at least 0 and at most 1000, and the parts are its limits", function () {
  assert.equal(roundPoints(round({ pulls: 9, teamScores: 2, wasted: 4 })).total, 0);
  assert.equal(roundPoints(round({ fixes: 9, scored: 2, teamScores: 2, landed: 9 }, { outcome: "a" })).total, 1000);
  assert.equal(SCORE_PARTS.reduce((sum, part) => sum + part.most, 0), 1000);
});

test("teammates can get different points for the same round", function () {
  const shared = { teamScores: 2, scored: 2 };
  const puller = roundPoints(round({ ...shared, pulls: 2 })).total;
  const fixer = roundPoints(round({ ...shared, fixes: 2 })).total;
  assert.equal(fixer - puller, 120);
});

test("a round from before the counts has no points", function () {
  const { counts, ...old } = round();
  assert.equal(roundPoints(old), null);
  assert.equal(averagePoints(rounds(20, () => old)), null);
});

test("the score needs 10 rounds, and playing more at the same level doesn't change it", function () {
  const steady = () => round({ fixes: 1, scored: 1, teamScores: 2 }, { outcome: "a" });
  assert.equal(averagePoints(rounds(9, steady)), null);
  assert.equal(averagePoints(rounds(10, steady)).total, 555);
  assert.equal(averagePoints(rounds(200, steady)).total, 555);
});

test("only the last 50 rounds count, in whatever order they arrive", function () {
  const early = rounds(30, index => round({ pulls: 9, teamScores: 1 }, { finishedAt: index }));
  const late = rounds(50, index => round({}, { finishedAt: 100 + index }));
  assert.equal(averagePoints([...late, ...early]).total, 275);
  assert.deepEqual(averagePoints([...early, ...late]), averagePoints([...late, ...early]));
});

test("the four parts of the average always add up to the score", function () {
  // Every part ends on a fraction here: thirds, and a sum that rounds up.
  for (let seed = 1; seed <= 40; seed += 1) {
    const played = rounds(10 + seed % 7, index => round(
      { fixes: (index * seed) % 4, pulls: (index + seed) % 3, scored: index % 3, teamScores: 3, landed: (index * 3) % 4, wasted: seed % 2 },
      { outcome: ["a", "b", "tie"][(index + seed) % 3] },
    ));
    const { total, ...parts } = averagePoints(played);
    assert.equal(Object.values(parts).reduce((sum, points) => sum + points, 0), total);
    for (const { id, most } of SCORE_PARTS) assert.ok(parts[id] >= 0 && parts[id] <= most);
  }
});
