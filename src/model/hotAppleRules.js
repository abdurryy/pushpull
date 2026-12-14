// Game model: resolves possession, crashes and the hold clock for Hot Apple.
import {
  COLUMNS, ROWS, combineSticks, crashCause, finishRound, headsCollide, moveSnake, startingSnakes,
} from "./doubleSnakeRules.js";
import { freeCells, pickCell, sameCell } from "./luckyBoxRules.js";
import { safeSpawn } from "./orchardSprintRules.js";

export const HOT_APPLE_HOLD_TICKS = 16;
const TEAMS = ["a", "b"];

function otherTeam(team) {
  return team === "a" ? "b" : "a";
}

export function createHotAppleRound(score = { a: 0, b: 0 }, random = Math.random) {
  const centre = COLUMNS / 2;
  const row = ROWS / 2;
  return {
    ...startingSnakes(),
    score,
    apple: pickCell([{ x: centre - 1, y: row }, { x: centre, y: row }], random),
    carrier: null,
    holdTicks: 0,
    outcome: null,
    endCause: null,
    stepEvents: [],
  };
}

export function hotAppleMovement(round, inputs) {
  const a = moveSnake(round.a, combineSticks(inputs[0], inputs[1], round.a.heading), null);
  const b = moveSnake(round.b, combineSticks(inputs[2], inputs[3], round.b.heading), null);
  const headOn = headsCollide(round, a, b);
  return { a, b, crashed: { a: headOn || Boolean(crashCause(a, b)), b: headOn || Boolean(crashCause(b, a)) } };
}

function closestOpenCell(round, origin, random) {
  let nearest = [];
  let distance = Infinity;
  for (const cell of freeCells(round, COLUMNS, ROWS)) {
    const steps = Math.abs(cell.x - origin.x) + Math.abs(cell.y - origin.y);
    if (steps < distance) {
      nearest = [];
      distance = steps;
    }
    if (steps === distance) nearest.push(cell);
  }
  return pickCell(nearest, random);
}

function applyMovement(round, movement, dropOrigin) {
  const { crashed } = movement;
  const next = {
    ...round,
    a: crashed.a ? round.a : movement.a.snake,
    b: crashed.b ? round.b : movement.b.snake,
    stepEvents: [],
  };
  for (const team of TEAMS) {
    if (!crashed[team]) continue;
    const head = round[team].body[0];
    const blocked = [...next[otherTeam(team)].body, round.apple, dropOrigin].filter(Boolean);
    next[team] = { heading: team === "a" ? "right" : "left", body: safeSpawn(team, blocked) };
    next.stepEvents.push({ kind: "crash", team, ...head });
  }
  return next;
}

export function stepHotAppleRound(round, inputs, random = Math.random, actions = []) {
  if (round.outcome) return round;
  const movement = hotAppleMovement(round, inputs);
  const dropOrigin = round.carrier && movement.crashed[round.carrier] ? round[round.carrier].body[0] : null;
  const next = applyMovement(round, movement, dropOrigin);
  // A dropped apple is neutral for this tick, even if the other team moved during the crash.
  if (dropOrigin) return { ...next, apple: closestOpenCell(next, dropOrigin, random), carrier: null, holdTicks: 0 };

  if (!round.carrier) {
    const collector = TEAMS.find(function collectsCB(team) {
      return round.apple && movement[team].moved && !movement.crashed[team] && sameCell(next[team].body[0], round.apple);
    });
    return collector ? { ...next, apple: null, carrier: collector } : next;
  }

  const grip = movement[round.carrier].moved && actions.some(function gripCB(action) {
    return action.team === round.carrier && action.grip;
  });
  const rattled = actions.some(function rattleCB(action) {
    return action.team === otherTeam(round.carrier) && action.rattle;
  });
  // Cap the carrier's hold first, then apply Rattle before anyone can score.
  const hold = Math.min(HOT_APPLE_HOLD_TICKS, round.holdTicks + 1 + Number(grip));
  next.holdTicks = Math.max(0, hold - Number(rattled));
  if (next.holdTicks < HOT_APPLE_HOLD_TICKS) return next;
  return { ...finishRound(next, round.carrier, { kind: "hotAppleHeld" }), stepEvents: next.stepEvents };
}

export function timeOutHotAppleRound(round) {
  return round.outcome ? round : finishRound(round, "tie", { kind: "hotAppleTimeout" });
}
