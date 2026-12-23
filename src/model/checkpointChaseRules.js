// Game model: runs the mirrored Checkpoint Chase course and decides its round result.
import {
  COLUMNS, ROWS, combineSticks, crashCause, finishRound, headsCollide, moveSnake, startingSnakes,
} from "./doubleSnakeRules.js";
import { hasCell, pickCell, sameCell, thaw } from "./luckyBoxRules.js";
import { placeWaitingSnakes, queueWallRespawns } from "./wallRespawn.js";
import { crashEvent } from "./crashEvents.js";
import { scoreEvent } from "./scoreEvents.js";

const TEAMS = ["a", "b"];
export const CHECKPOINT_COUNT = 5;

// The next checkpoint is at least this many moves from the one before it, so a team always has to travel.
const MIN_CHECKPOINT_MOVES = 3;

function movesBetween(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Team A's half of the board, without the cells along the walls and the ones its snake starts on.
function courseCells(snake) {
  const cells = [];
  for (let y = 1; y < ROWS - 1; y += 1) {
    for (let x = 1; x < COLUMNS / 2; x += 1) {
      if (!hasCell(snake.body, { x, y })) cells.push({ x, y });
    }
  }
  return cells;
}

// Draws each checkpoint from the whole half. Team B gets the mirrored course, so both teams travel equally far.
function makeCourse(random, previousCourse) {
  const snake = startingSnakes().a;
  const cells = courseCells(snake);
  const a = [];
  while (a.length < CHECKPOINT_COUNT) {
    const from = a.at(-1) ?? snake.body[0];
    const last = previousCourse?.[a.length];
    const open = cells.filter(function canPlaceCB(cell) {
      const sameAsLastRound = last && sameCell(cell, last);
      return !sameAsLastRound && !hasCell(a, cell) && movesBetween(from, cell) >= MIN_CHECKPOINT_MOVES;
    });
    a.push(pickCell(open, random));
  }
  return { a, b: a.map(function mirrorCB({ x, y }) { return { x: COLUMNS - 1 - x, y }; }) };
}

export function nextCheckpoint(round, team) {
  return round.course[team][round.progress[team]] ?? null;
}

function checkpointLabel(team, number) {
  return team.toUpperCase() + number;
}

// What the board shows (#148): every checkpoint a team still has to clear, labelled "A1", "A2"…
// Only the next one is active, so the painter never works out the order itself.
export function checkpointMarkers(round) {
  return TEAMS.flatMap(function teamMarkersCB(team) {
    const cleared = round.progress[team];
    return round.course[team].slice(cleared).map(function markerCB(cell, index) {
      const number = cleared + index + 1;
      return { ...cell, team, number, label: checkpointLabel(team, number), active: index === 0 };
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

// by is the ability that brought the snake there, if there was one.
function collectCheckpoint(round, team, head, by) {
  const marker = nextCheckpoint(round, team);
  if (!marker || !sameCell(marker, head)) return;
  round.progress[team] += 1;
  round.stepEvents.push({ ...scoreEvent("checkpoint", team, marker, by), label: checkpointLabel(team, round.progress[team]) });
}

function finishCheckpointRound(round, outcome, endCause) {
  return { ...finishRound(round, outcome, endCause), stepEvents: round.stepEvents };
}

function moveBoth(round, headings, wallRespawn, by) {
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
  if (a.moved && !causes.a) collectCheckpoint(next, "a", a.snake.body[0], by);
  if (b.moved && !causes.b) collectCheckpoint(next, "b", b.snake.body[0], by);
  return next;
}

function finishByProgress(round, kind) {
  const { progress } = round;
  const outcome = progress.a === progress.b ? "tie" : progress.a > progress.b ? "a" : "b";
  return finishCheckpointRound(round, outcome, { kind, progress });
}

// The claim that finished a team's course becomes its "five" event, with every label for the count on the board.
function finishEvents(round) {
  return round.stepEvents.map(function finishCB(event) {
    const last = event.kind === "checkpoint" && event.label === checkpointLabel(event.team, CHECKPOINT_COUNT);
    if (!last || round.progress[event.team] !== CHECKPOINT_COUNT) return event;
    const labels = round.course[event.team].map(function labelCB(_cell, index) { return checkpointLabel(event.team, index + 1); });
    return { ...scoreEvent("five", event.team, event, event.by), labels };
  });
}

function teamAction(actions, team, kind) {
  return actions.find(function matchesCB(action) { return action.team === team && action.kind === kind; });
}

// Reach collects the flag beside the head, once the snake has safely made the move the call planned.
// A normal pickup on the same move comes first, so one move never clears two flags.
function collectReach(next, before, team, reach) {
  if (!reach || next[team].waitingForSpawn || next.progress[team] !== before.progress[team]) return;
  if (!sameCell(next[team].body[0], reach)) return;
  collectCheckpoint(next, team, reach.target, "reach");
}

// A Dash takes one more step in the same direction, if the first step moved the snake safely.
function extraHeading(before, next, team, heading, dash) {
  if (!dash || next[team].waitingForSpawn || sameCell(before[team].body[0], next[team].body[0])) return null;
  return heading;
}

export function stepCheckpointRound(round, inputs, actions = [], wallRespawn = false) {
  if (round.outcome) return round;
  const headings = { a: combineSticks(inputs[0], inputs[1]), b: combineSticks(inputs[2], inputs[3]) };
  let next = moveBoth(round, headings, wallRespawn);
  if (next.outcome) return next;
  for (const team of TEAMS) collectReach(next, round, team, teamAction(actions, team, "reach"));
  const extra = {
    a: extraHeading(round, next, "a", headings.a, teamAction(actions, "a", "dash")),
    b: extraHeading(round, next, "b", headings.b, teamAction(actions, "b", "dash")),
  };
  if (extra.a || extra.b) {
    const firstEvents = next.stepEvents;
    next = moveBoth(next, extra, wallRespawn, "dash");
    next.stepEvents = [...firstEvents, ...next.stepEvents];
  }

  // Score after both substeps, so a safe finish on the same tick ties.
  if (!next.outcome && Math.max(next.progress.a, next.progress.b) === CHECKPOINT_COUNT) {
    return finishByProgress({ ...next, stepEvents: finishEvents(next) }, "checkpointFinish");
  }
  return placeWaitingSnakes({ ...next, a: thaw(next.a), b: thaw(next.b) });
}

export function timeOutCheckpointRound(round) {
  return round.outcome ? round : finishByProgress({ ...round, stepEvents: [] }, "checkpointTimeout");
}
