// Model: selects Hot Apple destinations using the occupied cells on the current board.
import { COLUMNS, ROWS, directions } from "./boardGrid.js";
import { freeCells, pickCell } from "./luckyBoxRules.js";

const extraMoves = 4;
const steps = Object.values(directions);

export function hotAppleQuarter({ x, y }) {
  // The middle row of the odd-height board belongs to the lower half.
  const row = y < Math.floor(ROWS / 2) ? "top" : "bottom";
  const column = x < Math.floor(COLUMNS / 2) ? "left" : "right";
  return row + "-" + column;
}

export function hotAppleQuarterArea(quarter) {
  const [row, column] = quarter.split("-");
  const middleX = Math.floor(COLUMNS / 2);
  const middleY = Math.floor(ROWS / 2);
  return {
    left: column === "left" ? 0 : middleX,
    right: column === "left" ? middleX - 1 : COLUMNS - 1,
    top: row === "top" ? 0 : middleY,
    bottom: row === "top" ? middleY - 1 : ROWS - 1,
  };
}

function cellKey({ x, y }) { return y * COLUMNS + x; }

// Count shortest paths on this board snapshot. Body cells, including the neck, are blocked.
function routeDistances(origin, open) {
  const available = new Set(open.map(cellKey));
  const distances = new Map([[cellKey(origin), 0]]);
  const queue = [origin];
  for (let index = 0; index < queue.length; index += 1) {
    const cell = queue[index];
    const distance = distances.get(cellKey(cell)) + 1;
    for (const step of steps) {
      const next = { x: cell.x + step.x, y: cell.y + step.y };
      if (next.x < 0 || next.x >= COLUMNS || next.y < 0 || next.y >= ROWS) continue;
      const key = cellKey(next);
      if (!available.has(key) || distances.has(key)) continue;
      distances.set(key, distance);
      queue.push(next);
    }
  }
  return distances;
}

export function chooseHotAppleTarget(round, head, random) {
  const startingQuarter = hotAppleQuarter(head);
  const open = freeCells(round, COLUMNS, ROWS);
  const distances = routeDistances(head, open);
  const byQuarter = new Map();
  for (const cell of open) {
    const quarter = hotAppleQuarter(cell);
    const distance = distances.get(cellKey(cell));
    if (quarter === startingQuarter || distance === undefined) continue;
    if (!byQuarter.has(quarter) || distance < byQuarter.get(quarter)) byQuarter.set(quarter, distance);
  }
  const picked = pickCell([...byQuarter], random);
  if (!picked) return null;
  const [quarter, distance] = picked;
  return { quarter, movesLeft: distance + extraMoves, reached: false };
}

// A final allowed move into the target counts. Once inside, leaving ends possession.
export function advanceHotAppleTarget(target, head, moved) {
  if (!target || !moved) return target;
  if (hotAppleQuarter(head) === target.quarter) {
    return target.reached ? target : { ...target, movesLeft: 0, reached: true };
  }
  if (target.reached || target.movesLeft === 1) return null;
  return { ...target, movesLeft: target.movesLeft - 1 };
}

export function farthestAppleCell(round, origin, random) {
  const free = freeCells(round, COLUMNS, ROWS);
  const open = free.filter(cell => cellKey(cell) !== cellKey(origin));
  if (!open.length) return free[0] ?? null;
  const distances = routeDistances(origin, open);
  const reachable = open.filter(cell => distances.has(cellKey(cell)));
  // A crash can leave the old head surrounded. Use geometric distance only when no path remains.
  const ranked = reachable.length
    ? reachable.map(cell => ({ cell, distance: distances.get(cellKey(cell)) }))
    : open.map(cell => ({ cell, distance: Math.abs(cell.x - origin.x) + Math.abs(cell.y - origin.y) }));
  ranked.sort((a, b) => b.distance - a.distance);
  const choices = ranked.slice(0, Math.ceil(ranked.length / 4));
  return pickCell(choices, random)?.cell ?? null;
}
