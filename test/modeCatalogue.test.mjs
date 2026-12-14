// Model regression (#136): the TV mode picker lists every approved mode once, and only modes with rules are playable.
import assert from "node:assert/strict";
import test from "node:test";
import { CHECKPOINT_CHASE, getRoundMode, modeCatalogue, ORCHARD_SPRINT_CRATES, roundVoteChoices } from "../src/model/roundModes.js";
import { model } from "../src/model/PushPullModel.js";

test("the catalogue has the eight approved modes, each with a name and a one-line rule", function () {
  const catalogue = modeCatalogue();
  const ids = catalogue.map(function modeIdCB(mode) { return mode.id; });
  assert.deepEqual(ids.slice().sort(), [
    "checkpoint-chase", "closing-walls", "double-snake", "hot-apple", "in-sync", "orchard-sprint", "switcheroo", "wraparound",
  ]);
  assert.equal(new Set(ids).size, 8, "no mode is listed twice");
  assert.ok(!ids.includes(ORCHARD_SPRINT_CRATES), "the Lucky Box pilot stays out");
  for (const mode of catalogue) {
    assert.ok(mode.label.trim(), mode.id + " has a name");
    assert.ok(mode.rule.trim(), mode.id + " has a rule");
  }
});

test("a mode is playable only when the model has rules for it", function () {
  for (const mode of modeCatalogue()) {
    assert.equal(mode.playable, Boolean(getRoundMode(mode.id)), mode.id);
  }
});

test("a host can put Checkpoint Chase on a two-mode ballot without enabling the crate pilot", function () {
  const choices = roundVoteChoices(CHECKPOINT_CHASE);
  assert.equal(choices.length, 2);
  assert.equal(choices[0], CHECKPOINT_CHASE);
  assert.notEqual(choices[1], CHECKPOINT_CHASE);
  assert.notEqual(choices[1], ORCHARD_SPRINT_CRATES);
  assert.ok(getRoundMode(choices[1]));
  assert.equal(roundVoteChoices(ORCHARD_SPRINT_CRATES)[0], ORCHARD_SPRINT_CRATES);
});

test("picking a mode in the picker remembers it", function () {
  const app = { ...model };
  app.pickMode("hot-apple");
  assert.equal(app.pickedModeId, "hot-apple");
});
