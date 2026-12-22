// Rules regressions: deterministic Lucky Box rolls and both normal and wet ticks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRound, START_ROW, stepRound, TEAM_B_START_X, timeOutRound } from "../src/model/doubleSnakeRules.js";
import { weatherStep } from "../src/model/demoWeather.js";
import { snakeLength } from "../src/model/luckyBoxRules.js";
import { CRATE_REFILL, CRATE_TICK, createOrchardRound, stepOrchardRound } from "../src/model/orchardSprintRules.js";
import { ORCHARD_SPRINT_CRATES, getRoundMode } from "../src/model/roundModes.js";
import { grantRoundActions, roundActionSnapshot, startRoundActions } from "../src/model/roundActions.js";

const RIGHT = ["right", "right", null, null];
const IDLE = [null, null, null, null];

function roll(index) {
  return () => (index + 0.1) / 8;
}

function setup() {
  const round = createRound({ a: 0, b: 0 }, roll(0));
  return {
    ...round,
    // Team B gets two extra tail cells, so it has length to swap and steal.
    b: { ...round.b, body: [...round.b.body, { x: TEAM_B_START_X + 3, y: START_ROW }, { x: TEAM_B_START_X + 3, y: START_ROW + 1 }] },
    apple: { x: 0, y: 0 },
    box: { x: 4, y: 4 },
  };
}

test("a growth roll adds three segments as the snake moves and does not trigger apple cues", () => {
  const next = stepRound(setup(), RIGHT, roll(0));
  assert.equal(next.stepEvents[0].outcome, "growth");
  assert.equal(snakeLength(next.a), 6);
  assert.equal(timeOutRound(next).outcome, "a");
  const moved = stepRound(next, RIGHT, roll(0));
  assert.equal(moved.a.body.length, 4);
  assert.equal(snakeLength(moved.a), 6);
  assert.deepEqual(moved.stepEvents, []);
});

test("shrink respects the two-segment minimum", () => {
  const round = setup();
  const next = stepRound(round, RIGHT, roll(1));
  assert.equal(next.stepEvents[0].outcome, "shrink");
  assert.equal(next.stepEvents[0].amount, 1);
  assert.equal(next.a.body.length, 2);
  const minimum = stepRound({ ...round, a: { ...round.a, body: round.a.body.slice(0, 2) } }, RIGHT, roll(1));
  assert.equal(minimum.stepEvents[0].amount, 0);
  assert.equal(minimum.a.body.length, 2);
});

test("a heist transfers length but a snip only removes it", () => {
  const heist = stepRound(setup(), RIGHT, roll(2));
  assert.equal(heist.stepEvents[0].outcome, "steal");
  assert.deepEqual([snakeLength(heist.a), snakeLength(heist.b)], [5, 3]);
  const snip = stepRound(setup(), RIGHT, roll(3));
  assert.equal(snip.stepEvents[0].outcome, "snip");
  assert.deepEqual([snakeLength(snip.a), snakeLength(snip.b)], [3, 3]);
});

test("Team B can open a box and swap lengths, including queued growth", () => {
  const round = setup();
  round.a = { ...round.a, growth: 1 };
  // One cell ahead of Team B, which heads left.
  round.box = { x: TEAM_B_START_X - 1, y: START_ROW };
  const next = stepRound(round, [null, null, "left", "left"], roll(4));
  assert.equal(next.stepEvents[0].outcome, "swap");
  assert.equal(next.stepEvents[0].team, "b");
  assert.deepEqual([snakeLength(next.a), snakeLength(next.b)], [5, 4]);
});

test("triple bite applies to one apple and preserves its eat event", () => {
  const round = setup();
  round.apple = { x: 5, y: 4 };
  const charged = stepRound(round, RIGHT, roll(5));
  assert.equal(charged.stepEvents[0].outcome, "bonusApple");
  const fed = stepRound(charged, RIGHT, roll(0));
  assert.equal(fed.a.bonusApples, 0);
  assert.equal(snakeLength(fed.a), 6);
  assert.deepEqual(fed.stepEvents, [{ kind: "eat", team: "a", x: 5, y: 4, amount: 3 }]);
});

