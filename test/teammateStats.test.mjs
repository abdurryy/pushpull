// Model tests: what counts for each player during a round (#680), on boards from the real modes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createCheckpointRound, stepCheckpointRound } from "../src/model/checkpointChaseRules.js";
import { combineSticks } from "../src/model/doubleSnakeRules.js";
import { createHotAppleRound, stepHotAppleRound } from "../src/model/hotAppleRules.js";
import { DOUBLE_SNAKE, getRoundMode } from "../src/model/roundModes.js";
import { REACH } from "../src/model/teamAbilities.js";
import { PLAYER_COUNTS, countScores, playerCounts, startTeammateStats, teammateStats } from "../src/model/teammateStats.js";
import { startTeamwork, teamworkEvents } from "../src/model/teamworkEvents.js";

const SEATS = { a: ["s1:ada", "s2:max"], b: ["s3:bo", "s4:kim"] };

function snakeAt(x, y, heading = "right") {
  return { heading, body: [{ x, y }, { x: x - 1, y }] };
}

const STILL = { a: snakeAt(3, 4), b: snakeAt(9, 1), stepEvents: [] };

// Plays Team A's sticks one tick at a time. Each tick can say more, such as { round, before, taps, seconds }.
function play(ticks, stats = startTeammateStats()) {
  let teamwork = startTeamwork();
  for (const { a, round = STILL, before = STILL, taps = [], seconds = 40 } of ticks) {
    const inputs = { a, b: [null, null] };
    const { state } = teamworkEvents(teamwork, inputs, round, combineSticks, seconds);
    stats = teammateStats(stats, { seats: SEATS, inputs, taps, before, round, seconds, teamwork, nextTeamwork: state });
    teamwork = state;
  }
  return playerCounts(stats);
}

// Only the counts that aren't zero, so a test can say everything that happened to a player.
function counted(player) {
  return Object.fromEntries(Object.entries(player).filter(([, count]) => count));
}

test("the player who changes direction starts the pulling, and the one who changes back fixes it", function () {
  const { ada, max } = play([{ a: ["up", "up"] }, { a: ["up", "left"] }, { a: ["up", "left"] }, { a: ["up", "up"] }]);
  assert.equal(max.pulls, 1);
  assert.equal(max.fixes, 1);
  assert.deepEqual(counted(ada), {});
});

test("letting go fixes it too", function () {
  const { ada, max } = play([{ a: ["up", "up"] }, { a: ["up", "left"] }, { a: [null, "left"] }]);
  assert.deepEqual([ada.pulls, ada.fixes, max.pulls, max.fixes], [0, 1, 1, 0]);
});

test("when both change on the same tick it counts for neither", function () {
  const { ada, max } = play([{ a: ["up", "left"] }, { a: ["down", "down"] }]);
  assert.deepEqual([counted(ada), counted(max)], [{}, {}]);
});

test("a snake that freezes while they pull apart is not fixed by anyone", function () {
  const frozen = { ...STILL, a: { ...STILL.a, frozenTicks: 2 } };
  const { ada } = play([{ a: ["up", "up"] }, { a: ["left", "up"] }, { a: ["right", "up"], round: frozen }]);
  assert.deepEqual([ada.pulls, ada.fixes], [1, 0]);
});

test("a teammate who picks the same way within four ticks followed the turn", function () {
  const straight = { a: ["up", "up"] };
  const turned = { a: ["left", "up"] };
  const followed = play([straight, turned, turned, turned, turned, { a: ["left", "left"] }]);
  assert.deepEqual([followed.ada.turns, followed.ada.followed], [1, 1]);
  // Joining your teammate's way is following, not a turn of your own.
  assert.equal(followed.max.turns, 0);
  const tooLate = play([straight, turned, turned, turned, turned, turned, { a: ["left", "left"] }]);
  assert.deepEqual([tooLate.ada.turns, tooLate.ada.followed], [1, 0]);
});

test("a score goes to the players who steered the way the snake moved, and to the team either way", function () {
  const moved = { ...STILL, a: snakeAt(4, 4), stepEvents: [{ kind: "eat", team: "a" }] };
  const { ada, max, bo } = play([{ a: ["right", "up"], round: moved, seconds: 10 }, { a: ["right", "right"], round: moved, seconds: 40 }]);
  assert.deepEqual([ada.scored, ada.teamScores, ada.lateScores], [2, 2, 1]);
  assert.deepEqual([max.scored, max.teamScores, max.lateScores], [1, 2, 0]);
  assert.equal(bo.teamScores, 0);
});

