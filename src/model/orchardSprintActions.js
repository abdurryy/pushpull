// Game model: confirms Orchard Sprint action calls (#83) against the team's inputs and the board at the start of the tick.
import { COLUMNS, ROWS, directions } from "./doubleSnakeRules.js";
import { hasCell, sameCell } from "./luckyBoxRules.js";

function agreedDirection([first, second]) {
  return first === second && Object.hasOwn(directions, first) ? first : null;
}

function cellAhead(cell, direction, distance) {
  const step = directions[direction];
  return { x: cell.x + step.x * distance, y: cell.y + step.y * distance };
}

function isFree(round, cell) {
  const inside = cell.x >= 0 && cell.x < COLUMNS && cell.y >= 0 && cell.y < ROWS;
  const onBox = Boolean(round.box && sameCell(round.box, cell));
  return inside && !onBox && !hasCell(round.a.body, cell) && !hasCell(round.b.body, cell);
}

// Sprint: both sticks down the same lane. The step then moves the snake twice this tick.
function confirmSprint({ round, team, inputs }) {
  const snake = round[team];
  const direction = agreedDirection(inputs);
  if (!direction || snake.frozenTicks) return null;
  return { ...snake.body[0], direction };
}

// Reel apple: both sticks aim at an apple two or three cells ahead. The step pulls it one cell toward the head.
// A blocked pull returns nothing, so the request keeps waiting and the charge stays.
function confirmReel({ round, team, inputs }) {
  const snake = round[team];
  const direction = agreedDirection(inputs);
  if (!direction || snake.frozenTicks || !round.apple) return null;
  const head = snake.body[0];
  for (const distance of [2, 3]) {
    if (!sameCell(cellAhead(head, direction, distance), round.apple)) continue;
    const to = cellAhead(head, direction, distance - 1);
    if (!isFree(round, to)) return null;
    return { ...head, direction, apple: round.apple, to };
  }
  return null;
}

// Both teams reeling the same apple on one tick: it stays put and both keep their charge.
function sameApple(first, second) {
  return sameCell(first.apple, second.apple);
}

// "when" finishes the call's sentence on the TV rules card (#104).
export const orchardSprintActions = [
  { id: "orchard-sprint", label: "Sprint", icon: "sprint", call: "Sprint down this lane", when: "when the way to the apple is clear.", confirm: confirmSprint },
  { id: "orchard-reel", label: "Reel apple", icon: "phishing", call: "Aim at the apple together", when: "when it is two or three cells ahead.", confirm: confirmReel, contests: sameApple },
];
