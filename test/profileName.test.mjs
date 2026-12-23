// Model regression: a name is short enough for every screen, and never cut inside a character or a last name.
import assert from "node:assert/strict";
import test from "node:test";
import { NAME_LENGTH, playerName } from "../src/model/playerName.js";
import { model } from "../src/model/PushPullModel.js";

test("shortening a name drops an emoji that crosses the limit", function () {
  const profileModel = { ...model };
  const prefix = "a".repeat(NAME_LENGTH - 1);
  const longName = prefix + "🍎b";

  profileModel.setUser({ uid: "player", name: longName });
  profileModel.receiveProfile(null);
  assert.equal(profileModel.profile.displayName, prefix);

  profileModel.setDisplayName(longName.replace(/^a/, "A"));
  assert.equal(profileModel.profile.displayName, "A" + prefix.slice(1));
});

test("a full emoji that fits at the limit is kept", function () {
  const profileModel = { ...model };
  const name = "a".repeat(NAME_LENGTH - 2) + "🍎";

  profileModel.setUser({ uid: "player", name: "Player" });
  profileModel.receiveProfile(null);
  profileModel.setDisplayName(" " + name + "b ");
  assert.equal(profileModel.profile.displayName, name);
});

test("a full name stops after the last whole word that fits", function () {
  assert.equal(playerName("Casper Waller"), "Casper");
  assert.equal(playerName("Abdurrahman Giumale"), "Abdurrahman");
  assert.equal(playerName("Wolfeschlegelstein"), "Wolfeschlege");
  assert.equal(playerName("Mohammad Wim"), "Mohammad Wim");
});

test("a long name that is already on the leaderboard is shown short", function () {
  const boardModel = { ...model };
  boardModel.setLeaderboard("loaded", [{ id: "casper", displayName: "Casper Waller", score: 600 }]);
  assert.deepEqual(boardModel.leaderboard, [{ id: "casper", displayName: "Casper", score: 600 }]);
});
