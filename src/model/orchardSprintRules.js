// Game model rules for Orchard Sprint (#83): the first team to eat five apples wins, and a crash sends a snake back to its start.
import { COLUMNS, ROWS, TEAM_A_START_X, TEAM_B_START_X, combineSticks, directions, nextSnakeMove } from "./doubleSnakeRules.js";
import { freeCells, hasCell, pickCell, sameCell, spawnBox } from "./luckyBoxRules.js";
import { orchardSprintActions } from "./orchardSprintActions.js";

export const WINNING_PICKUPS = 5;
// A respawned snake waits three ticks (about a second) before it moves again: that wait is what a crash costs.
export const RESPAWN_TICKS = 3;
// The opt-in crate pilot drops one crate per round, 40 ticks (about 14 seconds) in, once the race has started.
export const CRATE_TICK = 40;
// The refill event's kind is also the name of its sound cue (#271).
export const CRATE_REFILL = "orchard-crate-refill";
const START_ROW = 6;
const START_LENGTH = 3;
const TEAMS = ["a", "b"];

function otherTeam(team) {
  return team === "a" ? "b" : "a";
}

// A starting body: the head at headX and the tail toward the team's own wall, like Double Snake.
function bodyAt(team, headX, row) {
  const back = team === "a" ? -1 : 1;
  const body = [];
  for (let index = 0; index < START_LENGTH; index += 1) body.push({ x: headX + back * index, y: row });
  return body;
}

function startHeading(team) {
  return team === "a" ? "right" : "left";
}

function onBoard({ x, y }) {
  return x >= 0 && x < COLUMNS && y >= 0 && y < ROWS;
}

// Rows to try for a respawn: the start row first, then the rows above and below it, nearest first.
function rowsByDistance() {
  const rows = [START_ROW];
  for (let distance = 1; distance < ROWS; distance += 1) {
    if (START_ROW - distance >= 0) rows.push(START_ROW - distance);
    if (START_ROW + distance < ROWS) rows.push(START_ROW + distance);
  }
  return rows;
}

// The team's starting cells, or the nearest row where none of them is taken, so a respawn never lands on the
// other snake or on the apple. The cell in front of the head must be free too, so the snake doesn't crash at once.
export function safeSpawn(team, blocked) {
  const headX = team === "a" ? TEAM_A_START_X : TEAM_B_START_X;
  const step = directions[startHeading(team)];
  for (const row of rowsByDistance()) {
    const body = bodyAt(team, headX, row);
    const ahead = { x: headX + step.x, y: row };
    const cells = [...body, ahead];
    if (!cells.some(function takenCB(cell) { return hasCell(blocked, cell); })) return body;
  }
  return bodyAt(team, headX, START_ROW);
}

// The crash tick itself uses one count, leaving RESPAWN_TICKS complete ticks of waiting.
function respawn(team, blocked) {
  return { heading: startHeading(team), body: safeSpawn(team, blocked), frozenTicks: RESPAWN_TICKS + 1 };
}

function spawnApple(round, random, wet) {
  const open = freeCells(round, COLUMNS, ROWS, [round.box]);
  if (!wet) return pickCell(open, random);
  const middle = open.filter(function inCentreCB({ x }) {
    return Math.abs(x + 0.5 - COLUMNS / 2) < 1;
  });
  return pickCell(middle.length ? middle : open, random);
}

export function createOrchardRound(score = { a: 0, b: 0 }, random = Math.random, { weather } = {}) {
  const a = { heading: "right", body: bodyAt("a", TEAM_A_START_X, START_ROW) };
  const b = { heading: "left", body: bodyAt("b", TEAM_B_START_X, START_ROW) };
  return {
    a, b, score,
    apple: spawnApple({ a, b }, random, weather?.wet),
    pickups: { a: 0, b: 0 },
    // The actions each team has used, so a crate knows which slot it can refill.
    spent: { a: [], b: [] },
    outcome: null,
    endCause: null,
    stepEvents: [],
  };
}

