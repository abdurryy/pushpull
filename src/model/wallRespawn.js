// Model: reset wall-crashed snakes, then retry their starting rows after movement and pickups.
import { startingSnakes } from "./boardGrid.js";
import { findSafeSpawn } from "./safeSpawn.js";

export const RESPAWN_TICKS = 3;
const TEAMS = ["a", "b"];
const starts = startingSnakes();

export function queueWallRespawns(round, beforeMove, teams) {
  if (!teams.length) return round;
  const next = { ...round, stepEvents: [...round.stepEvents] };
  for (const team of teams) {
    next[team] = { heading: starts[team].heading, body: [], waitingForSpawn: true };
    next.stepEvents.push({ kind: "crash", team, ...beforeMove[team].body[0], cause: "wall" });
  }
  return next;
}

export function placeWaitingSnakes(round) {
  if (round.outcome || !TEAMS.some(team => round[team].waitingForSpawn)) return round;
  const next = { ...round };
  const targets = round.course ? [...round.course.a, ...round.course.b] : [];
  for (const team of TEAMS) {
    if (!next[team].waitingForSpawn) continue;
    const blocked = [...next.a.body, ...next.b.body, ...targets, round.apple, round.box].filter(Boolean);
    const body = findSafeSpawn(team, blocked, round.safeArea);
    if (body) next[team] = { heading: starts[team].heading, body, frozenTicks: RESPAWN_TICKS };
  }
  return next;
}