test("a crash counts for the player who steered into it", function () {
  const crashed = { ...STILL, stepEvents: [{ kind: "crash", team: "a", heading: "right" }] };
  const { ada, max } = play([{ a: ["right", null], round: crashed }]);
  assert.deepEqual([ada.crashes, max.crashes], [1, 0]);
});

test("a tap counts for the player who tapped", function () {
  const taps = [{ seatKey: "s1:ada", landed: true }, { seatKey: "s2:max", landed: false }, { seatKey: "s1:ada", landed: false }];
  const { ada, max } = play([{ a: [null, null], taps }]);
  assert.deepEqual([ada.landed, ada.wasted, max.landed, max.wasted], [1, 1, 0, 1]);
});

test("a cleared checkpoint is a score, and losing progress in a crash is not", function () {
  const start = createCheckpointRound(undefined, () => 0.4);
  const marker = start.course.a[0];
  const before = { ...start, a: { heading: "right", body: [{ x: marker.x - 1, y: marker.y }] } };
  const cleared = stepCheckpointRound(before, ["right", "right", null, null]);
  assert.equal(countScores(before, cleared, "a"), 1);
  assert.equal(countScores(before, cleared, "b"), 0);
  assert.equal(countScores(cleared, { ...cleared, progress: { a: 0, b: 0 } }, "a"), 0);
  assert.equal(play([{ a: ["right", "right"], before, round: cleared }]).ada.scored, 1);
});

test("a flag taken with Reach counts for both, although the snake drives past it", function () {
  const before = createCheckpointRound(undefined, () => 0.4);
  const flag = before.course.a[0];
  before.a = snakeAt(flag.x - 1, flag.y + 1);
  const inputs = ["right", "right", null, null];
  const reach = { ...REACH.confirm({ round: before, team: "a", inputs: ["right", "right"] }), kind: "reach", team: "a" };
  const { ada, max } = play([{ a: ["right", "right"], before, round: stepCheckpointRound(before, inputs, [reach]) }]);
  assert.deepEqual([ada.scored, max.scored, ada.teamScores], [1, 1, 1]);
});

test("an apple eaten with a Dash counts for both, also when the Dash ends in the wall", function () {
  const mode = getRoundMode(DOUBLE_SNAKE);
  const before = { ...mode.setup(undefined, () => 0.4), a: { heading: "up", body: [{ x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }] }, apple: { x: 5, y: 0 } };
  const round = mode.step(before, { inputs: ["up", "up", null, null], actions: [{ kind: "dash", team: "a" }], random: () => 0.4, wallRespawn: true });
  assert.deepEqual(round.stepEvents.map(({ kind }) => kind), ["eat", "crash"]);
  const { ada, max } = play([{ a: ["up", "up"], before, round }]);
  assert.deepEqual([ada.scored, max.scored, ada.crashes, max.crashes], [1, 1, 1, 1]);
});

test("in Hot Apple the pickup and reaching the target are scores, and holding on is not", function () {
  const loose = { ...createHotAppleRound(undefined, () => 0), apple: { x: 7, y: 4 }, a: { heading: "right", body: [{ x: 6, y: 4 }] } };
  const right = ["right", "right", null, null];
  const held = stepHotAppleRound(loose, right, () => 0);
  assert.equal(held.carrier, "a");
  assert.equal(countScores(loose, held, "a"), 1);
  const almost = { ...held, target: { area: { left: 8, right: 15, top: 4, bottom: 8 }, movesLeft: 2, reached: false } };
  const reached = stepHotAppleRound(almost, right, () => 0);
  assert.equal(reached.target.reached, true);
  assert.equal(countScores(almost, reached, "a"), 1);
  assert.equal(countScores(reached, stepHotAppleRound(reached, right, () => 0), "a"), 0);
});

test("a player who leaves keeps their own counts, and the team counts nothing more", function () {
  const seats = { a: ["s2:max"], b: SEATS.b };
  const before = { "s1:ada": { ...play([{ a: ["up", "up"] }, { a: ["left", "up"] }]).ada, stick: "left", turn: null } };
  const after = teammateStats(before, {
    seats, inputs: { a: ["up", null], b: [null, null] }, taps: [], before: STILL, round: STILL,
    teamwork: startTeamwork(), nextTeamwork: startTeamwork(), seconds: 40,
  });
  assert.equal(playerCounts(after).ada.pulls, 1);
  assert.equal(playerCounts(after).max, undefined);
  assert.deepEqual(Object.keys(playerCounts(after).ada), PLAYER_COUNTS);
});
