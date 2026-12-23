// Game model: plan moves across opposite edges before resolving collisions and apples.
import { COLUMNS, ROWS, combineSticks, createRound, directions, isNeckCell, nextSnakeMove, stepSnakeMovement } from "./doubleSnakeRules.js";

export const EDGE_HOOK = "wrap-edge-hook";
export const SLIPSTREAM = "wrap-slipstream";

export function createWraparoundRound(score, random) {
  return createRound(score, random, { crates: false });
}

function wrapCell({ x, y }) {
  return { x: (x + COLUMNS) % COLUMNS, y: (y + ROWS) % ROWS };
}

export function normalWrapExit(snake, heading) {
  const move = nextSnakeMove(snake, heading);
  if (!move || isNeckCell(snake, wrapCell(move.head))) return null;
  const { x, y } = move.head;
  return x < 0 || x >= COLUMNS || y < 0 || y >= ROWS ? wrapCell(move.head) : null;
}

export function crossesSeam(snake, heading) {
  return Boolean(normalWrapExit(snake, heading));
}

function wrapMove(snake, heading, turn) {
  const move = nextSnakeMove(snake, heading);
  if (!move || isNeckCell(snake, wrapCell(move.head))) return null;
  // A hook lands to the side of the usual exit. Only that landing cell is occupied.
  const shift = directions[turn] ?? { x: 0, y: 0 };
  const head = wrapCell({ x: move.head.x + shift.x, y: move.head.y + shift.y });
  if (isNeckCell(snake, head)) return null;
  return { head, heading: turn ?? heading };
}

function firstMove(snake, first, second, action) {
  const heading = action?.direction ?? combineSticks(first, second, snake.heading);
  return wrapMove(snake, heading, action?.turn);
}

export function stepWraparoundRound(round, inputs, random = Math.random, actions = []) {
  if (round.outcome) return round;
  const a = actions.find(function teamACB(action) { return action.team === "a"; });
  const b = actions.find(function teamBCB(action) { return action.team === "b"; });
  const first = stepSnakeMovement(round, [
    firstMove(round.a, inputs[0], inputs[1], a),
    firstMove(round.b, inputs[2], inputs[3], b),
  ], random);
  if (first.outcome || (a?.kind !== SLIPSTREAM && b?.kind !== SLIPSTREAM)) return first;
  // Resolve the extra cells together, then keep any pickup from the first move.
  const second = stepSnakeMovement(first, [
    a?.kind === SLIPSTREAM ? wrapMove(first.a, a.direction) : null,
    b?.kind === SLIPSTREAM ? wrapMove(first.b, b.direction) : null,
  ], random);
  return { ...second, stepEvents: [...first.stepEvents, ...second.stepEvents] };
}
