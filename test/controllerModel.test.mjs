// Model regression: direction buttons share the stick path and leave action holds independent.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeControllerModel } from "../src/model/ControllerModel.js";

test("the most recent direction stays active until its source releases", function () {
  const sticks = [];
  const input = makeControllerModel({ setStick(direction) { sticks.push(direction); } });
  assert.equal(input.holdDirection("up", "pointer:1"), true);
  assert.equal(input.holdDirection("up", "pointer:1"), false);
  assert.equal(input.holdDirection("left", "key:left"), true);
  input.releaseDirection("key:left");
  assert.equal(input.stick, "up");
  input.releaseDirection("pointer:1");
  assert.deepEqual(sticks, ["up", "left", "up", "idle"]);
});

test("clearing input forgets old direction sources and action holds", function () {
  const input = makeControllerModel();
  input.holdDirection("up", "key:up");
  input.setActionHeld("dash", true);
  input.releaseDirection("key:up");
  assert.equal(input.heldActions.dash, true);
  input.holdDirection("left", "pointer:7");
  input.clearInput();
  input.holdDirection("down", "key:down");
  input.releaseDirection("pointer:7");
  assert.equal(input.stick, "down");
  assert.deepEqual(input.heldActions, {});
  input.releaseDirection("key:down");
  assert.equal(input.stick, "idle");
});
