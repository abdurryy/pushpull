// Model tests: a respawn needs a free body and a clear first step.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ROWS, startingSnakes } from "../src/model/doubleSnakeRules.js";
import { safeSpawn } from "../src/model/orchardSprintRules.js";
import { findSafeSpawn } from "../src/model/safeSpawn.js";

const starts = startingSnakes();

test("a free start returns the team's usual three cells on either side", function () {
  assert.deepEqual(findSafeSpawn("a", starts.b.body), starts.a.body);
  assert.deepEqual(findSafeSpawn("b", starts.a.body), starts.b.body);
});

test("a blocked start picks the nearest free row, preferring the upper row on a tie", function () {
  const [head] = starts.a.body;
  const blockedTail = starts.a.body.at(-1);
  const upper = starts.a.body.map(cell => ({ ...cell, y: head.y - 1 }));
  const lower = starts.a.body.map(cell => ({ ...cell, y: head.y + 1 }));
  assert.deepEqual(findSafeSpawn("a", [blockedTail]), upper);
  const cellAheadOfUpper = { x: head.x + 1, y: head.y - 1 };
  assert.deepEqual(findSafeSpawn("a", [blockedTail, cellAheadOfUpper]), lower);
});

test("a blocked first step rules out an otherwise free start for Team B", function () {
  const [head] = starts.b.body;
  const ahead = { x: head.x - 1, y: head.y };
  assert.deepEqual(findSafeSpawn("b", [ahead]), starts.b.body.map(cell => ({ ...cell, y: head.y - 1 })));
});

test("when all rows are blocked a waiting team can retry once a row opens", function () {
  const [head] = starts.a.body;
  const blocked = Array.from({ length: ROWS }, (_, y) => ({ x: head.x, y }));
  assert.equal(findSafeSpawn("a", blocked), null);
  const openRow = head.y + 2;
  const later = blocked.filter(cell => cell.y !== openRow);
  assert.deepEqual(findSafeSpawn("a", later), starts.a.body.map(cell => ({ ...cell, y: openRow })));
});

test("current respawn callers keep the original fallback until waiting is wired into the modes", function () {
  const [head] = starts.a.body;
  const blocked = Array.from({ length: ROWS }, (_, y) => ({ x: head.x, y }));
  assert.deepEqual(safeSpawn("a", blocked), starts.a.body);
});
