// Model data: the four seats, inputs and expected board checks for the room test.
import { START_ROW, TEAM_A_START_X, TEAM_B_START_X } from "./doubleSnakeRules.js";

export const TEST_TEAMS = {
  a: [{ id: "test-a1", name: "Test A1" }, { id: "test-a2", name: "Test A2" }],
  b: [{ id: "test-b1", name: "Test B1" }, { id: "test-b2", name: "Test B2" }],
  center: [],
};

const CANCEL_TICKS = 8;
// Both snakes climb from the start row to the top row before Team A meets the wall.
const MOVE_END_TICK = CANCEL_TICKS + START_ROW;
const FINISH_TICK = MOVE_END_TICK + 1;

export function testSticks(ticks) {
  if (ticks < CANCEL_TICKS) return ["left", "right", "left", "right"];
  if (ticks < MOVE_END_TICK) return ["up", "up", "up", "up"];
  // Team A keeps moving into the wall. Team B stays on the board.
  return ["up", "up", "left", "right"];
}

function headsAt(round, row) {
  return round.a.body[0].x === TEAM_A_START_X && round.a.body[0].y === row
    && round.b.body[0].x === TEAM_B_START_X && round.b.body[0].y === row;
}

export function checkTestRound(round, ticks) {
  if (round.outcome || ticks >= FINISH_TICK) {
    return ticks === FINISH_TICK && round.outcome === "b" && round.score.a === 0 && round.score.b === 1
      ? "passed" : "failed";
  }
  if (ticks === CANCEL_TICKS) return headsAt(round, START_ROW) ? "moving" : "failed";
  if (ticks === MOVE_END_TICK) return headsAt(round, 0) ? "finishing" : "failed";
  return null;
}
