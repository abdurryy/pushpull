// Game model: plan moves across opposite edges before resolving collisions and apples.
import {
  COLUMNS, ROWS, combineSticks, createRound, isNeckCell, nextSnakeMove, pullHookedApple, stepSnakeMovement,
} from "./doubleSnakeRules.js";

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

function wrapMove(snake, heading) {
  const move = nextSnakeMove(snake, heading);
  if (!move || isNeckCell(snake, wrapCell(move.head))) return null;
  return { head: wrapCell(move.head), heading };
}

function teamMove(snake, first, second) {
  return wrapMove(snake, combineSticks(first, second, snake.heading));
}

function dashes(actions, team) {
  return actions.some(function isDashCB(action) { return action.kind === "dash" && action.team === team; });
}

export function stepWraparoundRound(round, inputs, random = Math.random, actions = []) {
  if (round.outcome) return round;
  const first = stepSnakeMovement(pullHookedApple(round, actions), [
    teamMove(round.a, inputs[0], inputs[1]),
    teamMove(round.b, inputs[2], inputs[3]),
  ], random);
  if (first.outcome || (!dashes(actions, "a") && !dashes(actions, "b"))) return first;
  // A Dash takes one more step, across an edge too. Both extra steps resolve together, keeping any pickup from the first.
  const second = stepSnakeMovement(first, [
    dashes(actions, "a") ? teamMove(first.a, inputs[0], inputs[1]) : null,
    dashes(actions, "b") ? teamMove(first.b, inputs[2], inputs[3]) : null,
  ], random);
  return { ...second, stepEvents: [...first.stepEvents, ...second.stepEvents] };
}
