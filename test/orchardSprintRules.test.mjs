// Rules regressions for Orchard Sprint (#83): pickups, crash resets (#428), the five-apple win and the timeout.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, ROWS, START_ROW, TEAM_A_START_X, TEAM_B_START_X } from "../src/model/doubleSnakeRules.js";
import { hasCell } from "../src/model/luckyBoxRules.js";
import {
  RESPAWN_TICKS, WINNING_PICKUPS, createOrchardRound, stepOrchardRound, timeOutOrchardRound,
} from "../src/model/orchardSprintRules.js";
import { DOUBLE_SNAKE, ORCHARD_SPRINT, ORCHARD_SPRINT_CRATES, getRoundMode } from "../src/model/roundModes.js";

const random = () => 0;
const right = ["right", "right", null, null];
const idle = [null, null, null, null];

function setup(changes = {}) {
  return { ...createOrchardRound(undefined, random), apple: { x: 0, y: 0 }, ...changes };
}

function snake(heading, body, extra = {}) {
  return { heading, body, ...extra };
}

test("a pickup counts apart from length and spawns the next apple", () => {
  const round = setup({ apple: { x: TEAM_A_START_X + 1, y: START_ROW } });
  const next = stepOrchardRound(round, right, random);
  assert.deepEqual(next.pickups, { a: 1, b: 0 });
  assert.equal(next.a.body.length, 4);
  assert.notDeepEqual(next.apple, round.apple);
  assert.deepEqual(next.stepEvents.map(({ kind, team }) => [kind, team]), [["eat", "a"]]);
  assert.equal(next.outcome, null);
});

test("clear and rainy Orchard Sprint use different apple placements at the same pace", () => {
  const mode = getRoundMode(ORCHARD_SPRINT);
  const centre = COLUMNS / 2;
  const clear = { wet: false };
  const rain = { wet: true };
  assert.deepEqual(mode.setup(undefined, random, { weather: clear }).apple, { x: 0, y: 0 });
  assert.deepEqual(mode.setup(undefined, random, { weather: rain }).apple, { x: centre - 1, y: 0 });
  assert.deepEqual(mode.setup(undefined, () => 0.99, { weather: rain }).apple, { x: centre, y: ROWS - 1 });

  const round = setup({ apple: { x: TEAM_A_START_X + 1, y: START_ROW } });
  const dryStep = mode.step(round, { inputs: right, random, weather: clear });
  const wetStep = mode.step(round, { inputs: right, random, weather: rain });
  assert.equal(mode.tickMs, 400);
  assert.deepEqual(wetStep.a.body[0], { x: round.a.body[0].x + 1, y: START_ROW });
  assert.deepEqual(wetStep, { ...dryStep, apple: { x: centre - 1, y: 0 } });
  assert.deepEqual(dryStep.apple, { x: 0, y: 0 });
});

test("in rain, a new apple skips occupied centre cells and falls back when both columns are full", () => {
  const centre = COLUMNS / 2;
  const firstApple = { x: TEAM_A_START_X + 1, y: START_ROW };
  const mode = getRoundMode(ORCHARD_SPRINT);
  const settings = { inputs: right, random, weather: { wet: true } };
  const partlyBlocked = setup({
    apple: firstApple,
    b: snake("up", [{ x: centre - 1, y: 0 }, { x: centre - 1, y: 1 }, { x: centre - 1, y: 2 }]),
  });
  assert.deepEqual(mode.step(partlyBlocked, settings).apple, { x: centre, y: 0 });

  const centreCells = Array.from({ length: ROWS }, (_, y) => {
    const row = [{ x: centre - 1, y }, { x: centre, y }];
    return y % 2 === 0 ? row : row.reverse();
  }).flat();
  const full = setup({ apple: firstApple, b: snake("left", centreCells) });
  const next = mode.step(full, settings);
  assert.deepEqual(next.apple, { x: 0, y: 0 });
  assert.equal(next.pickups.a, 1);
});

test("rain favours the centre in the crate pilot without spawning an apple on the crate", () => {
  const mode = getRoundMode(ORCHARD_SPRINT_CRATES);
  const weather = { wet: true };
  const round = mode.setup(undefined, random, { weather });
  const centre = COLUMNS / 2;
  assert.deepEqual(mode.weather, ["wet"]);
  assert.deepEqual(round.apple, { x: centre - 1, y: 0 });
  assert.deepEqual(mode.setup(undefined, random).apple, { x: 0, y: 0 });
  const next = mode.step({ ...round, box: { x: centre - 1, y: 0 },
    apple: { x: TEAM_A_START_X + 1, y: START_ROW } }, { inputs: right, random, weather });
  assert.deepEqual(next.apple, { x: centre, y: 0 });
});

