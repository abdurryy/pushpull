// Model: find a clear starting body for a team on its original or nearest start row.
import { COLUMNS, ROWS, directions, startingSnakes } from "./boardGrid.js";
import { hasCell } from "./luckyBoxRules.js";

const starts = startingSnakes();

function rowsByDistance(startRow, top, bottom) {
  const rows = [startRow];
  for (let distance = 1; distance < ROWS; distance += 1) {
    if (startRow - distance >= top) rows.push(startRow - distance);
    if (startRow + distance <= bottom) rows.push(startRow + distance);
  }
  return rows;
}

// The whole body and the next cell must fit. Null tells the caller to try again after the board changes.
export function findSafeSpawn(team, blocked, { left = 0, right = COLUMNS - 1, top = 0, bottom = ROWS - 1 } = {}) {
  const { heading, body } = starts[team];
  const head = body[0];
  const aheadX = head.x + directions[heading].x;
  const minX = Math.min(aheadX, body.at(-1).x);
  const maxX = Math.max(aheadX, body.at(-1).x);
  if (maxX - minX > right - left || top > bottom) return null;
  const shift = Math.max(left - minX, Math.min(0, right - maxX));
  const startRow = Math.max(top, Math.min(head.y, bottom));
  for (const row of rowsByDistance(startRow, top, bottom)) {
    const candidate = body.map(function moveToRowCB({ x }) { return { x: x + shift, y: row }; });
    const cells = [...candidate, { x: aheadX + shift, y: row }];
    if (!cells.some(function takenCB(cell) { return hasCell(blocked, cell); })) return candidate;
  }
  return null;
}
