// Game model: runs the mirrored Checkpoint Chase course and decides its round result.
import {
  COLUMNS, TEAM_A_START_X, combineSticks, crashCause, finishRound, headsCollide, moveSnake, startingSnakes,
} from "./doubleSnakeRules.js";
import { sameCell } from "./luckyBoxRules.js";

const TEAMS = ["a", "b"];
const leftCourse = [
  { x: TEAM_A_START_X + 3, y: 6 },
  { x: TEAM_A_START_X + 3, y: 3 },
  { x: TEAM_A_START_X + 6, y: 3 },
];
const course = {
  a: leftCourse,
  b: leftCourse.map(function mirrorCB({ x, y }) { return { x: COLUMNS - 1 - x, y }; }),
};
export const CHECKPOINT_COUNT = leftCourse.length;

export function nextCheckpoint(round, team) {
  return course[team][round.progress[team]] ?? null;
}

// What the board shows (#148): every checkpoint a team still has to clear, labelled "A1", "A2"…
// Only the next one is active, so the painter never works out the order itself.
export function checkpointMarkers(round) {
  return TEAMS.flatMap(function teamMarkersCB(team) {
    const cleared = round.progress[team];
    return course[team].slice(cleared).map(function markerCB(cell, index) {
      const number = cleared + index + 1;
      return { ...cell, team, number, label: team.toUpperCase() + number, active: index === 0 };
    });
  });
}

export function createCheckpointRound(score = { a: 0, b: 0 }) {
  return {
    ...startingSnakes(),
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

function moveBoth(round, headings) {
  const a = moveSnake(round.a, headings.a, null);
  const b = moveSnake(round.b, headings.b, null);
  const headOn = headsCollide(round, a, b);
  const causes = { a: crashCause(a, b), b: crashCause(b, a) };
  const crashed = TEAMS.filter(function crashedCB(team) { return headOn || causes[team]; });
  if (crashed.length) {
    const outcome = crashed.length === 2 ? "tie" : crashed[0] === "a" ? "b" : "a";
    const endCause = headOn ? { kind: "headOn" } : { kind: "crash", teams: causes };
    const stepEvents = crashed.map(function crashEventCB(team) {
      return { kind: "crash", team, ...round[team].body[0] };
    });
    return finishCheckpointRound({ ...round, stepEvents }, outcome, endCause);
  }

  const next = { ...round, a: a.snake, b: b.snake, progress: { ...round.progress }, stepEvents: [] };
  if (a.moved) collectCheckpoint(next, "a", a.snake.body[0]);
  if (b.moved) collectCheckpoint(next, "b", b.snake.body[0]);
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

export function stepCheckpointRound(round, inputs, actions = []) {
  if (round.outcome) return round;
  const a = actions.find(function teamACB(action) { return action.team === "a"; });
  const b = actions.find(function teamBCB(action) { return action.team === "b"; });
  let next = moveBoth(round, {
    a: firstHeading(a, inputs[0], inputs[1], round.a.heading),
    b: firstHeading(b, inputs[2], inputs[3], round.b.heading),
  });
  if (next.outcome) return next;
  if (a?.tag) collectCheckpoint(next, "a", a.tag);
  if (b?.tag) collectCheckpoint(next, "b", b.tag);
  const exitA = a?.exit && !sameCell(round.a.body[0], next.a.body[0]) ? a.exit : null;
  const exitB = b?.exit && !sameCell(round.b.body[0], next.b.body[0]) ? b.exit : null;
  if (exitA || exitB) next = moveBoth(next, { a: exitA, b: exitB });

  // Score after both substeps, so a safe finish on the same tick ties.
  if (!next.outcome && Math.max(next.progress.a, next.progress.b) === CHECKPOINT_COUNT) {
    return finishByProgress(next, "checkpointFinish");
  }
  return next;
}

export function timeOutCheckpointRound(round) {
  return round.outcome ? round : finishByProgress({ ...round, stepEvents: [] }, "checkpointTimeout");
}