test("a solo crash resets that snake to its start, clears only its apples and keeps the match wins", () => {
  const b = snake("left", [{ x: 12, y: 3 }, { x: 13, y: 3 }, { x: 14, y: 3 }]);
  const a = snake("up", [{ x: 9, y: 0 }, { x: 9, y: 1 }, { x: 9, y: 2 }]);
  const round = setup({ a, b, pickups: { a: 2, b: 3 }, score: { a: 1, b: 2 }, apple: { x: 12, y: 7 } });
  const next = stepOrchardRound(round, ["up", "up", null, null], random);
  assert.equal(next.outcome, null);
  assert.deepEqual(next.pickups, { a: 0, b: 3 });
  assert.deepEqual(next.score, { a: 1, b: 2 });
  assert.deepEqual(next.apple, round.apple);
  assert.deepEqual(next.a.body[0], { x: TEAM_A_START_X, y: START_ROW });
  assert.equal(next.a.heading, "right");
  assert.deepEqual(next.b.body[0], { x: 12, y: 3 });
  assert.deepEqual(next.stepEvents.map(({ kind, team }) => [kind, team]), [["crash", "a"]]);
});

test("a respawned snake waits a few ticks before it moves again", () => {
  const a = snake("up", [{ x: 9, y: 0 }, { x: 9, y: 1 }, { x: 9, y: 2 }]);
  let round = stepOrchardRound(setup({ a }), ["up", "up", null, null], random);
  const start = round.a.body[0];
  for (let tick = 0; tick < RESPAWN_TICKS; tick += 1) {
    round = stepOrchardRound(round, right, random);
    assert.deepEqual(round.a.body[0], start);
  }
  round = stepOrchardRound(round, right, random);
  assert.deepEqual(round.a.body[0], { x: start.x + 1, y: start.y });
});

test("a respawn never lands on the other snake or the apple", () => {
  // Team B lies across Team A's starting row, so Team A comes back one row away.
  const b = snake("left", [2, 3, 4, 5, 6].map(x => ({ x, y: START_ROW })));
  const a = snake("up", [{ x: 9, y: 0 }, { x: 9, y: 1 }, { x: 9, y: 2 }]);
  const round = setup({ a, b, apple: { x: TEAM_A_START_X, y: START_ROW - 1 } });
  const next = stepOrchardRound(round, ["up", "up", "left", "left"], random);
  assert.equal(next.stepEvents[0].kind, "crash");
  for (const cell of next.a.body) {
    assert.equal(hasCell(next.b.body, cell), false);
    assert.notDeepEqual(cell, next.apple);
  }
  assert.deepEqual(next.a.body[0], { x: TEAM_A_START_X, y: START_ROW + 1 });
});

test("simultaneous crashes reset both snakes and both apple counts without a winner", () => {
  const a = snake("right", [{ x: 10, y: 2 }, { x: 9, y: 2 }, { x: 8, y: 2 }]);
  const b = snake("left", [{ x: 12, y: 2 }, { x: 13, y: 2 }, { x: 14, y: 2 }]);
  const round = setup({ a, b, pickups: { a: 4, b: 4 }, score: { a: 1, b: 1 } });
  const next = stepOrchardRound(round, ["right", "right", "left", "left"], random);
  assert.equal(next.outcome, null);
  assert.deepEqual(next.pickups, { a: 0, b: 0 });
  assert.deepEqual(next.score, { a: 1, b: 1 });
  assert.deepEqual(next.a.body[0], { x: TEAM_A_START_X, y: START_ROW });
  assert.deepEqual(next.b.body[0], { x: TEAM_B_START_X, y: START_ROW });
  assert.deepEqual(next.stepEvents.map(({ kind, team }) => [kind, team]), [["crash", "a"], ["crash", "b"]]);
});

