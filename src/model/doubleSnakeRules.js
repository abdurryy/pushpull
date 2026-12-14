// Game model rules: each tick returns a new board from the same pair of team inputs.
import { advanceLuckyBox, freeCells, hasCell, MIN_LENGTH, openLuckyBox, pickCell, sameCell, snakeLength } from "./luckyBoxRules.js";

// 24 × 12 is about 2:1, the shape of the space under the TV's score bar (#369).
export const COLUMNS = 24;
export const ROWS = 12;
// The snakes start mirrored: each head is the same number of cells from its own side wall.
export const TEAM_A_START_X = 4;
export const TEAM_B_START_X = COLUMNS - 1 - TEAM_A_START_X;
// One step every 350 ms: both teammates must agree on each turn, so a team needs time to react (#369).
export const TICK_MS = 350;
export const ROUND_SECONDS = 60;

export const directions = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function combineSticks(first, second, heading) {
  if (!Object.hasOwn(directions, first)) return Object.hasOwn(directions, second) ? second : null;
  if (!Object.hasOwn(directions, second) || first === second) return first;
  const a = directions[first];
  const b = directions[second];
  if (a.x + b.x === 0 && a.y + b.y === 0) return null;
  if (heading === second) return second;
  return first;
}

function spawnApple(round, random) {
  const open = freeCells(round, COLUMNS, ROWS, [round.box]);
  const area = round.safeArea;
  return pickCell(area ? open.filter(function safeCB(cell) { return !outside(cell, area); }) : open, random);
}

export function startingSnakes() {
  const a = { heading: "right", body: [{ x: TEAM_A_START_X, y: 6 }, { x: TEAM_A_START_X - 1, y: 6 }, { x: TEAM_A_START_X - 2, y: 6 }] };
  const b = { heading: "left", body: [{ x: TEAM_B_START_X, y: 6 }, { x: TEAM_B_START_X + 1, y: 6 }, { x: TEAM_B_START_X + 2, y: 6 }] };
  return { a, b };
}

export function createRound(score = { a: 0, b: 0 }, random = Math.random, { crates = true } = {}) {
  const { a, b } = startingSnakes();
  const round = { a, b, score, apple: spawnApple({ a, b }, random), outcome: null, endCause: null, stepEvents: [] };
  return crates ? advanceLuckyBox(round, COLUMNS, ROWS, random) : round;
}

export function nextSnakeMove(snake, heading) {
  if (!Object.hasOwn(directions, heading) || snake.frozenTicks) return null;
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

function finishCrash(round, crashed, endCause) {
  let outcome = "tie";
  if (crashed.length === 1) outcome = crashed[0] === "a" ? "b" : "a";
  return {
    ...finishRound(round, outcome, endCause),
    stepEvents: crashed.map(function crashEventCB(team) {
      return { kind: "crash", team, ...round[team].body[0] };
    }),
  };
}

// The longer snake wins when the clock runs out, or when the board has no free cell left ("fullBoard").
export function timeOutRound(round, kind = "timeout") {
  if (round.outcome) return round;
  const lengths = { a: snakeLength(round.a), b: snakeLength(round.b) };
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
export function stepSnakeMovement(round, [moveA, moveB], random) {
  const a = applySnakeMove(round.a, moveA, round.apple);
  const b = applySnakeMove(round.b, moveB, round.apple);

  // Check both proposed positions before either team can collect a pickup.
  if (headsCollide(round, a, b)) return finishCrash(round, ["a", "b"], { kind: "headOn" });
  const causes = { a: crashCause(a, b, round.safeArea), b: crashCause(b, a, round.safeArea) };
  const crashed = ["a", "b"].filter(function crashedCB(team) { return causes[team]; });
  if (crashed.length) return finishCrash(round, crashed, { kind: "crash", teams: causes });

  let next = { ...round, a: a.snake, b: b.snake, stepEvents: [] };
  if (a.ate || b.ate) {
    const team = a.ate ? "a" : "b";
    next.apple = spawnApple(next, random);
    next.stepEvents.push({ kind: "eat", team, ...next[team].body[0] });
  }

  if (next.box) {
    if (a.moved && sameCell(a.snake.body[0], next.box)) {
      next = openLuckyBox(next, "a", COLUMNS, ROWS, random);
    } else if (b.moved && sameCell(b.snake.body[0], next.box)) {
      next = openLuckyBox(next, "b", COLUMNS, ROWS, random);
    }
  }
  if (!next.apple) next.apple = spawnApple(next, random);
  return next.apple || next.box ? next : { ...timeOutRound(next, "fullBoard"), stepEvents: next.stepEvents };
}

function movesThisTick(action, slide) {
  if (action?.kind === "hold") return 0;
  const normalSteps = slide ? 2 : 1;
  return normalSteps + Number(action?.kind === "dash");
}

function shedTail(snake, action) {
  if (action?.kind !== "shed" || snake.body.length <= MIN_LENGTH) return snake;
  return { ...snake, body: snake.body.slice(0, -1) };
}

function keepPings(round, actions, tick) {
  if (!actions.length && !round.pings?.length) return round;
  const pings = (round.pings ?? []).filter(function visibleCB(ping) { return ping.untilTick > tick; });
  for (const { kind, team, direction, cells } of actions) {
    if (kind === "ping") pings.push({ team, direction, cells, untilTick: tick + 2 });
  }
  return { ...round, pings };
}

export function stepRound(round, inputs, random = Math.random, { slide = false, actions = [], tick = 0, crates = true } = {}) {
  if (round.outcome) return round;
  const aAction = actions.find(function teamACB(action) { return action.team === "a"; });
  const bAction = actions.find(function teamBCB(action) { return action.team === "b"; });
  const aMoves = movesThisTick(aAction, slide);
  const bMoves = movesThisTick(bAction, slide);
  // Trim both tails before either team's movement or collisions are evaluated.
  let next = { ...round, a: shedTail(round.a, aAction), b: shedTail(round.b, bAction) };
  const events = [];
  // Each substep checks both snakes together, including when a Dash overtakes a stationary rival.
  for (let step = 0; step < Math.max(1, aMoves, bMoves) && !next.outcome; step += 1) {
    const headingA = step < aMoves ? combineSticks(inputs[0], inputs[1], next.a.heading) : null;
    const headingB = step < bMoves ? combineSticks(inputs[2], inputs[3], next.b.heading) : null;
    next = stepSnakeMovement(next, [nextSnakeMove(next.a, headingA), nextSnakeMove(next.b, headingB)], random);
    events.push(...next.stepEvents);
  }
  if (!crates) return keepPings({ ...next, stepEvents: events }, actions, tick);
  next = advanceLuckyBox({ ...next, stepEvents: events }, COLUMNS, ROWS, random);
  return keepPings(next, actions, tick);
}
