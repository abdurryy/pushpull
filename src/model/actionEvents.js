// Game model: where a team action happens on the board, as the event the TV board draws (#272).
import { COLUMNS, ROWS } from "./doubleSnakeRules.js";

// One step between neighbouring cells. On the wrapping board, neighbours on opposite edges are COLUMNS - 1 apart (23 on the 24-column board), which is 1 step back.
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

// An action happens at the team's snake head. Shed happens at the cell just behind the tail, which it lets go of,
// and carries the direction from there back to the tail. That direction is fixed now, so the drifting piece keeps
// its line even if the snake moves on during the effect.
export function actionEvent(kind, team, body, columns = COLUMNS, rows = ROWS) {
  if (kind !== "shed") return { kind, team, x: body[0].x, y: body[0].y };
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
