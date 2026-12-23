// Model regression: the match history keeps each round once, and the profile stats follow it.
import assert from "node:assert/strict";
import test from "node:test";
import { observable, runInAction } from "mobx";
import { connectMatchHistory, finishedRoundsFor } from "../src/model/matchHistory.js";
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
  assert.deepEqual(recent.slice(0, 3).map(game => game.modeLabel), ["Unavailable mode", "Hot Apple", "Double Snake"]);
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

const ROOM = {
  players: { ada: { side: "a" } },
  match: {
    rounds: {
      finished: {
        eligible: { s1: { uid: "max", team: "a" }, s3: { uid: "ada", team: "b" } },
        voteResult: { modeId: "hot-apple" },
      },
      interrupted: { eligible: { s3: { uid: "ada", team: "b" } }, voteResult: { modeId: "wraparound" } },
    },
  },
  roundResults: {
    finished: {
      outcome: "b", finishedAt: 5000,
      teams: { a: { apples: 1, cancellations: 0 }, b: { apples: 4, cancellations: 2 } },
    },
  },
};
const COUNTS = { pulls: 1, fixes: 2, scored: 3, teamScores: 4, landed: 2, wasted: 1, crashes: 0, lateScores: 1, turns: 5, followed: 4 };

test("a room gives each player a row for the team they played on, and none for an interrupted round", function () {
  // Ada has switched to Team A since, but played this round on Team B.
  assert.deepEqual(finishedRoundsFor(ROOM, "ada"), [{
    id: "finished", modeId: "hot-apple", team: "b", outcome: "b", finishedAt: 5000, teamApples: 4, teamCancellations: 2,
  }]);
  assert.deepEqual(finishedRoundsFor(ROOM, "someone-else"), []);
  assert.deepEqual(finishedRoundsFor(null, "ada"), []);
});

test("a player's row keeps their own counts and who they played with", function () {
  const round = ROOM.match.rounds.finished;
  const room = {
    ...ROOM,
    match: { rounds: { finished: { ...round, eligible: { ...round.eligible, s4: { uid: "kim", team: "b" } } } } },
    roundResults: { finished: { ...ROOM.roundResults.finished, players: { ada: COUNTS, kim: { ...COUNTS, pulls: 9 } } } },
  };
  const [row] = finishedRoundsFor(room, "ada");
  assert.deepEqual([row.counts, row.teammate], [COUNTS, "kim"]);
  assert.equal(finishedRoundsFor(room, "kim")[0].counts.pulls, 9);
});

test("a finished round reaches the phone's history but not the TV's", function () {
  const profileModel = makeProfileModel();
  const room = observable({ role: "host", room: null }, {}, { deep: false });
  const disconnect = connectMatchHistory(room, profileModel);
  runInAction(function hostReceivesACB() { room.room = ROOM; });
  assert.equal(profileModel.matchHistory.length, 0);
  runInAction(function phoneReceivesACB() { room.role = "player"; });
  runInAction(function stickMovesACB() { room.room = { ...ROOM }; });
  assert.deepEqual(profileModel.matchHistory.map(row => row.id), ["finished"]);
  disconnect();
});
