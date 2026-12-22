// Game model: where a team action happens on the board, as the event the TV board draws (#272).
import { COLUMNS, ROWS } from "./doubleSnakeRules.js";

// One step between neighbouring cells. On the wrapping board, neighbours on opposite edges are COLUMNS - 1 apart (15 on the 16-column board), which is 1 step back.
function wrapStep(delta) {
  if (delta > 1) return -1;
  if (delta < -1) return 1;
  return delta;
}

// Keeps a cell on the board by wrapping it round the edges, like the snakes do.
function wrapCell(value, size) {
  return (value + size) % size;
}

function directionName(step) {
  if (step.x > 0) return "right";
  if (step.x < 0) return "left";
  if (step.y > 0) return "down";
  return "up";
}

// The direction the snake is heading: from the cell behind the head to the head.
function headingOf(body) {
  const neck = body[1] || body[0];
  return directionName({ x: wrapStep(body[0].x - neck.x), y: wrapStep(body[0].y - neck.y) });
}

const STEPS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
// A quarter turn clockwise, used as the sample turn for Corner cut and Edge hook.
const CLOCKWISE = { up: "right", right: "down", down: "left", left: "up" };

function cellAhead(cell, direction, distance, columns, rows) {
  const step = STEPS[direction];
  return { x: wrapCell(cell.x + step.x * distance, columns), y: wrapCell(cell.y + step.y * distance, rows) };
}

// Shed happens at the cell just behind the tail, which it lets go of, and carries the direction
// from there back to the tail. That direction is fixed now, so the drifting piece keeps its line even if the snake
// moves on during the effect.
function tailEvent(kind, team, body, columns, rows) {
  const tail = body[body.length - 1];
  const beforeTail = body[body.length - 2] || tail;
  const step = { x: wrapStep(tail.x - beforeTail.x), y: wrapStep(tail.y - beforeTail.y) };
  return {
    kind,
    team,
    x: wrapCell(tail.x + step.x, columns),
    y: wrapCell(tail.y + step.y, rows),
    direction: directionName({ x: -step.x, y: -step.y }),
  };
}

// The cell on the board's edge that the snake is heading for, in the head's row or column.
function edgeAhead(head, direction, columns, rows) {
  if (direction === "right") return { x: columns - 1, y: head.y };
  if (direction === "left") return { x: 0, y: head.y };
  if (direction === "down") return { x: head.x, y: rows - 1 };
  return { x: head.x, y: 0 };
}

// Where a team's action happens on the board, as the event the TV board draws. Most actions happen at the head.
// The rest carry what their mode's confirm adds (an apple, a checkpoint, a turn), placed round the snake, so the
// component preview (/components) can show every action on its sample board.
export function actionEvent(kind, team, body, columns = COLUMNS, rows = ROWS) {
  const head = body[0];
  const direction = headingOf(body);
  if (kind === "shed") return tailEvent(kind, team, body, columns, rows);
  // Tuck tail happens on the tail cell itself, the cell the round trims, like its confirm in closingWallsActions.js.
  if (kind === "walls-tuck-tail") return { ...tailEvent(kind, team, body, columns, rows), ...body[body.length - 1] };
  // The sample reel starts three cells ahead, where the component preview's sample board has its apple.
  if (kind === "orchard-reel") {
    const apple = cellAhead(head, direction, 3, columns, rows);
    return { kind, team, x: head.x, y: head.y, direction, apple, to: cellAhead(head, direction, 1, columns, rows) };
  }
  if (kind === "checkpoint-tag") return { kind, team, ...cellAhead(head, direction, 1, columns, rows) };
  if (kind === "checkpoint-corner-cut") {
    return { kind, team, ...cellAhead(head, direction, 1, columns, rows), entry: direction, exit: CLOCKWISE[direction] };
  }
  // The Wraparound actions happen as the head crosses the edge, so the sample sits on the edge ahead.
  if (kind === "wrap-edge-hook") return { kind, team, ...edgeAhead(head, direction, columns, rows), direction, turn: CLOCKWISE[direction] };
  if (kind === "wrap-slipstream") return { kind, team, ...edgeAhead(head, direction, columns, rows), direction };
  return { kind, team, x: head.x, y: head.y };
}
