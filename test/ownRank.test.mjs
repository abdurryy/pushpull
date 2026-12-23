// Model test: the player's place on the leaderboard and the distance to the player above (#679, #680).
import assert from "node:assert/strict";
import test from "node:test";
import { makeAutoObservable } from "mobx";
import { model as appModel } from "../src/model/PushPullModel.js";

const COUNTS = {
  pulls: 0, fixes: 0, scored: 0, teamScores: 0, landed: 0, wasted: 0, crashes: 0, lateScores: 0, turns: 0, followed: 0,
};
// A won round where nothing else happened: 150 for reading, 250 for winning and 125 for scoring.
const ROUND = { team: "a", outcome: "a", finishedAt: 1, teamApples: 0, teamCancellations: 0, teammate: "max", counts: COUNTS };

function rankedModel(rows, roundCount, round = ROUND) {
  const copy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(appModel));
  const model = makeAutoObservable(copy, {}, { autoBind: true });
  model.setUser({ uid: "ada", name: "Ada" });
  model.setLeaderboard("loaded", rows.map(function rowCB([id, score]) { return { id, displayName: id.toUpperCase(), score }; }));
  if (roundCount === undefined) return model;
  const games = {};
  for (let game = 0; game < roundCount; game += 1) games["g" + game] = round;
  model.receiveMatchHistory(games);
  return model;
}

function placed(model) {
  const { place, score, rival } = model.ownRank;
  return { place, score, rival };
}

test("inside the top ten the rival is the player above", function () {
  assert.deepEqual(placed(rankedModel([["noor", 712], ["max", 655], ["ada", 641]])),
    { place: 3, score: 641, rival: { displayName: "MAX", place: 2, gap: 14 } });
});

test("number one sees how far behind number two is", function () {
  assert.deepEqual(placed(rankedModel([["ada", 712], ["max", 688]])),
    { place: 1, score: 712, rival: { displayName: "MAX", place: 2, gap: 24 } });
  assert.deepEqual(placed(rankedModel([["ada", 712]])), { place: 1, score: 712, rival: null });
});

test("outside the top ten the rival is the last player on the snake", function () {
  const topTen = ["noor", "max", "bo", "sam", "elias", "tove", "kim", "lova", "jonas", "maja"];
  const rows = topTen.map(function rowCB(id, index) { return [id, 700 - index * 10]; });
  assert.deepEqual(placed(rankedModel(rows, 10)),
    { place: null, score: 525, rival: { displayName: "MAJA", place: 10, gap: 85 } });
});

test("without enough rounds there is no score, only how many are played", function () {
  const { ownRank } = rankedModel([["noor", 712]], 9);
  assert.deepEqual(ownRank, { place: null, score: null, rival: null, roundsPlayed: 9, roundsNeeded: 10 });
  assert.equal(rankedModel([], 0).ownRank.roundsPlayed, 0);
});

test("old games without counts are kept, but don't give a score", function () {
  const { counts, teammate, ...oldRound } = ROUND;
  const model = rankedModel([["noor", 712]], 30, oldRound);
  assert.equal(model.matchStats.wins, 30);
  assert.equal(model.ownPoints, null);
  assert.equal(model.ownRank.roundsPlayed, 0);
});

test("without an answer from Firebase there is no rank", function () {
  const model = rankedModel([["noor", 712]]);
  assert.equal(model.ownRank, null);
  model.receiveMatchHistory({});
  assert.equal(model.ownRank.score, null);
  model.setLeaderboard("error");
  assert.equal(model.ownRank, null);
});

// Everyone is equal except in the one number where this player stands out.
const SAME = { fixed: 0, landed: 0, crashes: 0, scored: 0, followed: 0, late: 0, teammates: 1 };

function titleModel(rows, roundCount, round) {
  const model = rankedModel([], roundCount, round);
  model.setLeaderboard("loaded", rows.map(function rowCB([id, numbers], index) {
    return { id, displayName: id, score: 700 - index, titleNumbers: { ...SAME, ...numbers } };
  }));
  return model;
}

test("a player in the top three sees their own title", function () {
  const model = titleModel([["noor", { fixed: 1 }], ["ada", { late: 2 }]], 10);
  assert.deepEqual(model.ownTitle, { id: "late", held: true });
});

test("everyone else with a score sees the title they are closest to", function () {
  const captain = { ...ROUND, counts: { ...COUNTS, turns: 4, followed: 4 } };
  const rows = [["noor", { fixed: 1 }], ["max", { landed: 2 }], ["bo", { followed: 0.2 }], ["kim", { scored: 3 }]];
  assert.deepEqual(titleModel(rows, 10, captain).ownTitle, { id: "followed", held: false });
  assert.equal(titleModel(rows, 9, captain).ownTitle, null, "not before they have a score");
  assert.equal(titleModel([], 10, captain).ownTitle, null, "not with nobody to compare with");
});
