// Game model: sample ability events placed round a snake, so the component preview (/components) can show
// every hit and miss on its sample board (#272, #656). They have the same shape as the events the rules make.
import { COLUMNS, ROWS } from "./doubleSnakeRules.js";
import { HOOK_MAX_CELLS } from "./teamAbilities.js";

const STEPS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
// A quarter turn clockwise: the side the sample Reach grabs at.
const CLOCKWISE = { up: "right", right: "down", down: "left", left: "up" };

// One step between neighbouring cells. On the wrapping board, neighbours on opposite edges are COLUMNS - 1 apart.
function wrapStep(delta) {
  if (delta > 1) return -1;
  if (delta < -1) return 1;
  return delta;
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

function cellAhead(cell, direction, distance, columns, rows) {
  const step = STEPS[direction];
  return { x: (cell.x + step.x * distance + columns) % columns, y: (cell.y + step.y * distance + rows) % rows };
}

// A hit: Dash at the head, Hook with an apple three cells ahead, Reach with a flag beside the next cell.
export function actionEvent(kind, team, body, columns = COLUMNS, rows = ROWS) {
  const head = body[0];
  const direction = headingOf(body);
  if (kind === "hook") {
    return { kind, team, ...head, direction, apple: cellAhead(head, direction, 3, columns, rows), to: cellAhead(head, direction, 1, columns, rows) };
  }
  if (kind === "reach") {
    const next = cellAhead(head, direction, 1, columns, rows);
    const side = CLOCKWISE[direction];
    return { kind, team, ...next, direction, side, target: cellAhead(next, side, 1, columns, rows), label: team.toUpperCase() + "1" }; 
  }
  return { kind, team, ...head, direction };
}

// A miss of the same ability, with the reason the phone shows. The sample Hook flies its full five cells.
export function missEvent(actionId, team, body, columns = COLUMNS, rows = ROWS) {
  const head = body[0];
  const direction = headingOf(body);
  const event = { kind: "action-miss", actionId, team, ...head, direction };
  if (actionId === "hook") return { ...event, reason: "out-of-reach", reach: HOOK_MAX_CELLS };
  if (actionId === "reach") {
    const side = CLOCKWISE[direction];
    return { ...event, reason: "no-flag", side, target: cellAhead(cellAhead(head, direction, 1, columns, rows), side, 1, columns, rows) };
  }
  return { ...event, reason: "aim-together" };
}