// One step for one snake. Eating grows the snake by one cell, as in Double Snake; the pickup is counted separately.
function moveSnake(snake, heading, apple) {
  const move = nextSnakeMove(snake, heading);
  if (!move) return { snake, ate: false, moved: false };
  const { head } = move;
  const ate = Boolean(apple && sameCell(head, apple));
  const body = [head, ...snake.body];
  if (!ate) body.pop();
  return { snake: { ...snake, heading, body }, ate, moved: true };
}

// True when this move ends on a wall, the snake's own body or the other snake.
function crashes(move, rival) {
  if (!move.moved) return false;
  const [head, ...body] = move.snake.body;
  return !onBoard(head) || hasCell(body, head) || hasCell(rival.snake.body, head);
}

function finishRound(round, outcome, endCause) {
  return {
    ...round,
    outcome,
    endCause,
    score: {
      a: round.score.a + Number(outcome === "a"),
      b: round.score.b + Number(outcome === "b"),
    },
  };
}

// The higher apple count wins when the clock runs out. Snake length doesn't matter in this mode.
// Nothing moves on the timeout tick, so the last tick's events are cleared instead of playing twice.
export function timeOutOrchardRound(round) {
  if (round.outcome) return round;
  const { pickups } = round;
  const endCause = { kind: "orchardTimeout", pickups };
  const stopped = { ...round, stepEvents: [] };
  if (pickups.a > pickups.b) return finishRound(stopped, "a", endCause);
  if (pickups.b > pickups.a) return finishRound(stopped, "b", endCause);
  return finishRound(stopped, "tie", endCause);
}

// One substep for both snakes at once. moving says which teams take this substep.
function moveRound(round, inputs, random, moving, wet) {
  const headings = {
    a: moving.a ? combineSticks(inputs[0], inputs[1], round.a.heading) : null,
    b: moving.b ? combineSticks(inputs[2], inputs[3], round.b.heading) : null,
  };
  const moves = {
    a: moveSnake(round.a, headings.a, round.apple),
    b: moveSnake(round.b, headings.b, round.apple),
  };

  // Check both proposed positions before either team can collect the apple.
  const sameHead = sameCell(moves.a.snake.body[0], moves.b.snake.body[0]);
  const swappedHeads = sameCell(moves.a.snake.body[0], round.b.body[0]) && sameCell(moves.b.snake.body[0], round.a.body[0]);
  const headOn = moves.a.moved && moves.b.moved && (sameHead || swappedHeads);
  const crashed = TEAMS.filter(function crashedCB(team) {
    return headOn || crashes(moves[team], moves[otherTeam(team)]);
  });

  const next = { ...round, a: moves.a.snake, b: moves.b.snake, pickups: { ...round.pickups }, stepEvents: [] };
  // A crash never scores: the crashed snake goes back to its start and the apple stays where it is.
  // Its team also loses the apples it had this round (#428), so a crash costs progress towards the goal.
  // Put each crashed snake back where it was first, so a second respawn can't land on its crashed move.
  for (const team of crashed) {
    next.stepEvents.push({ kind: "crash", team, ...round[team].body[0] });
    next[team] = round[team];
  }
  for (const team of crashed) {
    const rival = otherTeam(team);
    const blocked = [...next[rival].body, round.apple, round.box].filter(Boolean);
    next[team] = respawn(team, blocked);
    next.pickups[team] = 0;
  }

  const opener = TEAMS.find(function onCrateCB(team) {
    return round.box && moves[team].moved && !crashed.includes(team) && sameCell(next[team].body[0], round.box);
  });
  if (opener) Object.assign(next, openCrate(next, opener));

  const eater = TEAMS.find(function ateCB(team) { return moves[team].ate && !crashed.includes(team); });
  if (eater) {
    // Count from next.pickups, which already has the crashed team's apples reset.
    next.pickups[eater] += 1;
    next.stepEvents.push({ kind: "eat", team: eater, ...next[eater].body[0] });
    if (next.pickups[eater] >= WINNING_PICKUPS) {
      return finishRound(next, eater, { kind: "orchardFive", pickups: next.pickups });
    }
    next.apple = spawnApple(next, random, wet);
  }
  return next;
}

