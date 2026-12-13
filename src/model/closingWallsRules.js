// Game model: announce and tighten the same safe rectangle for both teams.
import { COLUMNS, ROWS, createRound, stepRound } from "./doubleSnakeRules.js";

export const CLOSING_WALLS = "closing-walls";
export const SHRINK_INTERVAL = 18;
export const WARNING_TICKS = 5;
export const MAX_INSET = 3;

function safeAreaAt(inset) {
  return { left: inset, top: inset, right: COLUMNS - 1 - inset, bottom: ROWS - 1 - inset };
}

export function createClosingWallsRound(score, random) {
  return {
    ...createRound(score, random, { crates: false }),
    safeArea: safeAreaAt(0),
    nextShrinkAt: SHRINK_INTERVAL,
    wallDelayed: false,
    wallWarning: null,
  };
}

export function wallWarningAt(round, tick) {
  const ticksLeft = round.nextShrinkAt === null ? -1 : round.nextShrinkAt - tick;
  return ticksLeft < 0 || ticksLeft > WARNING_TICKS
    ? null
    : { area: safeAreaAt(round.safeArea.left + 1), ticksLeft };
}

function closeWall(round) {
  const safeArea = safeAreaAt(round.safeArea.left + 1);
  const { apple } = round;
  const appleIsSafe = apple && apple.x >= safeArea.left && apple.x <= safeArea.right
    && apple.y >= safeArea.top && apple.y <= safeArea.bottom;
  return {
    ...round,
    safeArea,
    apple: appleIsSafe ? apple : null,
    nextShrinkAt: safeArea.left < MAX_INSET ? round.nextShrinkAt + SHRINK_INTERVAL : null,
  };
}

export function stepClosingWallsRound(round, inputs, tick, random = Math.random) {
  if (round.outcome) return round;
  const board = tick === round.nextShrinkAt ? closeWall(round) : round;
  const next = stepRound(board, inputs, random, { crates: false });
  return { ...next, wallWarning: next.outcome ? null : wallWarningAt(next, tick) };
}
