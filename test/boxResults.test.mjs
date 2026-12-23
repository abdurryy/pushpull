// View tests: the numbers and places a crate's result gets on the board (#692), checked against the real rules.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, ROWS, createRound, stepRound } from "../src/model/doubleSnakeRules.js";
import { snakeLength } from "../src/model/luckyBoxRules.js";
import { badgeSpot, lengthChanges, resultAreas, tailSide } from "../src/views/boxResults.js";
import { OUTCOME_ART } from "../src/views/pickupArt.js";

// In the order the rules roll them (luckyBoxRules.js).
const OUTCOMES = ["growth", "shrink", "steal", "snip", "swap", "bonusApple", "freeze", "appleDelivery"];
const BOX = { x: 8, y: 6 };
const SIDEWAYS = ["left", "left", "left", "left"];

// A row of cells behind a head that looks left.
function body(x, y, length) {
  return Array.from({ length }, function partCB(_, index) { return { x: x + index, y }; });
}

// The team opens the box with this outcome on the next tick. Returns the event and how much each snake really changed.
function open(team, outcome, lengths, changes = {}) {
  const rival = team === "a" ? "b" : "a";
  const start = createRound({ a: 0, b: 0 }, () => 0);
  const round = {
    ...start, box: BOX, apple: { x: 0, y: 0 },
    [team]: { ...start[team], heading: "left", body: body(BOX.x + 1, BOX.y, lengths[0]) },
    [rival]: { ...start[rival], heading: "left", body: body(9, 1, lengths[1]), ...changes },
  };
  const next = stepRound(round, SIDEWAYS, () => (OUTCOMES.indexOf(outcome) + 0.1) / OUTCOMES.length);
  const event = next.stepEvents.find(function isResultCB(candidate) { return candidate.outcome; });
  const real = {};
  for (const id of ["a", "b"]) real[id] = snakeLength(next[id]) - snakeLength(round[id]);
  return { event, real };
}

function shownChange(event, team) {
  return lengthChanges(event).find(function sameTeamCB(change) { return change.team === team; })?.amount ?? 0;
}

const situations = [
  ["long snakes", [6, 5], {}],
  ["one tile to lose", [3, 3], {}],
  ["minimum length", [2, 2], {}],
  ["equal lengths", [4, 4], {}],
];

for (const team of ["a", "b"]) {
  for (const [name, lengths, changes] of situations) {
    test(`Team ${team.toUpperCase()}, ${name}: the board shows exactly how the lengths changed`, function () {
      for (const outcome of OUTCOMES) {
        const { event, real } = open(team, outcome, lengths, changes);
        assert.equal(event.outcome, outcome);
        assert.equal(event.team, team);
        for (const id of ["a", "b"]) assert.equal(shownChange(event, id), real[id], outcome + " for team " + id);
        assert.ok(lengthChanges(event).every(change => change.amount !== 0), "No +0 or −0");
      }
    });
  }
}

// A rival that waits to come back has no body. It returns on the same tick, and that isn't a result of the box.
for (const team of ["a", "b"]) {
  test(`Team ${team.toUpperCase()}, a waiting rival: only the collector's own change shows`, function () {
    const rival = team === "a" ? "b" : "a";
    for (const outcome of OUTCOMES) {
      const { event, real } = open(team, outcome, [4, 0], { waitingForSpawn: true });
      assert.equal(shownChange(event, team), real[team], outcome);
      assert.equal(shownChange(event, rival), 0, outcome);
    }
  });
}

test("every outcome has its own picture", function () {
  const pictures = OUTCOMES.map(outcome => JSON.stringify(OUTCOME_ART[outcome]));
  assert.ok(pictures.every(Boolean));
  assert.equal(new Set(pictures).size, OUTCOMES.length);
});

test("an eaten apple shows its real growth, and other events show no length", function () {
  assert.deepEqual(lengthChanges({ kind: "eat", team: "b", amount: 3 }), [{ team: "b", amount: 3 }]);
  assert.deepEqual(lengthChanges({ kind: "orchard-crate-refill", outcome: "refill", team: "a" }), []);
});

function board(snakes, others = {}) {
  return { columns: COLUMNS, rows: ROWS, snakes, apples: [], checkpoints: [], ...others };
}

test("the badge stays inside the board for a crate on any cell", function () {
  const snakes = [{ team: "a", heading: "right", body: [{ x: 3, y: 4 }] }, { team: "b", heading: "left", body: [{ x: 12, y: 4 }] }];
  for (let x = 0; x < COLUMNS; x += 1) {
    for (let y = 0; y < ROWS; y += 1) {
      const spot = badgeSpot(board(snakes), { x, y });
      assert.ok(spot.x >= 0.3 && spot.x <= COLUMNS - 1.3 && spot.y >= 0.3 && spot.y <= ROWS - 1.3, x + "," + y);
    }
  }
});

test("the badge keeps off the heads, bodies and apples around the crate", function () {
  const crate = { x: 7, y: 4 };
  const opener = { team: "a", heading: "right", body: [{ x: 7, y: 4 }, { x: 6, y: 4 }, { x: 5, y: 4 }] };
  const rival = { team: "b", heading: "left", body: [{ x: 8, y: 2 }, { x: 9, y: 2 }, { x: 10, y: 2 }] };
  const apple = { x: 7, y: 6 };
  const spot = badgeSpot(board([opener, rival], { apples: [apple] }), crate);
  for (const cell of [...opener.body, ...rival.body, apple]) {
    assert.ok(Math.hypot(cell.x - spot.x, cell.y - spot.y) >= 1.2, JSON.stringify({ spot, cell }));
  }
});

test("a number stands on the free side of the tail, also where the tail is a few moves later", function () {
  const snake = { team: "a", heading: "right", body: [6, 5, 4, 3].map(x => ({ x, y: 4 })) };
  // A neighbour lies along the whole snake above it, and an apple waits below the place the tail moves to.
  const rival = { team: "b", heading: "left", body: [3, 4, 5, 6].map(x => ({ x, y: 3 })) };
  const side = tailSide(board([snake, rival], { apples: [{ x: 6, y: 5 }] }), "a", { distance: 1, radius: 0.4 });
  assert.deepEqual(side, { x: -1, y: 0 });
});

test("the players' faces get told to avoid the badge and every number, and no number when nothing changed", function () {
  const frame = { cell: 100 };
  const snakes = [{ team: "a", points: [{ x: 650, y: 450 }, { x: 550, y: 450 }] }, { team: "b", points: [{ x: 850, y: 250 }, { x: 950, y: 250 }] }];
  const heist = { outcome: "steal", team: "a", amount: 2, spot: { x: 7, y: 2 }, sides: { a: { x: 0, y: 1 }, b: { x: 0, y: -1 } } };
  const places = resultAreas(frame, heist, snakes).map(function pointCB({ point }) { return point; });
  assert.deepEqual(places, [{ x: 750, y: 250 }, { x: 950, y: 150 }, { x: 550, y: 550 }]);
  assert.equal(resultAreas(frame, { ...heist, amount: 0 }, snakes).length, 1);
});
