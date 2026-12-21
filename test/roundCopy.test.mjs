// View text regression (#272): the lasting action states beside each team's score on the TV.
import assert from "node:assert/strict";
import test from "node:test";
import { appleHoldLabel, heldText, teamActionStates } from "../src/views/roundCopy.js";

test("a Ping route still on the board shows for its team only", function () {
  const round = { pings: [{ team: "a", direction: "up", cells: [], untilTick: 12 }] };
  assert.deepEqual(teamActionStates(round, null, "a"), [{ icon: "radar", text: "Ping up" }]);
  assert.deepEqual(teamActionStates(round, null, "b"), []);
});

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
