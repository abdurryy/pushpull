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

// Reel apple reaches this far: an apple one cell ahead needs no reel, the snake just eats it.
const REEL_MIN_CELLS = 2;
const REEL_MAX_CELLS = 5;

// The apple slides along the lane to the head, so every cell between them must be free.
function laneIsFree(round, head, direction, distance) {
  for (let step = 1; step < distance; step += 1) {
    if (!isFree(round, cellAhead(head, direction, step))) return false;
  }
  return true;
}

// Reel apple: both sticks aim at an apple two to five cells ahead. The step pulls it to the cell in front of the head,
// so the snake eats it as it moves. A blocked pull returns nothing, so the request keeps waiting and the charge stays.
function confirmReel({ round, team, inputs }) {
  const snake = round[team];
  const direction = agreedDirection(inputs);
  if (!direction || snake.frozenTicks || !round.apple) return null;
  const head = snake.body[0];
  for (let distance = REEL_MIN_CELLS; distance <= REEL_MAX_CELLS; distance += 1) {
    if (!sameCell(cellAhead(head, direction, distance), round.apple)) continue;
    if (!laneIsFree(round, head, direction, distance)) return null;
    return { ...head, direction, apple: round.apple, to: cellAhead(head, direction, 1) };
  }
  return null;
}

function missedReel({ round, team, inputs }) {
  const direction = agreedDirection(inputs);
  if (!direction) return { reason: "aim-together", reach: 0 };
  const snake = round[team];
  if (snake.frozenTicks) return { reason: "frozen", direction, reach: 0 };
  const head = snake.body[0];
  let reach = 0;
  let blocked = false;
  for (let distance = 1; distance <= REEL_MAX_CELLS; distance += 1) {
    const cell = cellAhead(head, direction, distance);
    if (!isFree(round, cell)) blocked = true;
    if (!blocked) reach = distance;
    if (round.apple && distance >= REEL_MIN_CELLS && sameCell(cell, round.apple) && blocked) {
      return { reason: "path-blocked", direction, reach };
    }
  }
  return { reason: "out-of-reach", direction, reach };
}

// Both teams reeling the same apple on one tick: it stays put and both keep their charge.
function sameApple(first, second) {
  return sameCell(first.apple, second.apple);
}

// "when" finishes the call's sentence on the TV rules card (#104).
export const orchardSprintActions = [
  { id: "orchard-sprint", label: "Sprint", icon: "sprint", call: "Both aim down the same lane", when: "when the way to the apple is clear.", confirm: confirmSprint },
  { id: "orchard-reel", label: "Reel apple", icon: "phishing", call: "Aim at the apple together", when: "when it is two to five cells ahead.", confirm: confirmReel, miss: missedReel, contests: sameApple },
];
