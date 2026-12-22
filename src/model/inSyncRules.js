// Game model: In Sync lets a snake move when both teammates choose the same direction.
import { combineSticks, createRound, directions, stepRound } from "./doubleSnakeRules.js";

export const IN_SYNC = "in-sync";
export const ECHO_STEP = "sync-echo-step";
export const UNISON = "sync-unison";

export { combineSticks as combineInSyncSticks };

export function inSyncStopReason(first, second) {
  const firstActive = Object.hasOwn(directions, first);
  const secondActive = Object.hasOwn(directions, second);
  if (firstActive !== secondActive) return "one-idle";
  if (firstActive && first !== second) return "different-directions";
  return null;
}

export function createInSyncRound(score, random) {
  return { ...createRound(score, random), lastAgreed: { a: null, b: null } };
}

export function stepInSyncRound(round, inputs, random = Math.random, actions = [], wallRespawn = false) {
  if (round.outcome) return round;
  const a = combineSticks(inputs[0], inputs[1]);
  const b = combineSticks(inputs[2], inputs[3]);

  // Both actions use the shared extra step. They never supply a direction on their own.
  const extraSteps = actions.filter(action => action.kind === UNISON || action.kind === ECHO_STEP)
    .map(action => ({ team: action.team, kind: "dash" }));
  const next = stepRound(round, inputs, random, { actions: extraSteps, wallRespawn });
  return {
    ...next,
    lastAgreed: {
      a: round.a.frozenTicks || !round.a.body.length || next.a.frozenTicks || !next.a.body.length ? null : a,
      b: round.b.frozenTicks || !round.b.body.length || next.b.frozenTicks || !next.b.body.length ? null : b,
    },
  };
}
