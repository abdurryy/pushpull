// Model regression: the profile name limit keeps Unicode code points intact.
import assert from "node:assert/strict";
import test from "node:test";
import { model } from "../src/model/PushPullModel.js";

test("shortening a name drops an emoji that crosses the limit", function () {
  const profileModel = { ...model };
  const prefix = "a".repeat(79);
  const longName = prefix + "🍎b";

  profileModel.setUser({ uid: "player", name: longName });
  profileModel.receiveProfile(null);
  assert.equal(profileModel.profile.displayName, prefix);

  profileModel.setDisplayName(longName.replace(/^a/, "A"));
  assert.equal(profileModel.profile.displayName, "A" + prefix.slice(1));
});

test("a full emoji that fits at the limit is kept", function () {
  const profileModel = { ...model };
  const name = "a".repeat(78) + "🍎";

  profileModel.setUser({ uid: "player", name: "Player" });
  profileModel.receiveProfile(null);
  profileModel.setDisplayName(" " + name + "b ");
  assert.equal(profileModel.profile.displayName, name);
});
