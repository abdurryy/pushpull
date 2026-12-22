// Model: find a clear starting body for a team on its original or nearest start row.
import { ROWS, directions, startingSnakes } from "./doubleSnakeRules.js";
import { hasCell } from "./luckyBoxRules.js";

const starts = startingSnakes();

function rowsByDistance(startRow) {
  const rows = [startRow];
  for (let distance = 1; distance < ROWS; distance += 1) {
    if (startRow - distance >= 0) rows.push(startRow - distance);
    if (startRow + distance < ROWS) rows.push(startRow + distance);
  }
  return rows;
}

// The whole body and the next cell must fit. Null tells the caller to try again after the board changes.
export function findSafeSpawn(team, blocked) {
  const { heading, body } = starts[team];
  const head = body[0];
  const aheadX = head.x + directions[heading].x;
  for (const row of rowsByDistance(head.y)) {
    const candidate = body.map(function moveToRowCB({ x }) { return { x, y: row }; });
    const cells = [...candidate, { x: aheadX, y: row }];
    if (!cells.some(function takenCB(cell) { return hasCell(blocked, cell); })) return candidate;
  }
  return null;
}
