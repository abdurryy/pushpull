// Game model: resolves possession, drops and each team's total hold time for Hot Apple.
import {
  COLUMNS, ROWS, START_ROW, TICK_MS, combineSticks, crashCause, finishRound, headsCollide, moveSnake, startingSnakes,
} from "./doubleSnakeRules.js";
import { chooseHotAppleTarget } from "./hotAppleTargets.js";
import { driftApple } from "./demoWeather.js";
import { freeCells, pickCell, sameCell, thaw } from "./luckyBoxRules.js";
import { safeSpawn } from "./orchardSprintRules.js";
import { placeWaitingSnakes, queueWallRespawns } from "./wallRespawn.js";

export const HOT_APPLE_SECONDS = 90;
// A carrier that stands still this many ticks in a row (2.4 seconds) drops the apple.
export const HOT_APPLE_IDLE_TICKS = 6;
// What Steady grip adds and Rattle removes, 2.4 seconds, so one call can still decide a 90-second round.
export const HOT_APPLE_CALL_TICKS = 6;
const TEAMS = ["a", "b"];

function otherTeam(team) {
  return team === "a" ? "b" : "a";
}

export function createHotAppleRound(score = { a: 0, b: 0 }, random = Math.random) {
  const centre = COLUMNS / 2;
  return {
    ...startingSnakes(),
    score,
    apple: pickCell([{ x: centre - 1, y: START_ROW }, { x: centre, y: START_ROW }], random),
    carrier: null,
    target: null,
    holds: { a: 0, b: 0 },
    idleTicks: 0,
    outcome: null,
    endCause: null,
    stepEvents: [],
  };
}

// The totals in seconds, for the TV and the results screen.
export function holdSeconds(holds) {
  return { a: holds.a * TICK_MS / 1000, b: holds.b * TICK_MS / 1000 };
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

function applyMovement(round, movement, dropOrigin, walls) {
  const { crashed } = movement;
  const next = queueWallRespawns({
    ...round,
    a: crashed.a ? round.a : movement.a.snake,
    b: crashed.b ? round.b : movement.b.snake,
    stepEvents: [],
  }, round, walls);
  for (const team of TEAMS) {
    if (!crashed[team] || walls.includes(team)) continue;
    const head = round[team].body[0];
    const blocked = [...next[otherTeam(team)].body, round.apple, dropOrigin].filter(Boolean);
    next[team] = { heading: team === "a" ? "right" : "left", body: safeSpawn(team, blocked) };
    next.stepEvents.push({ kind: "crash", team, ...head });
  }
  return next;
}

// The carrier's total after this tick: one tick for holding, more for Steady grip, less for a Rattle.
function nextHoldTotal(round, moved, actions) {
  const { carrier, holds } = round;
  const grip = moved && actions.some(function gripCB(action) { return action.team === carrier && action.grip; });
  const rattled = actions.some(function rattleCB(action) { return action.team === otherTeam(carrier) && action.rattle; });
  let total = holds[carrier] + 1;
  if (grip) total += HOT_APPLE_CALL_TICKS;
  if (rattled) total -= HOT_APPLE_CALL_TICKS;
  return Math.max(0, total);
}

export function stepHotAppleRound(round, inputs, random = Math.random, actions = [], { wind, tick, wallRespawn = false } = {}) {
  if (round.outcome) return round;
  const movement = hotAppleMovement(round, inputs);
  const { carrier } = round;
  const idleTicks = carrier && !movement[carrier].moved ? round.idleTicks + 1 : 0;
  const drops = carrier && (movement.crashed[carrier] || idleTicks >= HOT_APPLE_IDLE_TICKS);
  const dropOrigin = drops ? round[carrier].body[0] : null;
  const walls = wallRespawn ? TEAMS.filter(team =>
    movement.crashed[team] && crashCause(movement[team], movement[otherTeam(team)]) === "wall") : [];
  const next = applyMovement(round, movement, dropOrigin, walls);
  if (walls.length) {
    next.holds = { ...round.holds };
    for (const team of walls) next.holds[team] = 0;
  }
  next.a = thaw(next.a);
  next.b = thaw(next.b);

  // The drop stays neutral for this tick and only a wall crash clears a team's hold total.
  if (dropOrigin) {
    return placeWaitingSnakes({ ...next, apple: closestOpenCell(next, dropOrigin, random), carrier: null, idleTicks: 0 });
  }

  if (!carrier) {
    const collector = TEAMS.find(function collectsCB(team) {
      return round.apple && movement[team].moved && !movement.crashed[team] && sameCell(next[team].body[0], round.apple);
    });
    if (collector) {
      const carried = placeWaitingSnakes({ ...next, apple: null, carrier: collector });
      return { ...carried, target: chooseHotAppleTarget(carried, carried[collector].body[0], random) };
    }
    return placeWaitingSnakes(driftApple(next, wind, tick));
  }

  const total = nextHoldTotal(round, movement[carrier].moved, actions);
  return placeWaitingSnakes({ ...next, idleTicks, holds: { ...next.holds, [carrier]: total } });
}

// The longest total hold wins when the clock runs out. Equal totals are a tie.
export function timeOutHotAppleRound(round) {
  if (round.outcome) return round;
  const { a, b } = round.holds;
  let outcome = "tie";
  if (a !== b) outcome = a > b ? "a" : "b";
  return finishRound(round, outcome, { kind: "hotAppleTimeout", holdSeconds: holdSeconds(round.holds) });
}
