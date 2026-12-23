// View text regression: the Hot Apple labels on the TV scoreboard.
import assert from "node:assert/strict";
import test from "node:test";
import { appleHoldLabel, appleTargetLabel, heldText } from "../src/views/roundCopy.js";

test("Hot Apple names the carrier and shows each total in tenths of a second", function () {
  assert.equal(appleHoldLabel(null), null);
  assert.equal(appleHoldLabel({ team: null }), "Apple is up for grabs");
  assert.equal(appleHoldLabel({ team: "b" }), "Team B holds the apple");
  assert.equal(heldText(0), "Held 0.0s");
  assert.equal(heldText(12.6), "Held 12.6s");
});

test("Hot Apple announces the target, the last move and the reason it was dropped", () => {
  const target = { area: { left: 8, right: 15, top: 4, bottom: 8 }, movesLeft: 1, reached: false };
  assert.equal(appleTargetLabel({ target }), "Marked zone · 1 move left");
  assert.equal(appleTargetLabel({ target: { ...target, reached: true } }), "Marked zone · Stay inside");
  assert.equal(appleTargetLabel({ lastDrop: { reason: "exit" } }), "Left the target · Apple dropped");
  assert.equal(appleTargetLabel({ waitingForApple: true }), "Waiting for a free cell");
});
