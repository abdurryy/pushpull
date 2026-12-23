// Game model: runs the mirrored Checkpoint Chase course and decides its round result.
import {
  COLUMNS, START_ROW, TEAM_A_START_X, combineSticks, crashCause, finishRound, headsCollide, moveSnake, startingSnakes,
} from "./doubleSnakeRules.js";
import { sameCell, thaw } from "./luckyBoxRules.js";
import { placeWaitingSnakes, queueWallRespawns } from "./wallRespawn.js";
import { crashEvent } from "./crashEvents.js";

const TEAMS = ["a", "b"];
export const CHECKPOINT_COUNT = 5;

function makeCourse(random, previousCourse) {
  const entryX = TEAM_A_START_X + 2;
  // Two rows above the entry, so one Corner cut can never collect both.
  const upperY = START_ROW - 2;
  const farX = entryX + 1 + Math.floor(random() * 2);
  const lowerY = 6 + Math.floor(random() * 2);
  const finishX = entryX - 3 + Math.floor(random() * 3);
  // A switchback stays inside each team's half, with room to turn after every leg.
  const a = [
    { x: entryX, y: START_ROW },
    { x: entryX, y: upperY },
    { x: farX, y: upperY },
    { x: farX, y: lowerY },
    { x: finishX, y: lowerY },
  ];
  if (previousCourse && a.every(function sameMarkerCB(cell, index) { return sameCell(cell, previousCourse[index]); })) {
    a[4].x = finishX === entryX - 2 ? entryX - 1 : entryX - 2;
  }
  return { a, b: a.map(function mirrorCB({ x, y }) { return { x: COLUMNS - 1 - x, y }; }) };
}

export function nextCheckpoint(round, team) {
  return round.course[team][round.progress[team]] ?? null;
}

// What the board shows (#148): every checkpoint a team still has to clear, labelled "A1", "A2"…
// Only the next one is active, so the painter never works out the order itself.
export function checkpointMarkers(round) {
  return TEAMS.flatMap(function teamMarkersCB(team) {
    const cleared = round.progress[team];
    return round.course[team].slice(cleared).map(function markerCB(cell, index) {
      const number = cleared + index + 1;
      return { ...cell, team, number, label: team.toUpperCase() + number, active: index === 0 };
    });
  });
}

export function createCheckpointRound(score = { a: 0, b: 0 }, random = Math.random, previousCourse = null) {
  return {
    ...startingSnakes(),
    course: makeCourse(random, previousCourse),
    score,
    progress: { a: 0, b: 0 },
    outcome: null,
    endCause: null,
    stepEvents: [],
  };
}

function collectCheckpoint(round, team, head) {
  const marker = nextCheckpoint(round, team);
  if (marker && sameCell(marker, head)) round.progress[team] += 1;
}

function finishCheckpointRound(round, outcome, endCause) {
  return { ...finishRound(round, outcome, endCause), stepEvents: round.stepEvents };
}

function moveBoth(round, headings, wallRespawn) {
  const a = moveSnake(round.a, headings.a, null);
  const b = moveSnake(round.b, headings.b, null);
  const headOn = headsCollide(round, a, b);
  const causes = { a: crashCause(a, b), b: crashCause(b, a) };
  const moves = { a, b };
  const crashed = TEAMS.filter(function crashedCB(team) { return headOn || causes[team]; });
  if (crashed.length && (!wallRespawn || headOn || crashed.some(team => causes[team] !== "wall"))) {
    const outcome = crashed.length === 2 ? "tie" : crashed[0] === "a" ? "b" : "a";
    const endCause = headOn ? { kind: "headOn" } : { kind: "crash", teams: causes };
    const stepEvents = crashed.map(function crashEventCB(team) {
      return crashEvent(team, round[team], headOn ? "headOn" : causes[team], moves[team].snake.heading, true);
    });
    return finishCheckpointRound({ ...round, stepEvents }, outcome, endCause);
  }

  const next = queueWallRespawns(
    { ...round, a: a.snake, b: b.snake, progress: { ...round.progress }, stepEvents: [] }, round, crashed, moves,
  );
  for (const team of crashed) next.progress[team] = 0;
  if (a.moved && !causes.a) collectCheckpoint(next, "a", a.snake.body[0]);
  if (b.moved && !causes.b) collectCheckpoint(next, "b", b.snake.body[0]);
  return next;
}

function finishByProgress(round, kind) {
  const { progress } = round;
  const outcome = progress.a === progress.b ? "tie" : progress.a > progress.b ? "a" : "b";
  return finishCheckpointRound(round, outcome, { kind, progress });
}

function firstHeading(action, first, second, heading) {
  if (action?.tag) return null;
  return action?.entry ?? combineSticks(first, second, heading);
}

export function stepCheckpointRound(round, inputs, actions = [], wallRespawn = false) {
  if (round.outcome) return round;
  const a = actions.find(function teamACB(action) { return action.team === "a"; });
  const b = actions.find(function teamBCB(action) { return action.team === "b"; });
  let next = moveBoth(round, {
    a: firstHeading(a, inputs[0], inputs[1], round.a.heading),
    b: firstHeading(b, inputs[2], inputs[3], round.b.heading),
  }, wallRespawn);
  if (next.outcome) return next;
  if (a?.tag && !next.a.waitingForSpawn) collectCheckpoint(next, "a", a.tag);
  if (b?.tag && !next.b.waitingForSpawn) collectCheckpoint(next, "b", b.tag);
  const exitA = a?.exit && !next.a.waitingForSpawn && !sameCell(round.a.body[0], next.a.body[0]) ? a.exit : null;
  const exitB = b?.exit && !next.b.waitingForSpawn && !sameCell(round.b.body[0], next.b.body[0]) ? b.exit : null;
  if (exitA || exitB) {
    const firstEvents = next.stepEvents;
    next = moveBoth(next, { a: exitA, b: exitB }, wallRespawn);
    next.stepEvents = [...firstEvents, ...next.stepEvents];
  }

  // Score after both substeps, so a safe finish on the same tick ties.
  if (!next.outcome && Math.max(next.progress.a, next.progress.b) === CHECKPOINT_COUNT) {
    return finishByProgress(next, "checkpointFinish");
  }
  return placeWaitingSnakes({ ...next, a: thaw(next.a), b: thaw(next.b) });
}

export function timeOutCheckpointRound(round) {
  return round.outcome ? round : finishByProgress({ ...round, stepEvents: [] }, "checkpointTimeout");
}
