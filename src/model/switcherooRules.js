// Game model: mirrors one teammate's horizontal steering on a shared tick schedule.
import { createRound, stepRound } from "./doubleSnakeRules.js";

export const FLIP_INTERVAL_TICKS = 24;
export const FLIP_WARNING_TICKS = 4;
export const STEADY_STICK = "switch-steady-stick";
export const PASS_THE_FLIP = "switch-pass-flip";

const HORIZONTAL_FLIPS = { left: "right", right: "left" };

export function createSwitcherooRound(score, random) {
  return { ...createRound(score, random), passedFlipAt: { a: null, b: null } };
}

function flippedSeat(round, team, switchAtTick) {
  const phase = switchAtTick / FLIP_INTERVAL_TICKS;
  // Both teams alternate between their first and second seats on the same clock.
  const scheduledSeat = (phase - 1) % 2;
  return round.passedFlipAt[team] === switchAtTick ? 1 - scheduledSeat : scheduledSeat;
}

export function switcherooPhase(round, team, tick) {
  const activeSince = tick - tick % FLIP_INTERVAL_TICKS;
  const nextSwitch = activeSince + FLIP_INTERVAL_TICKS;
  const warning = nextSwitch - tick <= FLIP_WARNING_TICKS;
  return {
    activeSeat: activeSince ? flippedSeat(round, team, activeSince) : null,
    warningSeat: warning ? flippedSeat(round, team, nextSwitch) : null,
    switchAtTick: warning ? nextSwitch : null,
  };
}

export function isHorizontal(direction) {
  return Object.hasOwn(HORIZONTAL_FLIPS, direction);
}

export function switcherooSteering(round, inputs, tick, steadyTeams = round.steadyTeams ?? []) {
  const steering = [...inputs];
  for (const [team, offset] of [["a", 0], ["b", 2]]) {
    const { activeSeat } = switcherooPhase(round, team, tick);
    if (activeSeat === null || steadyTeams.includes(team)) continue;
    const index = offset + activeSeat;
    if (isHorizontal(steering[index])) steering[index] = HORIZONTAL_FLIPS[steering[index]];
  }
  return steering;
}

export function stepSwitcherooRound(round, { inputs, tick, random, actions = [] }) {
  if (round.outcome) return round;
  const passedFlipAt = { ...round.passedFlipAt };
  const steadyTeams = [];
  for (const action of actions) {
    if (action.kind === PASS_THE_FLIP) passedFlipAt[action.team] = action.switchAtTick;
    if (action.kind === STEADY_STICK) steadyTeams.push(action.team);
  }
  const steering = switcherooSteering(round, inputs, tick, steadyTeams);
  return stepRound({ ...round, passedFlipAt, steadyTeams }, steering, random);
}
