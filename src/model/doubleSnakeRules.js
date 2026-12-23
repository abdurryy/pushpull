// Game model rules: each tick returns a new board from the same pair of team inputs.
import { COLUMNS, ROWS, directions, startingSnakes } from "./boardGrid.js";
import { advanceLuckyBox, freeCells, hasCell, MIN_LENGTH, openLuckyBox, pickCell, sameCell, snakeLength, thaw } from "./luckyBoxRules.js";
import { placeWaitingSnakes, queueWallRespawns } from "./wallRespawn.js";
import { crashEvent } from "./crashEvents.js";

export { COLUMNS, ROWS, START_ROW, TEAM_A_START_X, TEAM_B_START_X, directions, startingSnakes } from "./boardGrid.js";

// The shared tick gives both teammates time to agree on each turn (#369, #547).
export const TICK_MS = 400;
export const ROUND_SECONDS = 60;

export function combineSticks(first, second) {
  return first === second && Object.hasOwn(directions, first) ? first : null;
}

function spawnApple(round, random) {
  const open = freeCells(round, COLUMNS, ROWS, [round.box]);
  const area = round.safeArea;
  return pickCell(area ? open.filter(function safeCB(cell) { return !outside(cell, area); }) : open, random);
}

export function createRound(score = { a: 0, b: 0 }, random = Math.random, { crates = true } = {}) {
  const { a, b } = startingSnakes();
  const round = { a, b, score, apple: spawnApple({ a, b }, random), outcome: null, endCause: null, stepEvents: [] };
  return crates ? advanceLuckyBox(round, COLUMNS, ROWS, random) : round;
}

export function nextSnakeMove(snake, heading) {
  if (!Object.hasOwn(directions, heading) || snake.frozenTicks || !snake.body.length) return null;
  const step = directions[heading];
  const current = snake.body[0];
  const head = { x: current.x + step.x, y: current.y + step.y };
  if (isNeckCell(snake, head)) return null;
  return { head, heading };
}

export function isNeckCell(snake, cell) {
  const neck = snake.body[1];
  return Boolean(neck && sameCell(neck, cell));
}

export function moveSnake(snake, heading, apple) {
  return applySnakeMove(snake, nextSnakeMove(snake, heading), apple);
}

function applySnakeMove(snake, move, apple) {
  if (!move) return { snake, ate: false, moved: false };
  const { head, heading } = move;
  const ate = Boolean(apple && sameCell(head, apple));
  const body = [head, ...snake.body];
  let growth = snake.growth ?? 0;
  let bonusApples = snake.bonusApples ?? 0;
  if (ate) {
    if (bonusApples) {
      growth += 2;
      bonusApples -= 1;
    }
  } else if (growth) {
    growth -= 1;
  } else {
    body.pop();
  }
  return { snake: { ...snake, heading, body, growth, bonusApples }, ate, moved: true };
}

function outside({ x, y }, { left = 0, right = COLUMNS - 1, top = 0, bottom = ROWS - 1 } = {}) {
  return x < left || x > right || y < top || y > bottom;
}

// What a snake's head hit on this move: "wall", "self" or "rival", or null when the move is safe.
export function crashCause(move, opponent, area) {
  // A closing wall can catch a stationary snake, or a tail that did not escape with its head.
  if (area && move.snake.body.some(function caughtCB(cell) { return outside(cell, area); })) return "wall";
  if (!move.moved) return null;
  const [head, ...body] = move.snake.body;
  if (outside(head)) return "wall";
  if (hasCell(body, head)) return "self";
  if (hasCell(opponent.snake.body, head)) return "rival";
  return null;
}

// endCause records why the round ended, so the results screen can explain it (#356).
export function finishRound(round, outcome, endCause) {
  return {
    ...round,
    outcome,
    endCause,
    stepEvents: [],
    score: {
      a: round.score.a + Number(outcome === "a"),
      b: round.score.b + Number(outcome === "b"),
    },
  };
}

// causes says what each crashed snake hit, and moves says which way each one was going.
function finishCrash(round, crashed, endCause, causes, moves) {
  let outcome = "tie";
  if (crashed.length === 1) outcome = crashed[0] === "a" ? "b" : "a";
  return {
    ...finishRound(round, outcome, endCause),
    stepEvents: crashed.map(function crashEventCB(team) {
      return crashEvent(team, round[team], causes[team], moves[team].snake.heading, true);
    }),
  };
}

// The longer snake wins when the clock runs out, or when the board has no free cell left ("fullBoard").
export function timeOutRound(round, kind = "timeout") {
  if (round.outcome) return round;
  const starts = startingSnakes();
  const lengths = {
    a: snakeLength(round.a.waitingForSpawn ? starts.a : round.a),
    b: snakeLength(round.b.waitingForSpawn ? starts.b : round.b),
  };
  const endCause = { kind, lengths };
  if (lengths.a > lengths.b) return finishRound(round, "a", endCause);
  if (lengths.b > lengths.a) return finishRound(round, "b", endCause);
  return finishRound(round, "tie", endCause);
}

