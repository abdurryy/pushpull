// View geometry tests: compare steering marks with the reference and protect the board around them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { placeSteeringMarks, steeringFootprints } from "../src/views/steeringMarks.js";

const steps = {
  left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
};
const cell = 100;
const fullBoard = { left: 5, right: 2395, top: 5, bottom: 1195 };

function aims(first, second) {
  return [first, second].map((direction, seat) => ({ direction, step: steps[direction], initials: ["AD", "MA"][seat] }));
}

function place(head, input, occupied = [], arena = fullBoard) {
  return placeSteeringMarks({ head, aims: input, occupied, arena, cell });
}

// Whole pixels, so sums like 0.63 + 0.43 don't fail on the last decimal.
function rounded({ x, y }) {
  return { x: Math.round(x), y: Math.round(y) };
}

function positions(marks) {
  return marks.map(({ badge, chevron }) => [rounded(badge), rounded(chevron)]);
}

function assertClear(marks, arena, occupied = []) {
  const claimed = [...occupied];
  for (const shape of steeringFootprints(marks, cell)) {
    assert.ok(shape.left >= arena.left && shape.right <= arena.right && shape.top >= arena.top && shape.bottom <= arena.bottom);
    assert.ok(claimed.every(other => shape.right <= other.left || shape.left >= other.right
      || shape.bottom <= other.top || shape.top >= other.bottom));
    claimed.push(shape);
  }
}

test("perpendicular directions put upright badges between the head and the chevron", function () {
  const marks = place({ x: 600, y: 600 }, aims("left", "up"));
  assert.deepEqual(positions(marks), [
    [{ x: 494, y: 600 }, { x: 437, y: 600 }],
    [{ x: 600, y: 508 }, { x: 600, y: 428 }],
  ]);
  assert.deepEqual(marks.map(mark => mark.initials), ["AD", "MA"]);
});

test("a badge's room includes the hat above it, and a badge below the head keeps its hat off the head", function () {
  const head = { x: 600, y: 600 };
  const [down] = place(head, aims("down", "left"));
  const [room] = steeringFootprints([down], cell);
  assert.deepEqual(rounded({ x: room.left, y: room.top }), { x: 557, y: 663 });
  assert.equal(Math.round(room.bottom - down.badge.y), 29);
  assert.equal(Math.round(down.badge.y - room.top), 63);
});

test("a chevron above the badge clears the tallest hat, and the others clear the widest", function () {
  for (const direction of Object.keys(steps)) {
    const [mark] = place({ x: 600, y: 600 }, aims(direction, direction === "up" ? "down" : "up"));
    const [room, chevron] = steeringFootprints([mark], cell);
    assert.ok(chevron.right <= room.left || chevron.left >= room.right || chevron.bottom <= room.top || chevron.top >= room.bottom,
      direction);
  }
});

test("matching sticks keep seat order in all four directions", function () {
  const head = { x: 600, y: 600 };
  for (const direction of Object.keys(steps)) {
    const [first, second] = place(head, aims(direction, direction));
    const axis = steps[direction].x ? "y" : "x";
    assert.equal(Math.round(first.badge[axis]), 543);
    assert.equal(Math.round(second.badge[axis]), 657);
    assert.equal(Math.round(first.chevron[axis]), 543);
    assert.equal(Math.round(second.chevron[axis]), 657);
    assertClear([first, second], fullBoard);
  }
});

test("matching marks spread above and below a nearby checkpoint", function () {
  const obstacle = { left: 645, right: 755, top: 545, bottom: 655 };
  const marks = place({ x: 600, y: 600 }, aims("right", "right"), [obstacle]);
  assert.equal(marks.length, 2);
  assert.equal(marks[0].badge.x, marks[1].badge.x);
  assert.ok(marks[0].badge.y < obstacle.top && marks[1].badge.y > obstacle.bottom);
  assertClear(marks, fullBoard, [obstacle]);
});

test("both marks fit inside each closing wall and avoid the head", function () {
  const arena = { left: 305, right: 2095, top: 305, bottom: 895 };
  const cases = { left: { x: 350, y: 600 }, right: { x: 2050, y: 600 }, up: { x: 600, y: 350 }, down: { x: 600, y: 850 } };
  for (const [direction, head] of Object.entries(cases)) {
    const obstacle = { left: head.x - 45, right: head.x + 45, top: head.y - 45, bottom: head.y + 45 };
    const marks = place(head, aims(direction, direction), [obstacle], arena);
    assert.equal(marks.length, 2);
    const gap = direction === "up" ? 80 : 57;
    for (const mark of marks) {
      assert.equal(Math.round(mark.chevron.x - mark.badge.x), steps[direction].x * gap);
      assert.equal(Math.round(mark.chevron.y - mark.badge.y), steps[direction].y * gap);
    }
    assertClear(marks, arena, [obstacle]);
  }
});

test("hats stay inside the board in the top corners", function () {
  const arena = { left: 5, right: 2395, top: 5, bottom: 1195 };
  for (const head of [{ x: 50, y: 50 }, { x: 2350, y: 50 }]) {
    const obstacle = { left: head.x - 45, right: head.x + 45, top: head.y - 45, bottom: head.y + 45 };
    const marks = place(head, aims("up", "up"), [obstacle], arena);
    assert.equal(marks.length, 2);
    assertClear(marks, arena, [obstacle]);
  }
});

test("nearby opposing heads leave room for both teams' marks", function () {
  const headA = { x: 600, y: 600 };
  const headB = { x: 790, y: 600 };
  const obstacles = [
    { left: 555, right: 645, top: 555, bottom: 645 },
    { left: 745, right: 835, top: 555, bottom: 645 },
  ];
  const first = place(headA, aims("right", "right"), obstacles);
  const second = place(headB, aims("left", "left"), [...obstacles, ...steeringFootprints(first, cell)]);
  assert.equal(first.length, 2);
  assert.equal(second.length, 2);
  assertClear([...first, ...second], fullBoard, obstacles);
});
