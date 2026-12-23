// Model: the events for scoring, so the board can show who took what and where (#669).

// kind is "checkpoint" (claimed a checkpoint), "grab" (took the hot apple) or "five" (the fifth pickup, which ends the round).
// x and y are the cell it happened on. by is the ability that did it ("dash" for the second tile of a Dash, "hook" or
// "reach") and is left out for a normal move: the board waits longer when an ability brings the pickup in.
export function scoreEvent(kind, team, { x, y }, by) {
  return { kind, team, x, y, ...(by && { by }) };
}
