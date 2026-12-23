// Model: selects Hot Apple destinations using the occupied cells on the current board.
import { COLUMNS, ROWS, directions } from "./boardGrid.js";
import { freeCells, pickCell } from "./luckyBoxRules.js";

const extraMoves = 4;
// The smallest zone still lets a snake of three cells turn around inside it.
const ZONE_WIDTH = { min: 3, max: 7 };
const ZONE_HEIGHT = { min: 3, max: 5 };
const steps = Object.values(directions);

function randomSize({ min, max }, random) {
  return min + Math.floor(random() * (max - min + 1));
}

function isInside({ left, right, top, bottom }, { x, y }) {
  return x >= left && x <= right && y >= top && y <= bottom;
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

// The fewest moves from the head to any cell in the zone. Infinity when no open route leads there.
function movesToZone(area, distances) {
  let fewest = Infinity;
  for (let y = area.top; y <= area.bottom; y += 1) {
    for (let x = area.left; x <= area.right; x += 1) {
      fewest = Math.min(fewest, distances.get(cellKey({ x, y })) ?? Infinity);
    }
  }
  return fewest;
}

// Draws a size first, then one of the places where a zone of that size is reachable and not already under the head.
export function chooseHotAppleTarget(round, head, random) {
  const width = randomSize(ZONE_WIDTH, random);
  const height = randomSize(ZONE_HEIGHT, random);
  const distances = routeDistances(head, freeCells(round, COLUMNS, ROWS));
  const targets = [];
  for (let top = 0; top <= ROWS - height; top += 1) {
    for (let left = 0; left <= COLUMNS - width; left += 1) {
      const area = { left, right: left + width - 1, top, bottom: top + height - 1 };
      const moves = movesToZone(area, distances);
      if (moves > 0 && moves < Infinity) targets.push({ area, movesLeft: moves + extraMoves, reached: false });
    }
  }
  return pickCell(targets, random);
}

// A final allowed move into the target counts. Once inside, leaving ends possession.
export function advanceHotAppleTarget(target, head, moved) {
  if (!target || !moved) return target;
  if (isInside(target.area, head)) {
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
