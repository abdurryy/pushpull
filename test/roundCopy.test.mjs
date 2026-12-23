// View text regression (#272): the lasting action states beside each team's score on the TV.
import assert from "node:assert/strict";
import test from "node:test";
import { appleHoldLabel, appleTargetLabel, heldText, teamActionStates } from "../src/views/roundCopy.js";

test("Pass the flip shows until the flip it moved lands", function () {
  const round = { passedFlipAt: { a: null, b: 48 } };
  const warning = { a: { switchAtTick: 48 }, b: { switchAtTick: 48 } };
  assert.deepEqual(teamActionStates(round, warning, "b"), [{ icon: "swap_horiz", text: "Flip passed" }]);
  assert.deepEqual(teamActionStates(round, warning, "a"), []);
  // After the flip there is no warning, so the label is gone.
  assert.deepEqual(teamActionStates(round, { b: { switchAtTick: null } }, "b"), []);
});

test("no round means no states", function () {
  assert.deepEqual(teamActionStates(null, null, "a"), []);
});

test("Hot Apple names the carrier and shows each total in tenths of a second", function () {
  assert.equal(appleHoldLabel(null), null);
  assert.equal(appleHoldLabel({ team: null }), "Apple is up for grabs");
  assert.equal(appleHoldLabel({ team: "b" }), "Team B holds the apple");
  assert.equal(heldText(0), "Held 0.0s");
  assert.equal(heldText(12.6), "Held 12.6s");
});

test("Hot Apple announces the target, the last move and the reason it was dropped", () => {
  const target = { quarter: "bottom-right", movesLeft: 1, reached: false };
  assert.equal(appleTargetLabel({ target }), "Bottom right · 1 move left");
  assert.equal(appleTargetLabel({ target: { ...target, reached: true } }), "Bottom right · Stay inside");
  assert.equal(appleTargetLabel({ lastDrop: { reason: "exit" } }), "Left the target · Apple dropped");
  assert.equal(appleTargetLabel({ waitingForApple: true }), "Waiting for a free cell");
});
