// Model regression (#136): the TV mode picker lists every approved mode once, and only modes with rules are playable.
import assert from "node:assert/strict";
import test from "node:test";
import { allRoundModes, CHECKPOINT_CHASE, getRoundMode, listRoundModes, modeCatalogue, ORCHARD_SPRINT_CRATES, roundVoteChoices } from "../src/model/roundModes.js";
import { model } from "../src/model/PushPullModel.js";
import { modeCopy, modeName } from "../src/views/modeCopy.js";
import { modeArt } from "../src/views/modeArt.js";
import { previews } from "../src/views/homeScenes.js";

test("the catalogue has the seven approved modes, each with a name and a one-line rule", function () {
  const catalogue = modeCatalogue();
  const ids = catalogue.map(function modeIdCB(mode) { return mode.id; });
  assert.deepEqual(ids.slice().sort(), [
    "checkpoint-chase", "closing-walls", "double-snake", "hot-apple", "orchard-sprint", "switcheroo", "wraparound",
  ]);
  assert.equal(new Set(ids).size, 7, "no mode is listed twice");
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

test("the first vote includes the host's mode in a shuffled three-mode ballot", function () {
  const choices = roundVoteChoices(CHECKPOINT_CHASE);
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices).size, 3);
  assert.ok(choices.includes(CHECKPOINT_CHASE));
  assert.ok(!choices.includes(ORCHARD_SPRINT_CRATES));
  assert.ok(roundVoteChoices(ORCHARD_SPRINT_CRATES).includes(ORCHARD_SPRINT_CRATES));
});

test("the home guide, the names and the pictures cover exactly the released modes", function () {
  const released = listRoundModes().map(function modeIdCB(mode) { return mode.id; }).sort();
  assert.deepEqual(previews.map(function previewIdCB(preview) { return preview.id; }).sort(), released);
  assert.deepEqual(Object.keys(modeArt).sort(), released);
  assert.deepEqual(Object.keys(modeCopy).sort(), [...released, ORCHARD_SPRINT_CRATES].sort());
});

test("a saved round from a removed mode is never named after another mode", function () {
  assert.equal(modeName("removed-mode"), "Unavailable mode");
  assert.equal(modeName("constructor"), "Unavailable mode");
  assert.equal(modeName(CHECKPOINT_CHASE), "Checkpoint Chase");
});

test("picking a mode in the picker remembers it", function () {
  const app = { ...model };
  app.pickMode("hot-apple");
  assert.equal(app.pickedModeId, "hot-apple");
});


test("all released modes and the crate pilot use a 400 ms tick", function () {
  for (const mode of allRoundModes()) {
    assert.equal(mode.tickMs, 400, mode.id);
  }
});

test("both teammates must agree in every mode, and either team can stop independently", function () {
  const random = () => 0;
  for (const mode of allRoundModes()) {
    const round = mode.setup({ a: 0, b: 0 }, random);
    function step(board, inputs) {
      return mode.step(board, { inputs, tick: 1, random, actions: [] });
    }
    for (const pair of [[null, null], ["up", null], [null, "up"], ["up", "down"], ["up", "left"]]) {
      const stopped = step(round, [...pair, ...pair]);
      assert.deepEqual(stopped.a.body, round.a.body, mode.id + " Team A");
      assert.deepEqual(stopped.b.body, round.b.body, mode.id + " Team B");
    }
    const moved = step(round, ["up", "up", "down", "down"]);
    assert.equal(moved.a.body[0].y, round.a.body[0].y - 1, mode.id);
    assert.equal(moved.b.body[0].y, round.b.body[0].y + 1, mode.id);
    const released = step(moved, ["up", null, "down", "down"]);
    assert.deepEqual(released.a.body, moved.a.body, mode.id);
    assert.equal(released.b.body[0].y, moved.b.body[0].y + 1, mode.id);
  }
});
