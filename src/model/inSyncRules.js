// Game model: In Sync lets a snake move when both teammates choose the same direction.
import { createRound, directions, stepRound } from "./doubleSnakeRules.js";

export const IN_SYNC = "in-sync";

export function combineInSyncSticks(first, second) {
  return first === second && Object.hasOwn(directions, first) ? first : null;
}

export function createInSyncRound(score, random) {
  return { ...createRound(score, random), lastAgreed: { a: null, b: null } };
}

export function stepInSyncRound(round, inputs, random = Math.random) {
  if (round.outcome) return round;
  const a = combineInSyncSticks(inputs[0], inputs[1]);
  const b = combineInSyncSticks(inputs[2], inputs[3]);

  // Give the shared collision and apple rules only directions the team agreed on.
  const next = stepRound(round, [a, a, b, b], random);
  return {
    ...next,
    lastAgreed: {
      a: round.a.frozenTicks ? null : a,
      b: round.b.frozenTicks ? null : b,
    },
  };
}
