// Model regression (#272): where a team action happens on the board, including Shed on the wrapping board.
import assert from "node:assert/strict";
import test from "node:test";
import { actionEvent } from "../src/model/actionEvents.js";
import { COLUMNS } from "../src/model/doubleSnakeRules.js";

// The rightmost column, where the board wraps round to x 0.
const EDGE = COLUMNS - 1;

test("most actions happen at the snake's head", function () {
  const body = [{ x: 9, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 5 }];
  assert.deepEqual(actionEvent("dash", "a", body), { kind: "dash", team: "a", x: 9, y: 5 });
});

test("Shed releases the cell behind the tail and points back to the tail", function () {
  const body = [{ x: 9, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 5 }];
  assert.deepEqual(actionEvent("shed", "a", body), { kind: "shed", team: "a", x: 6, y: 5, direction: "right" });
});

test("Shed stays on the board when the tail wraps round the edge", function () {
  // Heading right across the edge: the head is at x 1, the tail still on the right edge.
  const crossing = [{ x: 1, y: 5 }, { x: 0, y: 5 }, { x: EDGE, y: 5 }];
  assert.deepEqual(actionEvent("shed", "b", crossing), { kind: "shed", team: "b", x: EDGE - 1, y: 5, direction: "right" });
  // Heading left with the tail on the right edge: the released cell wraps to x 0.
  const wrapsOff = [{ x: EDGE - 1, y: 5 }, { x: EDGE, y: 5 }];
  assert.deepEqual(actionEvent("shed", "a", wrapsOff), { kind: "shed", team: "a", x: 0, y: 5, direction: "left" });
});
