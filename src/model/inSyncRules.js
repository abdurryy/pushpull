// Game model: In Sync lets a snake move when both teammates choose the same direction.
import { createRound, directions, stepRound } from "./doubleSnakeRules.js";

export const IN_SYNC = "in-sync";
export const ECHO_STEP = "sync-echo-step";
export const UNISON = "sync-unison";

export function combineInSyncSticks(first, second) {
  return first === second && Object.hasOwn(directions, first) ? first : null;
}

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

function echoDirection(actions, team) {
  return actions.find(function echoCB(action) { return action.kind === ECHO_STEP && action.team === team; })?.direction;
}

export function stepInSyncRound(round, inputs, random = Math.random, actions = []) {
  if (round.outcome) return round;
  const a = combineInSyncSticks(inputs[0], inputs[1]);
  const b = combineInSyncSticks(inputs[2], inputs[3]);

  const moveA = echoDirection(actions, "a") ?? a;
  const moveB = echoDirection(actions, "b") ?? b;
  // Unison uses the dash movement rule, while its own action ID still supplies the TV and phone event.
  const extraSteps = actions.filter(function unisonCB(action) { return action.kind === UNISON; })
    .map(function dashCB(action) { return { team: action.team, kind: "dash" }; });
  const next = stepRound(round, [moveA, moveA, moveB, moveB], random, { actions: extraSteps });
  return {
    ...next,
    lastAgreed: {
      a: round.a.frozenTicks ? null : a,
      b: round.b.frozenTicks ? null : b,
    },
  };
}
