// Model tests: Hot Apple uses all four quarters and the actual paths around both snakes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, ROWS } from "../src/model/boardGrid.js";
import { chooseHotAppleTarget, farthestAppleCell, hotAppleQuarter, hotAppleQuarterArea } from "../src/model/hotAppleTargets.js";

const middleColumn = Math.floor(COLUMNS / 2);
const middleRow = Math.floor(ROWS / 2);
const lowest = () => 0;

test("the centre seams split the board into four distinct quarters", () => {
  assert.equal(hotAppleQuarter({ x: middleColumn - 1, y: middleRow - 1 }), "top-left");
  assert.equal(hotAppleQuarter({ x: middleColumn, y: middleRow - 1 }), "top-right");
  assert.equal(hotAppleQuarter({ x: middleColumn - 1, y: middleRow }), "bottom-left");
  assert.equal(hotAppleQuarter({ x: middleColumn, y: middleRow }), "bottom-right");
});

test("the painted bounds contain exactly the model cells in each quarter", () => {
  const quarters = ["top-left", "top-right", "bottom-left", "bottom-right"];
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLUMNS; x += 1) {
      const covered = quarters.filter(quarter => {
        const { left, right, top, bottom } = hotAppleQuarterArea(quarter);
        return x >= left && x <= right && y >= top && y <= bottom;
      });
      assert.deepEqual(covered, [hotAppleQuarter({ x, y })]);
    }
  }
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

test("seeded drops vary only across the farthest quarter of a board", () => {
  const origin = { x: 0, y: 0 };
  const round = { a: { body: [origin] }, b: { body: [] } };
  const outcomes = new Set();
  for (let seed = 1; seed <= 30; seed += 1) {
    const draw = ((Math.imul(seed, 2654435761) >>> 0) / 2 ** 32);
    const cell = farthestAppleCell(round, origin, () => draw);
    assert.ok(cell.x >= 0 && cell.x < COLUMNS && cell.y >= 0 && cell.y < ROWS);
    assert.ok(cell.x + cell.y >= 16, "Only the farthest quarter can be picked on an open board");
    outcomes.add(JSON.stringify(cell));
  }
  assert.ok(outcomes.size > 1, "The same drop origin does not always produce the same apple");
});

test("drop distance follows corridors around the bodies", () => {
  const origin = { x: 0, y: 0 };
  // The head is two cells below the origin geometrically, but at the far end of this corridor.
  const exit = { x: 0, y: 2 };
  const corridor = [...[0, 1, 2, 3].map(x => ({ x, y: 0 })), { x: 3, y: 1 },
    ...[0, 1, 2, 3].map(x => ({ x, y: 2 }))];
  const occupied = Array.from({ length: COLUMNS * ROWS }, (_, index) => ({ x: index % COLUMNS, y: Math.floor(index / COLUMNS) }))
    .filter(cell => !corridor.some(open => cell.x === open.x && cell.y === open.y));
  const round = { a: { body: [origin] }, b: { body: occupied } };
  assert.deepEqual(farthestAppleCell(round, origin, lowest), exit);
});