export function headsCollide(round, a, b) {
  if (!a.moved || !b.moved) return false;
  const sameHead = sameCell(a.snake.body[0], b.snake.body[0]);
  const swappedHeads = sameCell(a.snake.body[0], round.b.body[0])
    && sameCell(b.snake.body[0], round.a.body[0]);
  return sameHead || swappedHeads;
}

// Both modes resolve a pair of planned moves together, after they have chosen the landing cells.
export function stepSnakeMovement(round, [moveA, moveB], random, wallRespawn = false) {
  const a = applySnakeMove(round.a, moveA, round.apple);
  const b = applySnakeMove(round.b, moveB, round.apple);

  // Check both proposed positions before either team can collect a pickup.
  if (headsCollide(round, a, b)) {
    return finishCrash(round, ["a", "b"], { kind: "headOn" }, { a: "headOn", b: "headOn" }, { a, b });
  }
  const causes = { a: crashCause(a, b, round.safeArea), b: crashCause(b, a, round.safeArea) };
  const crashed = ["a", "b"].filter(function crashedCB(team) { return causes[team]; });
  if (crashed.length && (!wallRespawn || crashed.some(team => causes[team] !== "wall"))) {
    return finishCrash(round, crashed, { kind: "crash", teams: causes }, causes, { a, b });
  }

  let next = queueWallRespawns({ ...round, a: a.snake, b: b.snake, stepEvents: [] }, round, crashed, { a, b });
  if ((a.ate && !causes.a) || (b.ate && !causes.b)) {
    const team = a.ate && !causes.a ? "a" : "b";
    next.apple = spawnApple(next, random);
    // The amount is what the TV announces: one tile, or three after a triple bite.
    const amount = snakeLength(next[team]) - snakeLength(round[team]);
    next.stepEvents.push({ kind: "eat", team, ...next[team].body[0], amount });
  }

  if (next.box) {
    if (a.moved && !causes.a && sameCell(a.snake.body[0], next.box)) {
      next = openLuckyBox(next, "a", COLUMNS, ROWS, random);
    } else if (b.moved && !causes.b && sameCell(b.snake.body[0], next.box)) {
      next = openLuckyBox(next, "b", COLUMNS, ROWS, random);
    }
  }
  if (!next.apple) next.apple = spawnApple(next, random);
  return next.apple || next.box ? next : { ...timeOutRound(next, "fullBoard"), stepEvents: next.stepEvents };
}

// A Dash takes one extra step this tick.
function movesThisTick(action) {
  return action?.kind === "dash" ? 2 : 1;
}

// Hook moves the loose apple to the cell in front of the caller's head before anyone moves,
// if it is still where the call saw it. Normal movement then eats it.
export function pullHookedApple(round, actions = []) {
  const hook = actions.find(function isHookCB(action) { return action.kind === "hook"; });
  if (!hook || !round.apple || !sameCell(round.apple, hook.apple)) return round;
  return { ...round, apple: hook.to };
}

function shedTail(snake, action) {
  if (action?.kind !== "shed" || snake.body.length <= MIN_LENGTH) return snake;
  return { ...snake, body: snake.body.slice(0, -1) };
}

export function stepRound(round, inputs, random = Math.random, { actions = [], crates = true, wallRespawn = false } = {}) {
  if (round.outcome) return round;
  const aAction = actions.find(function teamACB(action) { return action.team === "a"; });
  const bAction = actions.find(function teamBCB(action) { return action.team === "b"; });
  const aMoves = movesThisTick(aAction);
  const bMoves = movesThisTick(bAction);
  // Trim both tails before either team's movement or collisions are evaluated.
  const pulled = pullHookedApple(round, actions);
  let next = { ...pulled, a: shedTail(round.a, aAction), b: shedTail(round.b, bAction) };
  const events = [];
  // Each substep checks both snakes together, including when a Dash overtakes a stationary rival.
  for (let step = 0; step < Math.max(1, aMoves, bMoves) && !next.outcome; step += 1) {
    const headingA = step < aMoves ? combineSticks(inputs[0], inputs[1], next.a.heading) : null;
    const headingB = step < bMoves ? combineSticks(inputs[2], inputs[3], next.b.heading) : null;
    next = stepSnakeMovement(next, [nextSnakeMove(next.a, headingA), nextSnakeMove(next.b, headingB)], random, wallRespawn);
    events.push(...next.stepEvents);
  }
  const stepped = { ...next, stepEvents: events };
  if (crates) return placeWaitingSnakes(advanceLuckyBox(stepped, COLUMNS, ROWS, random));
  return wallRespawn ? placeWaitingSnakes({ ...stepped, a: thaw(stepped.a), b: thaw(stepped.b) }) : stepped;
}
