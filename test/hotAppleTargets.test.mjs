// Model tests: Hot Apple zones vary in size and place and use the actual paths around both snakes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, ROWS } from "../src/model/boardGrid.js";
import { advanceHotAppleTarget, chooseHotAppleTarget, farthestAppleCell } from "../src/model/hotAppleTargets.js";

const lowest = () => 0;

test("a thousand random zones fit the board, vary in size and place and never start under the head", () => {
  const head = { x: 7, y: 4 };
  const round = { a: { body: [head] }, b: { body: [{ x: 15, y: 8 }] } };
  const sizes = new Set();
  const places = new Set();
  for (let count = 0; count < 1000; count += 1) {
    const { area, movesLeft, reached } = chooseHotAppleTarget(round, head, Math.random);
    const { left, right, top, bottom } = area;
    const width = right - left + 1;
    const height = bottom - top + 1;
    assert.ok(left >= 0 && right < COLUMNS && top >= 0 && bottom < ROWS);
    assert.ok(width >= 3 && width <= 7 && height >= 3 && height <= 5);
    assert.ok(head.x < left || head.x > right || head.y < top || head.y > bottom);
    assert.ok(movesLeft >= 5);
    assert.equal(reached, false);
    sizes.add(width + "x" + height);
    places.add(left + ":" + top);
  }
  assert.equal(sizes.size, 15, "Every size from 3 by 3 to 7 by 5 comes up");
  assert.ok(places.size > 40);
});

test("the travel allowance uses the shortest open route plus four moves", () => {
  const head = { x: 7, y: 1 };
  const open = { a: { body: [head] }, b: { body: [] } };
  const area = { left: 0, right: 2, top: 0, bottom: 2 };
  assert.deepEqual(chooseHotAppleTarget(open, head, lowest), { area, movesLeft: 9, reached: false });
  // Around this body it is three moves down, five across and two up.
  const blocked = { ...open, b: { body: [{ x: 5, y: 0 }, { x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }] } };
  assert.deepEqual(chooseHotAppleTarget(blocked, head, lowest), { area, movesLeft: 14, reached: false });
});

test("a zone behind a sealed wall is excluded and a surrounded carrier has no target", () => {
  const head = { x: 7, y: 3 };
  const wall = Array.from({ length: ROWS }, (_, y) => ({ x: 6, y }));
  const round = { a: { body: [head] }, b: { body: wall } };
  assert.ok(chooseHotAppleTarget(round, head, lowest).area.right > 6);
  const surrounded = { ...round, b: { body: [{ x: 7, y: 2 }, { x: 7, y: 4 }, { x: 6, y: 3 }, { x: 8, y: 3 }] } };
  assert.equal(chooseHotAppleTarget(surrounded, head, lowest), null);
});

test("every edge cell of the zone counts as inside, and one step past it ends possession", () => {
  const target = { area: { left: 4, right: 8, top: 2, bottom: 5 }, movesLeft: 0, reached: true };
  for (const head of [{ x: 4, y: 2 }, { x: 8, y: 2 }, { x: 4, y: 5 }, { x: 8, y: 5 }]) {
    assert.equal(advanceHotAppleTarget(target, head, true), target);
  }
  for (const head of [{ x: 3, y: 2 }, { x: 9, y: 2 }, { x: 4, y: 1 }, { x: 4, y: 6 }]) {
    assert.equal(advanceHotAppleTarget(target, head, true), null);
  }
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