test("a freeze blocks movement for five complete ticks in the rain", () => {
  const inputs = ["right", "right", "up", "up"];
  let round = weatherStep(setup(), inputs, { wet: true }, 1, roll(6));
  assert.equal(round.stepEvents[0].outcome, "freeze");
  assert.equal(round.b.body[0].y, START_ROW - 1);
  assert.equal(round.b.frozenTicks, 5);
  for (let tick = 2; tick <= 6; tick += 1) {
    round = weatherStep(round, [null, null, "up", "up"], { wet: true }, tick, roll(0));
    assert.equal(round.b.body[0].y, START_ROW - 1);
  }
  round = weatherStep(round, [null, null, "up", "up"], { wet: true }, 7, roll(0));
  assert.equal(round.b.body[0].y, START_ROW - 2);
});

test("regular round steps also expire a freeze", () => {
  const up = [null, null, "up", "up"];
  let round = stepRound(setup(), RIGHT, roll(6));
  for (let tick = 0; tick < 5; tick += 1) {
    round = stepRound(round, up, roll(0));
    assert.equal(round.b.body[0].y, START_ROW);
  }
  assert.equal(stepRound(round, up, roll(0)).b.body[0].y, START_ROW - 1);
});

test("a delivery moves the apple to a closer free square", () => {
  const next = stepRound(setup(), RIGHT, roll(7));
  assert.equal(next.stepEvents[0].outcome, "appleDelivery");
  assert.equal(next.stepEvents[0].amount, 1);
  const distance = Math.abs(next.apple.x - 4) + Math.abs(next.apple.y - 4);
  assert.ok(distance >= 2 && distance <= 3);
  assert.ok(![...next.a.body, ...next.b.body].some(cell => cell.x === next.apple.x && cell.y === next.apple.y));
  const round = setup();
  round.apple = { x: 5, y: 4 };
  assert.deepEqual(stepRound(round, RIGHT, roll(7)).apple, round.apple);
});

test("a Dash in rain preserves a crate opening and an apple pickup in order", () => {
  const round = setup();
  round.apple = { x: 5, y: 4 };
  const next = weatherStep(round, RIGHT, { wet: true }, 1, roll(0), [{ kind: "dash", team: "a" }]);
  assert.deepEqual(next.stepEvents.map(event => event.kind), ["luckyGain", "eat"]);
  assert.equal(next.box, null);
  assert.equal(next.boxCooldown, 50);
});

test("a head-on crash at the crate is a tie without a pickup", () => {
  const round = setup();
  round.b = { heading: "left", body: [{ x: 5, y: 4 }, { x: 6, y: 4 }] };
  const next = stepRound(round, ["right", "right", "left", "left"], roll(0));
  assert.equal(next.outcome, "tie");
  assert.deepEqual(next.stepEvents.map(event => event.kind), ["crash", "crash"]);
  assert.deepEqual(next.box, round.box);
});

test("wind cannot blow an apple onto the crate and respawn waits fifty ticks", () => {
  const windy = setup();
  windy.apple = { x: 4, y: 3 };
  const windTick = weatherStep(windy, IDLE, { wind: "down" }, 5, roll(0));
  assert.deepEqual(windTick.apple, windy.apple);

  let round = weatherStep(setup(), RIGHT, null, 1, roll(0));
  for (let tick = 2; tick <= 50; tick += 1) {
    round = weatherStep(round, IDLE, null, tick, roll(0));
    assert.equal(round.box, null);
  }
  round = weatherStep(round, IDLE, null, 51, roll(0));
  assert.ok(round.box);
  assert.ok(![round.apple, ...round.a.body, ...round.b.body].some(cell => cell.x === round.box.x && cell.y === round.box.y));
});

// Orchard Sprint's opt-in crate pilot (#83): one neutral crate that refills a spent action.
const orchardCrates = getRoundMode(ORCHARD_SPRINT_CRATES);
const CRATE_RIGHT = ["right", "right", null, null];

