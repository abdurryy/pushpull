// Game model: reverses one teammate's steering on a shared tick schedule.
import { createRound, stepRound } from "./doubleSnakeRules.js";

export const FLIP_INTERVAL_TICKS = 24;
export const FLIP_WARNING_TICKS = 4;

const REVERSED_DIRECTIONS = { left: "right", right: "left", up: "down", down: "up" };

export function createSwitcherooRound(score, random) {
  return createRound(score, random);
}

// Both teams alternate between their first and second seats on the same clock.
function flippedSeat(switchAtTick) {
  const phase = switchAtTick / FLIP_INTERVAL_TICKS;
  return (phase - 1) % 2;
}

export function switcherooPhase(round, team, tick) {
  const activeSince = tick - tick % FLIP_INTERVAL_TICKS;
  const nextSwitch = activeSince + FLIP_INTERVAL_TICKS;
  const warning = nextSwitch - tick <= FLIP_WARNING_TICKS;
  return {
    activeSeat: activeSince ? flippedSeat(activeSince) : null,
    warningSeat: warning ? flippedSeat(nextSwitch) : null,
    switchAtTick: warning ? nextSwitch : null,
  };
}

export function isSwitcherooDirection(direction) {
  return Object.hasOwn(REVERSED_DIRECTIONS, direction);
}

export function switcherooSteering(round, inputs, tick) {
  const steering = [...inputs];
  for (const [team, offset] of [["a", 0], ["b", 2]]) {
    const { activeSeat } = switcherooPhase(round, team, tick);
    if (activeSeat === null) continue;
    const index = offset + activeSeat;
    if (isSwitcherooDirection(steering[index])) steering[index] = REVERSED_DIRECTIONS[steering[index]];
  }
  return steering;
}

export function stepSwitcherooRound(round, { inputs, tick, random, actions = [], wallRespawn = false }) {
  if (round.outcome) return round;
  // Dash and Hook work as in Double Snake, on the flipped steering.
  const steering = switcherooSteering(round, inputs, tick);
  return stepRound(round, steering, random, { actions, wallRespawn });
}
