// Game model: plan moves across opposite edges before resolving collisions and apples.
import { COLUMNS, ROWS, combineSticks, createRound, nextSnakeMove, stepSnakeMovement } from "./doubleSnakeRules.js";

export function createWraparoundRound(score, random) {
  return createRound(score, random, { crates: false });
}

function wrapCell({ x, y }) {
  return { x: (x + COLUMNS) % COLUMNS, y: (y + ROWS) % ROWS };
}

function wrapMove(snake, heading) {
  const move = nextSnakeMove(snake, heading);
  return move && { ...move, head: wrapCell(move.head) };
}

export function stepWraparoundRound(round, inputs, random = Math.random) {
  if (round.outcome) return round;
  const headingA = combineSticks(inputs[0], inputs[1], round.a.heading);
  const headingB = combineSticks(inputs[2], inputs[3], round.b.heading);
  return stepSnakeMovement(round, [wrapMove(round.a, headingA), wrapMove(round.b, headingB)], random);
}
