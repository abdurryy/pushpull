// Game model: resolves possession, drops and each team's total hold time for Hot Apple.
import {
  COLUMNS, START_ROW, TICK_MS, combineSticks, crashCause, finishRound, headsCollide, moveSnake, pullHookedApple, startingSnakes,
} from "./doubleSnakeRules.js";
import { advanceHotAppleTarget, chooseHotAppleTarget, farthestAppleCell } from "./hotAppleTargets.js";
import { driftApple } from "./demoWeather.js";
import { pickCell, sameCell, thaw } from "./luckyBoxRules.js";
import { safeSpawn } from "./orchardSprintRules.js";
import { placeWaitingSnakes, queueWallRespawns } from "./wallRespawn.js";
import { crashEvent } from "./crashEvents.js";
import { scoreEvent } from "./scoreEvents.js";

export const HOT_APPLE_SECONDS = 90;
// A carrier that stands still this many ticks in a row (2.4 seconds) drops the apple.
export const HOT_APPLE_IDLE_TICKS = 6;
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
    dropPending: null,
    lastDrop: null,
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
  // What each snake hit: "wall", "self", "rival", "headOn", or null when its move is safe.
  const causes = { a: headOn ? "headOn" : crashCause(a, b), b: headOn ? "headOn" : crashCause(b, a) };
  return { a, b, causes, crashed: { a: Boolean(causes.a), b: Boolean(causes.b) } };
}

function placeDroppedApple(round, origin, random) {
  const apple = farthestAppleCell(round, origin, random);
  // A full board can free a cell on a later move or crash.
  return { ...round, apple, carrier: null, target: null, dropPending: apple ? null : origin, idleTicks: 0 };
}

function applyMovement(round, movement, dropOrigin, walls) {
  const { crashed } = movement;
  const next = queueWallRespawns({
    ...round,
    a: crashed.a ? round.a : movement.a.snake,
    b: crashed.b ? round.b : movement.b.snake,
    stepEvents: [],
  }, round, walls, movement);
  for (const team of TEAMS) {
    if (!crashed[team] || walls.includes(team)) continue;
    const blocked = [...next[otherTeam(team)].body, round.apple, dropOrigin].filter(Boolean);
    next[team] = { heading: team === "a" ? "right" : "left", body: safeSpawn(team, blocked) };
    next.stepEvents.push(crashEvent(team, round[team], movement.causes[team], movement[team].snake.heading));
  }
  return next;
}

function uses(kind, actions, team) {
  return actions.some(function isUsedCB(action) { return action.kind === kind && action.team === team; });
}

// Only the dashing teams move in a Dash's extra step, unless their first step crashed and sent them back to the start.
// The others keep still without it counting as standing still.
function extraStepInputs(inputs, actions, first) {
  function takesExtraStep(team) {
    const crashed = first.stepEvents.some(function crashCB(event) { return event.kind === "crash" && event.team === team; });
    return uses("dash", actions, team) && !crashed;
  }
  return [
    ...(takesExtraStep("a") ? inputs.slice(0, 2) : [null, null]),
    ...(takesExtraStep("b") ? inputs.slice(2, 4) : [null, null]),
  ];
}

// One tick. A Dash adds an extra step that moves, collects, drops and crashes like any other,
// but the clock, the hold time, the idle count, a respawn wait and the wind only count once a tick.
export function stepHotAppleRound(round, inputs, random = Math.random, actions = [], { wind, tick, wallRespawn = false } = {}) {
  if (round.outcome) return round;
  const first = moveHotApple(pullHookedApple(round, actions), inputs, random, { wind, tick, wallRespawn, actions, extra: false });
  const extra = extraStepInputs(inputs, actions, first);
  if (first.outcome || !extra.some(Boolean)) return first;
  const second = moveHotApple(first, extra, random, { wind, tick, wallRespawn, extra: true });
  return { ...second, stepEvents: [...first.stepEvents, ...second.stepEvents] };
}

function moveHotApple(round, inputs, random, { wind, tick, wallRespawn, actions = [], extra }) {
  const movement = hotAppleMovement(round, inputs);
  const { carrier } = round;
  const standsStill = carrier && !movement[carrier].moved;
  // A carrier that keeps still during the other team's extra step has not stood still for another tick.
  const idleTicks = standsStill ? round.idleTicks + Number(!extra) : 0;
  const crashed = carrier && movement.crashed[carrier];
  const target = carrier && !crashed
    ? advanceHotAppleTarget(round.target, movement[carrier].snake.body[0], movement[carrier].moved) : null;
  let dropReason = null;
  if (crashed) dropReason = "crash";
  else if (carrier && idleTicks >= HOT_APPLE_IDLE_TICKS) dropReason = "idle";
  else if (carrier && round.target && !target) dropReason = round.target.reached ? "exit" : "miss";
  // On a crash use the last valid head. On an exit use the cell it actually reached.
  const dropOrigin = dropReason ? (crashed ? round[carrier] : movement[carrier].snake).body[0] : null;
  const walls = wallRespawn ? TEAMS.filter(team => movement.causes[team] === "wall") : [];
  const next = applyMovement(round, movement, dropOrigin, walls);
  if (walls.length) {
    next.holds = { ...round.holds };
    for (const team of walls) next.holds[team] = 0;
  }
  if (!extra) {
    next.a = thaw(next.a);
    next.b = thaw(next.b);
  }

  // The drop stays neutral for this tick and only a wall crash clears a team's hold total.
  if (dropOrigin) {
    return placeWaitingSnakes(placeDroppedApple({ ...next, lastDrop: { team: carrier, reason: dropReason } }, dropOrigin, random));
  }
  if (round.dropPending) {
    return placeWaitingSnakes(placeDroppedApple(next, round.dropPending, random));
  }

  if (!carrier) {
    const collector = TEAMS.find(function collectsCB(team) {
      return round.apple && movement[team].moved && !movement.crashed[team] && sameCell(next[team].body[0], round.apple);
    });
    if (collector) {
      // Only a Dash moves in the extra step, and a hooked apple is always eaten in the first one.
      const by = extra ? "dash" : uses("hook", actions, collector) && "hook";
      const stepEvents = [...next.stepEvents, scoreEvent("grab", collector, round.apple, by)];
      const carried = placeWaitingSnakes({ ...next, stepEvents, apple: null, carrier: collector, lastDrop: null });
      return { ...carried, target: chooseHotAppleTarget(carried, carried[collector].body[0], random) };
    }
    return placeWaitingSnakes(extra ? next : driftApple(next, wind, tick));
  }

  const total = round.holds[carrier] + Number(!extra);
  return placeWaitingSnakes({ ...next, target, idleTicks, holds: { ...next.holds, [carrier]: total } });
}

// The longest total hold wins when the clock runs out. Equal totals are a tie.
export function timeOutHotAppleRound(round) {
  if (round.outcome) return round;
  const { a, b } = round.holds;
  let outcome = "tie";
  if (a !== b) outcome = a > b ? "a" : "b";
  return finishRound(round, outcome, { kind: "hotAppleTimeout", holdSeconds: holdSeconds(round.holds) });
}
