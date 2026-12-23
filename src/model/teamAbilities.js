// Game model: the two abilities every team has (#656). Dash in every mode, then Hook in the apple modes
// or Reach in Checkpoint Chase. Each confirm runs on the board at the start of the tick.
import { COLUMNS, ROWS, directions } from "./doubleSnakeRules.js";
import { hasCell, sameCell } from "./luckyBoxRules.js";

// Hook reaches this far: an apple one cell ahead needs no Hook, the snake just eats it.
const HOOK_MIN_CELLS = 2;
export const HOOK_MAX_CELLS = 5;

// Both sticks in the same direction, or null when the teammates steer apart.
export function agreedDirection([first, second]) {
  return first === second && Object.hasOwn(directions, first) ? first : null;
}

function cellAhead(cell, direction, distance) {
  const step = directions[direction];
  return { x: cell.x + step.x * distance, y: cell.y + step.y * distance };
}

// A cell the hook can fly through: on the board, and not on a snake or the crate.
function isFree(round, cell) {
  const inside = cell.x >= 0 && cell.x < COLUMNS && cell.y >= 0 && cell.y < ROWS;
  const onBox = Boolean(round.box && sameCell(round.box, cell));
  return inside && !onBox && !hasCell(round.a.body, cell) && !hasCell(round.b.body, cell);
}

// Dash: both sticks in the same lane. The mode then moves the snake one extra cell this tick.
function confirmDash({ round, team, inputs }) {
  const snake = round[team];
  const direction = agreedDirection(inputs);
  if (!direction || snake.frozenTicks) return null;
  return { ...snake.body[0], direction };
}

function missedDash({ round, team, inputs }) {
  if (round[team].frozenTicks) return { reason: "frozen" };
  return { reason: agreedDirection(inputs) ? "check-conditions" : "aim-together" };
}

// Hook: both sticks aim at a loose apple two to five cells ahead along a clear lane. The mode pulls it to the cell
// in front of the head, so the snake eats it as it moves. A carried apple is not on the board, so it can't be hooked.
function confirmHook({ round, team, inputs }) {
  const snake = round[team];
  const direction = agreedDirection(inputs);
  if (!direction || snake.frozenTicks || !round.apple) return null;
  const head = snake.body[0];
  for (let distance = 1; distance <= HOOK_MAX_CELLS; distance += 1) {
    const cell = cellAhead(head, direction, distance);
    if (sameCell(cell, round.apple)) {
      if (distance < HOOK_MIN_CELLS) return null;
      return { ...head, direction, apple: round.apple, to: cellAhead(head, direction, 1) };
    }
    if (!isFree(round, cell)) return null;
  }
  return null;
}

// The hook flies five cells, or stops at whatever is in the way. "reach" is how far it got, for the board's miss.
function missedHook({ round, team, inputs }) {
  const direction = agreedDirection(inputs);
  if (!direction) return { reason: "aim-together", reach: 0 };
  const snake = round[team];
  if (snake.frozenTicks) return { reason: "frozen", direction, reach: 0 };
  const head = snake.body[0];
  let reach = 0;
  let blocked = false;
  for (let distance = 1; distance <= HOOK_MAX_CELLS; distance += 1) {
    const cell = cellAhead(head, direction, distance);
    if (!isFree(round, cell)) blocked = true;
    if (!blocked) reach = distance;
    // An apple behind a snake or the crate: the hook stops at what is in the way.
    if (blocked && round.apple && sameCell(cell, round.apple)) return { reason: "path-blocked", direction, reach };
  }
  return { reason: "out-of-reach", direction, reach };
}

// Both teams hooking the same apple on one tick: it stays put and both keep their charge.
function sameApple(first, second) {
  return sameCell(first.apple, second.apple);
}

// "call" is what the pair agrees on, on the TV and the phones. "when" finishes the sentence on the TV rules card (#104).
export const DASH = {
  id: "dash", label: "Dash", icon: "rocket_launch", call: "Move one extra tile",
  when: "when you both steer the same way.", confirm: confirmDash, miss: missedDash,
};
export const HOOK = {
  id: "hook", label: "Hook", icon: "phishing", call: "Pull an apple toward you",
  when: "when it is two to five cells ahead.", confirm: confirmHook, miss: missedHook, contests: sameApple,
};

// The same two buttons, in the same order, in every apple mode.
export const APPLE_ABILITIES = [DASH, HOOK];