function orchardWithCrate(spent) {
  const round = createOrchardRound(undefined, () => 0.5);
  // The crate sits right in front of Team A, and the apple is out of the way.
  return { ...round, apple: { x: 0, y: 0 }, box: { x: 4, y: 4 }, crateDropped: true, spent };
}

function seededRandom(seed) {
  let value = seed;
  return function nextCB() {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

function playSeed(crates, ticks) {
  const random = seededRandom(7);
  let round = createOrchardRound(undefined, random);
  const boxes = [];
  for (let tick = 1; tick <= ticks; tick += 1) {
    round = stepOrchardRound(round, IDLE, random, [], { crates, tick });
    if (round.box) boxes.push(tick);
  }
  return { round, boxes };
}

test("the same seed drops no crate with the pilot off and one crate after the opening with it on", () => {
  const off = playSeed(false, CRATE_TICK + 5);
  const on = playSeed(true, CRATE_TICK + 5);
  assert.deepEqual(off.boxes, []);
  assert.equal(on.boxes[0], CRATE_TICK);
  assert.deepEqual(off.round.apple, on.round.apple);
  assert.equal(on.round.crateDropped, true);
});

test("a team with both actions ready leaves the crate on the board", () => {
  const round = orchardWithCrate({ a: [], b: [] });
  const next = orchardCrates.step(round, { inputs: CRATE_RIGHT, random: () => 0, actions: [], tick: CRATE_TICK + 1 });
  assert.deepEqual(next.box, { x: 4, y: 4 });
  assert.deepEqual(next.actionGrants, []);
});

test("a crate refills the first spent slot only, never scores and names the returned action", () => {
  const round = orchardWithCrate({ a: ["orchard-reel", "orchard-sprint"], b: [] });
  const next = orchardCrates.step(round, { inputs: CRATE_RIGHT, random: () => 0, actions: [], tick: CRATE_TICK + 1 });
  assert.equal(next.box, null);
  assert.deepEqual(next.pickups, { a: 0, b: 0 });
  assert.deepEqual(next.actionGrants, [{ team: "a", slot: 0 }]);
  assert.deepEqual(next.spent.a, ["orchard-reel"]);
  const refill = next.stepEvents.find(({ kind }) => kind === CRATE_REFILL);
  assert.deepEqual([refill.team, refill.actionId, refill.label], ["a", "orchard-sprint", "Sprint"]);

  // The shared action state gives the slot one charge back and leaves the other slot spent.
  const slots = startRoundActions("round-one", orchardCrates);
  const spentBoth = { ...slots, a: slots.a.map((slot) => ({ ...slot, charges: 0 })) };
  const refilled = grantRoundActions(spentBoth, next.actionGrants);
  const shown = roundActionSnapshot(refilled, CRATE_TICK + 1, []).a;
  assert.deepEqual(shown.map(({ state, charges }) => [state, charges]), [["ready", 1], ["spent", 0]]);

  // No second crate drops later in the round.
  const later = orchardCrates.step(next, { inputs: CRATE_RIGHT, random: () => 0, actions: [], tick: CRATE_TICK + 2 });
  assert.equal(later.box, null);
});

test("a contested crate pickup is a head-on crash and grants nothing", () => {
  const round = {
    ...orchardWithCrate({ a: ["orchard-sprint"], b: ["orchard-sprint"] }),
    b: { heading: "left", body: [{ x: 5, y: 4 }, { x: 6, y: 4 }, { x: 7, y: 4 }] },
  };
  const next = orchardCrates.step(round, { inputs: ["right", "right", "left", "left"], random: () => 0, actions: [], tick: CRATE_TICK + 1 });
  assert.deepEqual(next.box, { x: 4, y: 4 });
  assert.deepEqual(next.actionGrants, []);
  assert.deepEqual(next.stepEvents.map(({ kind }) => kind), ["crash", "crash"]);
});

test("a ready slot is never overwritten by a crate grant", () => {
  const slots = startRoundActions("round-one", orchardCrates);
  assert.equal(grantRoundActions(slots, [{ team: "a", slot: 0 }]), slots);
});