test("a surviving snake still counts an apple it eats on the other team's crash step", () => {
  const a = snake("up", [{ x: 9, y: 0 }, { x: 9, y: 1 }, { x: 9, y: 2 }]);
  const b = snake("left", [{ x: 12, y: 3 }, { x: 13, y: 3 }, { x: 14, y: 3 }]);
  const round = setup({ a, b, pickups: { a: 3, b: 1 }, apple: { x: 11, y: 3 } });
  const next = stepOrchardRound(round, ["up", "up", "left", "left"], random);
  assert.equal(next.outcome, null);
  assert.deepEqual(next.pickups, { a: 0, b: 2 });
  assert.deepEqual(next.stepEvents.map(({ kind, team }) => [kind, team]), [["crash", "a"], ["eat", "b"]]);
});

test("the fifth apple on the other team's crash step wins with the reset count", () => {
  const a = snake("up", [{ x: 9, y: 0 }, { x: 9, y: 1 }, { x: 9, y: 2 }]);
  const b = snake("left", [{ x: 12, y: 3 }, { x: 13, y: 3 }, { x: 14, y: 3 }]);
  const round = setup({ a, b, pickups: { a: 4, b: WINNING_PICKUPS - 1 }, apple: { x: 11, y: 3 } });
  const next = stepOrchardRound(round, ["up", "up", "left", "left"], random);
  assert.equal(next.outcome, "b");
  assert.deepEqual(next.endCause, { kind: "orchardFive", pickups: { a: 0, b: 5 } });
});

test("the timeout compares the apple counts left after a crash", () => {
  const a = snake("up", [{ x: 9, y: 0 }, { x: 9, y: 1 }, { x: 9, y: 2 }]);
  const crashed = stepOrchardRound(setup({ a, pickups: { a: 3, b: 1 } }), ["up", "up", null, null], random);
  const ended = timeOutOrchardRound(crashed);
  assert.equal(ended.outcome, "b");
  assert.deepEqual(ended.endCause, { kind: "orchardTimeout", pickups: { a: 0, b: 1 } });
});

test("the fifth apple wins the round and one match point", () => {
  const round = setup({ apple: { x: TEAM_A_START_X + 1, y: START_ROW }, pickups: { a: WINNING_PICKUPS - 1, b: 2 } });
  const next = stepOrchardRound(round, right, random);
  assert.equal(next.outcome, "a");
  assert.deepEqual(next.score, { a: 1, b: 0 });
  assert.deepEqual(next.endCause, { kind: "orchardFive", pickups: { a: 5, b: 2 } });
  assert.equal(next.apple, null, "The eaten apple is gone while the board shows the count");
  assert.equal(stepOrchardRound(next, right, random), next);
});

test("the timeout gives the round to the higher apple count, whatever the lengths", () => {
  const longB = snake("left", [11, 12, 13, 14, 15].map(x => ({ x, y: START_ROW })));
  const ahead = timeOutOrchardRound(setup({ b: longB, pickups: { a: 3, b: 1 } }));
  assert.equal(ahead.outcome, "a");
  assert.deepEqual(ahead.endCause, { kind: "orchardTimeout", pickups: { a: 3, b: 1 } });
  const tied = timeOutOrchardRound(setup({ pickups: { a: 2, b: 2 } }));
  assert.equal(tied.outcome, "tie");
  assert.deepEqual(tied.score, { a: 0, b: 0 });
});

test("an idle tick leaves both snakes and the apple in place", () => {
  const round = setup();
  const next = stepOrchardRound(round, idle, random);
  assert.deepEqual(next.a.body, round.a.body);
  assert.deepEqual(next.apple, round.apple);
});

test("Orchard Sprint is registered with its setup, step and timeout, and Double Snake is unchanged", () => {
  const mode = getRoundMode(ORCHARD_SPRINT);
  assert.equal(mode.id, ORCHARD_SPRINT);
  assert.deepEqual(mode.weather, ["wet"]);
  const round = mode.setup(undefined, random);
  assert.deepEqual(round.pickups, { a: 0, b: 0 });
  const next = mode.step({ ...round, apple: { x: TEAM_A_START_X + 1, y: START_ROW } }, { inputs: right, tick: 1, random, actions: [] });
  assert.deepEqual(next.pickups, { a: 1, b: 0 });
  assert.equal(mode.timeout(next).outcome, "a");
  assert.equal(getRoundMode(DOUBLE_SNAKE).setup(undefined, random).pickups, undefined);
});

test("the timeout tick clears the last tick's events so they don't play twice", () => {
  const ate = stepOrchardRound(setup({ apple: { x: TEAM_A_START_X + 1, y: START_ROW } }), right, random);
  assert.equal(ate.stepEvents.length, 1);
  assert.deepEqual(timeOutOrchardRound(ate).stepEvents, []);
});
