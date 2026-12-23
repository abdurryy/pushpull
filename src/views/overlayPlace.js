// View helper: decides where a floating TV control sits, so it never hides a snake or something to steer for (#616).
import { coinLanding, fiveSpots } from "./scoringEffects.js";

// Everything on the board that must stay visible. A head also needs the cell around it, so a control
// has moved away before the snake gets there.
export function visibleCells({ snakes, apples, checkpoints, box, columns, events = [] }) {
  const bodies = snakes.flatMap(function bodyCB(snake) {
    return snake.body.map(function cellCB({ x, y }, index) { return { x, y, reach: index === 0 ? 1 : 0 }; });
  });
  const pickups = [...apples, ...checkpoints, box].filter(Boolean);
  return [...bodies, ...pickups.map(function pickupCB({ x, y }) { return { x, y, reach: 0 }; }),
    ...crashCells(snakes, events), ...scoreCells(snakes, events, columns)];
}

// A crash keeps its place while its snake shows as crashed, even when the snake is already back at its start (#664).
// The crack, the star and BONK reach about two cells from where the head crashed.
function crashCells(snakes, events) {
  const crashedTeams = snakes.filter(function crashedCB(snake) { return snake.crashed; }).map(function teamCB(snake) { return snake.team; });
  return events
    .filter(function playingCB(event) { return event.kind === "crash" && crashedTeams.includes(event.team); })
    .map(function crashCellCB({ x, y }) { return { x, y, reach: 2 }; });
}

// Where a scoring effect plays (#669), a bit wider than its drawing. The caller leaves out the ones that are over.
function scoreCells(snakes, events, columns) {
  return events.flatMap(function effectCellsCB(event) {
    const snake = snakes.find(function sameTeamCB({ team }) { return team === event.team; });
    // After Reach the coin starts from the snake instead, up to one cell away from the checkpoint.
    if (event.kind === "checkpoint") return [{ ...coinLanding(event.team, event), reach: event.by === "reach" ? 2.5 : 1.5 }];
    if (!snake) return [];
    if (event.kind === "grab") return flameCells(snake);
    if (event.kind !== "five") return [];
    const [head] = snake.body;
    return fiveSpots({ x: head.x + 0.5, y: head.y + 0.5 }, columns).map(function spotCB({ x, y }) {
      return { x: x - 0.5, y: y - 0.5, reach: 1.2 };
    });
  });
}

// The flames burn in the two cells above the head, and the head may still be gliding in from the cell behind it.
function flameCells(snake) {
  return snake.body.slice(0, 2).map(function aboveCB({ x, y }) { return { x, y: y - 1, reach: 1 }; });
}

// left and right are the columns the control covers. row counts from the top edge, and from the bottom edge
// when the control has to move there. "faded" means both places are taken, so the board shows through it.
export function overlayPlace(cells, { left, right, row }, rows) {
  function isFree(boardRow) {
    return !cells.some(function coversCB({ x, y, reach }) {
      return Math.abs(y - boardRow) <= reach && x >= left - reach && x <= right + reach;
    });
  }
  if (isFree(row)) return "top";
  return isFree(rows - 1 - row) ? "bottom" : "faded";
}
