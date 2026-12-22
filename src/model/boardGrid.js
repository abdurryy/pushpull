// Model: the shared board coordinates and mirrored starting snakes.
// 16 × 9 square cells fill a 16:9 TV from edge to edge (#616).
export const COLUMNS = 16;
export const ROWS = 9;
// The snakes start mirrored: each head is the same number of cells from its own side wall.
export const TEAM_A_START_X = 3;
export const TEAM_B_START_X = COLUMNS - 1 - TEAM_A_START_X;
export const START_ROW = (ROWS - 1) / 2;
export const directions = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function startingSnakes() {
  const a = { heading: "right", body: [{ x: TEAM_A_START_X, y: START_ROW }, { x: TEAM_A_START_X - 1, y: START_ROW }, { x: TEAM_A_START_X - 2, y: START_ROW }] };
  const b = { heading: "left", body: [{ x: TEAM_B_START_X, y: START_ROW }, { x: TEAM_B_START_X + 1, y: START_ROW }, { x: TEAM_B_START_X + 2, y: START_ROW }] };
  return { a, b };
}
