// Model: the shared board coordinates and mirrored starting snakes.
// 24 × 12 is about 2:1, the shape of the space under the TV's score bar (#369).
export const COLUMNS = 24;
export const ROWS = 12;
// The snakes start mirrored: each head is the same number of cells from its own side wall.
export const TEAM_A_START_X = 4;
export const TEAM_B_START_X = COLUMNS - 1 - TEAM_A_START_X;
export const directions = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function startingSnakes() {
  const a = { heading: "right", body: [{ x: TEAM_A_START_X, y: 6 }, { x: TEAM_A_START_X - 1, y: 6 }, { x: TEAM_A_START_X - 2, y: 6 }] };
  const b = { heading: "left", body: [{ x: TEAM_B_START_X, y: 6 }, { x: TEAM_B_START_X + 1, y: 6 }, { x: TEAM_B_START_X + 2, y: 6 }] };
  return { a, b };
}
