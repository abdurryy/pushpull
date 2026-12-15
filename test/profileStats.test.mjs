// Model regression: the match history keeps each round once, and the profile stats follow it.
import assert from "node:assert/strict";
import test from "node:test";
import { model } from "../src/model/PushPullModel.js";

// Copies the getters too. A plain { ...model } would freeze them at their first value.
function makeProfileModel() {
  const profileModel = Object.defineProperties({}, Object.getOwnPropertyDescriptors(model));
  profileModel.setUser({ uid: "ada", name: "Ada" });
  return profileModel;
}

function match(id, fields) {
  return { id, modeId: "double-snake", team: "a", outcome: "a", finishedAt: 1000, teamApples: 2, teamCancellations: 1, ...fields };
}

test("a round that is delivered twice counts once", function () {
  const profileModel = makeProfileModel();
  profileModel.addMatch(match("one"));
  profileModel.addMatch(match("one"));
  assert.equal(profileModel.matchHistory.length, 1);
  assert.deepEqual(profileModel.matchStats, { wins: 1, apples: 2, cancels: 1 });
});

test("the stats add up wins, losses and ties for either team", function () {
  const profileModel = makeProfileModel();
  assert.deepEqual(profileModel.matchStats, { wins: 0, apples: 0, cancels: 0 });
  profileModel.addMatch(match("win", { team: "b", outcome: "b", teamApples: 3, teamCancellations: 0 }));
  profileModel.addMatch(match("loss", { team: "b", outcome: "a", teamApples: 1, teamCancellations: 4 }));
  profileModel.addMatch(match("tie", { outcome: "tie" }));
  assert.deepEqual(profileModel.matchStats, { wins: 1, apples: 6, cancels: 5 });
});

test("recent games come newest first, with the mode's name and the player's own result", function () {
  const profileModel = makeProfileModel();
  for (let round = 1; round <= 6; round += 1) profileModel.addMatch(match("round-" + round, { finishedAt: round }));
  profileModel.addMatch(match("lost", { modeId: "hot-apple", outcome: "b", finishedAt: 7 }));
  profileModel.addMatch(match("drawn", { modeId: "retired-mode", outcome: "tie", finishedAt: 8 }));

  const recent = profileModel.recentMatches;
  assert.deepEqual(recent.map(game => game.id), ["drawn", "lost", "round-6", "round-5", "round-4"]);
  assert.deepEqual(recent.map(game => game.result), ["tie", "loss", "win", "win", "win"]);
  assert.deepEqual(recent.slice(0, 3).map(game => game.modeLabel), ["retired-mode", "Hot Apple", "Double Snake"]);
  assert.equal(profileModel.matchStats.wins, 6);
});

test("saved rounds merge with one that ended while they were loading", function () {
  const profileModel = makeProfileModel();
  assert.equal(profileModel.matchHistoryStatus, "loading");
  profileModel.addMatch(match("new", { finishedAt: 2000 }));
  const { id, ...savedRow } = match("old");
  profileModel.receiveMatchHistory({ [id]: savedRow });
  assert.deepEqual(profileModel.recentMatches.map(game => game.id), ["new", "old"]);
  assert.equal(profileModel.matchHistoryStatus, "loaded");
});

test("another account never sees the previous player's games", function () {
  const profileModel = makeProfileModel();
  profileModel.addMatch(match("one"));
  profileModel.setUser({ uid: "bo", name: "Bo" });
  assert.deepEqual(profileModel.matchHistory, []);
  profileModel.setUser(null);
  profileModel.addMatch(match("two"));
  assert.deepEqual(profileModel.matchHistory, []);
  assert.equal(profileModel.matchHistoryStatus, "idle");
});
