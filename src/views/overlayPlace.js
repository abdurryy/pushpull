// View helper: decides where a floating TV control sits, so it never hides a snake or something to steer for (#616).

// Everything on the board that must stay visible. A head also needs the cell around it, so a control
// has moved away before the snake gets there.
export function visibleCells({ snakes, apples, checkpoints, box, events = [] }) {
  const bodies = snakes.flatMap(function bodyCB(snake) {
    return snake.body.map(function cellCB({ x, y }, index) { return { x, y, reach: index === 0 ? 1 : 0 }; });
  });
  const pickups = [...apples, ...checkpoints, box].filter(Boolean);
  return [...bodies, ...pickups.map(function pickupCB({ x, y }) { return { x, y, reach: 0 }; }), ...crashCells(snakes, events)];
}

// A crash keeps its place while its snake shows as crashed, even when the snake is already back at its start (#664).
// The crack, the star and BONK reach about two cells from where the head crashed.
function crashCells(snakes, events) {
  const crashedTeams = snakes.filter(function crashedCB(snake) { return snake.crashed; }).map(function teamCB(snake) { return snake.team; });
  return events
    .filter(function playingCB(event) { return event.kind === "crash" && crashedTeams.includes(event.team); })
    .map(function crashCellCB({ x, y }) { return { x, y, reach: 2 }; });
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
