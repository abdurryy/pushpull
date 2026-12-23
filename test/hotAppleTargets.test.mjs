// Model tests: Hot Apple uses all four quarters and the actual paths around both snakes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, ROWS } from "../src/model/boardGrid.js";
import { chooseHotAppleTarget, hotAppleQuarter } from "../src/model/hotAppleTargets.js";

const middleColumn = Math.floor(COLUMNS / 2);
const middleRow = Math.floor(ROWS / 2);
const lowest = () => 0;

test("the centre seams split the board into four distinct quarters", () => {
  assert.equal(hotAppleQuarter({ x: middleColumn - 1, y: middleRow - 1 }), "top-left");
  assert.equal(hotAppleQuarter({ x: middleColumn, y: middleRow - 1 }), "top-right");
  assert.equal(hotAppleQuarter({ x: middleColumn - 1, y: middleRow }), "bottom-left");
  assert.equal(hotAppleQuarter({ x: middleColumn, y: middleRow }), "bottom-right");
});

test("every other quarter can be selected for either team", () => {
  for (const [head, other] of [[{ x: 7, y: 4 }, { x: 15, y: 8 }], [{ x: 8, y: 3 }, { x: 0, y: 0 }]]) {
    for (const team of ["a", "b"]) {
      const round = { a: { body: [other] }, b: { body: [other] }, [team]: { body: [head] } };
      const quarters = [0, 0.4, 0.9].map(draw => chooseHotAppleTarget(round, head, () => draw).quarter);
      assert.equal(new Set(quarters).size, 3);
      assert.ok(!quarters.includes(hotAppleQuarter(head)));
    }
  }
});

test("the travel allowance uses the shortest open route plus four moves", () => {
  const head = { x: 7, y: 3 };
  const round = { a: { body: [head] }, b: { body: [{ x: 8, y: 3 }, { x: 8, y: 2 }] } };
  assert.deepEqual(chooseHotAppleTarget(round, head, lowest),
    { quarter: "top-right", movesLeft: 7, reached: false });
});

test("a sealed quarter is excluded and a surrounded carrier has no target", () => {
  const head = { x: 7, y: 3 };
  const wall = Array.from({ length: ROWS }, (_, y) => ({ x: 8, y }));
  const round = { a: { body: [head] }, b: { body: wall } };
  assert.equal(chooseHotAppleTarget(round, head, lowest).quarter, "bottom-left");
  const surrounded = { ...round, b: { body: [{ x: 7, y: 2 }, { x: 7, y: 4 }, { x: 6, y: 3 }, { x: 8, y: 3 }] } };
  assert.equal(chooseHotAppleTarget(surrounded, head, lowest), null);
});
