// Model regression (#136): the TV mode picker lists every approved mode once, and only modes with rules are playable.
import assert from "node:assert/strict";
import test from "node:test";
import { getRoundMode, modeCatalogue, ORCHARD_SPRINT_CRATES } from "../src/model/roundModes.js";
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

test("picking a mode in the picker remembers it", function () {
  const app = { ...model };
  app.pickMode("hot-apple");
  assert.equal(app.pickedModeId, "hot-apple");
});
