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

test("Reel apple pulls a sample apple from three cells ahead to the cell in front of the head", function () {
  const body = [{ x: 9, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 5 }];
  assert.deepEqual(actionEvent("orchard-reel", "a", body), {
    kind: "orchard-reel", team: "a", x: 9, y: 5, direction: "right", apple: { x: 12, y: 5 }, to: { x: 10, y: 5 },
  });
});

test("the checkpoint actions happen at the cell ahead, and Corner cut turns clockwise", function () {
  const body = [{ x: 9, y: 5 }, { x: 10, y: 5 }];
  assert.deepEqual(actionEvent("checkpoint-tag", "b", body), { kind: "checkpoint-tag", team: "b", x: 8, y: 5 });
  assert.deepEqual(actionEvent("checkpoint-corner-cut", "b", body),
    { kind: "checkpoint-corner-cut", team: "b", x: 8, y: 5, entry: "left", exit: "up" });
});

test("the Wraparound actions sit on the edge the snake is heading for", function () {
  const body = [{ x: 9, y: 5 }, { x: 8, y: 5 }];
  assert.deepEqual(actionEvent("wrap-edge-hook", "a", body),
    { kind: "wrap-edge-hook", team: "a", x: EDGE, y: 5, direction: "right", turn: "down" });
  assert.deepEqual(actionEvent("wrap-slipstream", "a", body), { kind: "wrap-slipstream", team: "a", x: EDGE, y: 5, direction: "right" });
});

test("Tuck tail happens on the tail cell and points back into the body", function () {
  const body = [{ x: 9, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 5 }];
  assert.deepEqual(actionEvent("walls-tuck-tail", "a", body), { kind: "walls-tuck-tail", team: "a", x: 7, y: 5, direction: "right" });
});
