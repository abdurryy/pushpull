// Model regression (#272, #656): the sample hits and misses the component preview draws, including across an edge.
import assert from "node:assert/strict";
import test from "node:test";
import { actionEvent, missEvent } from "../src/model/actionEvents.js";
import { COLUMNS } from "../src/model/doubleSnakeRules.js";

const body = [{ x: 9, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 5 }];

test("Dash happens at the head, in the snake's direction", function () {
  assert.deepEqual(actionEvent("dash", "a", body), { kind: "dash", team: "a", x: 9, y: 5, direction: "right" });
});

test("Hook carries the apple three cells ahead and where it lands", function () {
  assert.deepEqual(actionEvent("hook", "a", body), {
    kind: "hook", team: "a", x: 9, y: 5, direction: "right", apple: { x: 12, y: 5 }, to: { x: 10, y: 5 },
  });
});

test("Reach grabs the flag beside the next cell, wrapping round the edge", function () {
  assert.deepEqual(actionEvent("reach", "b", body), {
    kind: "reach", team: "b", x: 10, y: 5, direction: "right", side: "down", target: { x: 10, y: 6 }, label: "B1",
  });
  const crossing = [{ x: 0, y: 5 }, { x: COLUMNS - 1, y: 5 }];
  assert.deepEqual(actionEvent("hook", "a", crossing).apple, { x: 3, y: 5 });
});

test("each miss carries its reason", function () {
  assert.deepEqual([missEvent("dash", "a", body), missEvent("hook", "a", body), missEvent("reach", "a", body)].map(event => event.reason),
    ["aim-together", "out-of-reach", "no-flag"]);
  assert.equal(missEvent("hook", "a", body).reach, 5);
});
