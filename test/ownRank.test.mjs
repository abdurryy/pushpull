// Model test: the player's place on the leaderboard and the distance to the player above (#679).
import assert from "node:assert/strict";
import test from "node:test";
import { makeAutoObservable } from "mobx";
import { model as appModel } from "../src/model/PushPullModel.js";

function rankedModel(rows, wins) {
  const copy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(appModel));
  const model = makeAutoObservable(copy, {}, { autoBind: true });
  model.setUser({ uid: "ada", name: "Ada" });
  model.setLeaderboard("loaded", rows.map(function rowCB([id, count]) { return { id, displayName: id.toUpperCase(), wins: count }; }));
  if (wins === undefined) return model;
  const games = {};
  for (let game = 0; game < wins + 1; game += 1) {
    games["g" + game] = { team: "a", outcome: game < wins ? "a" : "b", teamApples: 0, teamCancellations: 0 };
  }
  model.receiveMatchHistory(games);
  return model;
}

test("inside the top ten the rival is the player above", function () {
  const { ownRank } = rankedModel([["noor", 31], ["max", 27], ["ada", 22]]);
  assert.deepEqual(ownRank, { place: 3, score: 22, rival: { displayName: "MAX", place: 2, gap: 5 } });
});

test("number one sees how far behind number two is", function () {
  assert.deepEqual(rankedModel([["ada", 31], ["max", 27]]).ownRank,
    { place: 1, score: 31, rival: { displayName: "MAX", place: 2, gap: 4 } });
  assert.deepEqual(rankedModel([["ada", 1]]).ownRank, { place: 1, score: 1, rival: null });
});

test("outside the top ten the rival is the last player on the snake", function () {
  const { ownRank } = rankedModel([["noor", 31], ["max", 27]], 3);
  assert.deepEqual(ownRank, { place: null, score: 3, rival: { displayName: "MAX", place: 2, gap: 24 } });
});

test("without games there is no score, and without an answer from Firebase there is no rank", function () {
  const model = rankedModel([["noor", 31]]);
  assert.equal(model.ownRank, null);
  model.receiveMatchHistory({});
  assert.deepEqual(model.ownRank, { place: null, score: null, rival: null });
  model.setLeaderboard("error");
  assert.equal(model.ownRank, null);
});