// The first spent slot in the order the buttons are shown, or -1 when both actions are still ready.
function firstSpentSlot(spent) {
  return orchardSprintActions.findIndex(function isSpentCB(action) { return spent.includes(action.id); });
}

// A crate restores one charge to a spent slot and then disappears. A team with both actions ready
// leaves it on the board for later. A crash on the crate never opens it.
// The "refill" outcome lets the TV announce it with the same crate notice and opening burst as a Lucky Box.
function openCrate(round, team) {
  const slot = firstSpentSlot(round.spent[team]);
  if (slot === -1) return {};
  const { id, label } = orchardSprintActions[slot];
  const stillSpent = round.spent[team].filter(function otherActionCB(actionId) { return actionId !== id; });
  return {
    box: null,
    spent: { ...round.spent, [team]: stillSpent },
    stepEvents: [...round.stepEvents, { kind: CRATE_REFILL, outcome: "refill", team, slot, actionId: id, label, ...round.box }],
  };
}

function placeCrate(round, tick, random) {
  if (round.crateDropped || tick < CRATE_TICK) return round;
  const box = spawnBox(round, COLUMNS, ROWS, random);
  return box ? { ...round, box, crateDropped: true } : round;
}

function recordSpent(round, actions) {
  if (!actions.length) return round;
  const spent = { a: [...round.spent.a], b: [...round.spent.b] };
  for (const { team, actionId } of actions) spent[team].push(actionId);
  return { ...round, spent };
}

// A respawned snake counts down once per game tick, even on a tick with two substeps.
function thaw(snake) {
  if (!snake.frozenTicks) return snake;
  return { ...snake, frozenTicks: snake.frozenTicks - 1 };
}

// Reel apple moves the apple to the cell in front of the caller's head before anyone moves, if it is still where the call saw it.
function reelApple(round, actions) {
  const reel = actions.find(function isReelCB(action) { return action.kind === "orchard-reel"; });
  if (!reel || !round.apple || !sameCell(round.apple, reel.apple)) return round;
  return { ...round, apple: reel.to };
}

function sprints(actions, team) {
  return actions.some(function isSprintCB(action) { return action.kind === "orchard-sprint" && action.team === team; });
}

// crates turns on the Lucky Box pilot. tick is the game tick, which decides when the crate drops.
export function stepOrchardRound(round, inputs, random = Math.random, actions = [], { crates = false, tick = 0, weather } = {}) {
  if (round.outcome) return round;
  const steps = { a: 1 + Number(sprints(actions, "a")), b: 1 + Number(sprints(actions, "b")) };
  let next = reelApple(recordSpent(round, actions), actions);
  const events = [];
  // A Sprint takes a second substep. Each substep checks both snakes for apples and crashes.
  for (let step = 0; step < Math.max(steps.a, steps.b) && !next.outcome; step += 1) {
    next = moveRound(next, inputs, random, { a: step < steps.a, b: step < steps.b }, weather?.wet);
    events.push(...next.stepEvents);
  }
  if (next.outcome) return { ...next, stepEvents: events };
  next = { ...next, a: thaw(next.a), b: thaw(next.b), stepEvents: events };
  if (!crates) return next;
  // Each opened crate becomes a grant, which the shared action state uses to refill that slot.
  const actionGrants = events
    .filter(function isRefillCB(event) { return event.kind === CRATE_REFILL; })
    .map(function grantCB({ team, slot }) { return { team, slot }; });
  return { ...placeCrate(next, tick, random), actionGrants };
}
