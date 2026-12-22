// View text test (#635): the reason and the text beside each snake, for every way a round can end.
import assert from "node:assert/strict";
import test from "node:test";
import { besideSnake, comparedInRound, lanesLabel, winnerReason, winnerTitle } from "../src/views/winnerCopy.js";

const snakeLengths = { a: 6, b: 5 };

// The reason and both texts as one list, so each row below reads like the tables in the issue.
function wordsFor(endCause, winner) {
  const compared = comparedInRound(endCause, snakeLengths);
  const [a, b] = ["a", "b"].map(function besideCB(team) {
    const beside = besideSnake(team, endCause, winner, compared);
    return beside.words ?? beside.number + " " + beside.unit;
  });
  return [winnerReason(endCause, winner), a, b];
}

test("the heading names the winner and the round, or says it is a draw", function () {
  assert.equal(winnerTitle("a", 3), "Team A wins round 3");
  assert.equal(winnerTitle("b", 12), "Team B wins round 12");
  assert.equal(winnerTitle(null, 3), "Round 3 is a draw");
});

const decided = [
  [{ kind: "timeout", lengths: { a: 9, b: 5 } }, "a", ["Longest snake when time ran out.", "9 tiles", "5 tiles"]],
  [{ kind: "fullBoard", lengths: { a: 12, b: 21 } }, "b", ["Longest snake when the board filled up.", "12 tiles", "21 tiles"]],
  [{ kind: "crash", teams: { a: "rival", b: null } }, "b", ["Team A ran into Team B.", "Crashed into Team B", "Still going"]],
  [{ kind: "crash", teams: { a: null, b: "rival" } }, "a", ["Team B ran into Team A.", "Still going", "Crashed into Team A"]],
  [{ kind: "crash", teams: { a: null, b: "self" } }, "a", ["Team B ran into its own body.", "Still going", "Crashed into itself"]],
  [{ kind: "crash", teams: { a: "wall", b: null } }, "b", ["Team A hit the wall.", "Crashed into the wall", "Still going"]],
  [{ kind: "orchardFive", pickups: { a: 5, b: 1 } }, "a", ["First to eat 5 apples.", "5 apples", "1 apple"]],
  [{ kind: "orchardTimeout", pickups: { a: 0, b: 3 } }, "b", ["Most apples when time ran out.", "0 apples", "3 apples"]],
  [{ kind: "checkpointFinish", progress: { a: 1, b: 5 } }, "b", ["First to clear the course.", "1 checkpoint", "5 checkpoints"]],
  [{ kind: "checkpointTimeout", progress: { a: 4, b: 2 } }, "a", ["Most checkpoints when time ran out.", "4 checkpoints", "2 checkpoints"]],
  [{ kind: "hotAppleTimeout", holdSeconds: { a: 41.6, b: 1 } }, "a", ["Held the apple longest.", "41.6 seconds", "1.0 seconds"]],
  [null, "a", [null, "6 tiles", "5 tiles"]],
];

test("a decided round says why it was won and what each team reached", function () {
  for (const [endCause, winner, words] of decided) assert.deepEqual(wordsFor(endCause, winner), words);
});

// Each level round once after trivia (Team B won it) and once as a draw.
const level = [
  [{ kind: "timeout", lengths: { a: 7, b: 7 } }, "7 tiles",
    "Same length, so trivia decided it.", "Both snakes were the same length."],
  [{ kind: "fullBoard", lengths: { a: 7, b: 7 } }, "7 tiles",
    "Same length, so trivia decided it.", "Both snakes were the same length."],
  [{ kind: "orchardTimeout", pickups: { a: 1, b: 1 } }, "1 apple",
    "Same number of apples, so trivia decided it.", "Both teams ate the same number of apples."],
  [{ kind: "checkpointFinish", progress: { a: 5, b: 5 } }, "5 checkpoints",
    "Same number of checkpoints, so trivia decided it.", "Both teams cleared the same number of checkpoints."],
  [{ kind: "checkpointTimeout", progress: { a: 2, b: 2 } }, "2 checkpoints",
    "Same number of checkpoints, so trivia decided it.", "Both teams cleared the same number of checkpoints."],
  [{ kind: "hotAppleTimeout", holdSeconds: { a: 0, b: 0 } }, "0.0 seconds",
    "Same hold time, so trivia decided it.", "Both teams held the apple equally long."],
];

test("a level round says whether trivia decided it or it stayed a draw", function () {
  for (const [endCause, beside, trivia, draw] of level) {
    assert.deepEqual(wordsFor(endCause, "b"), [trivia, beside, beside]);
    assert.deepEqual(wordsFor(endCause, null), [draw, beside, beside]);
  }
});

test("when both snakes crash, only the trivia winner gets its own words", function () {
  const crashes = [{ kind: "headOn" }, { kind: "crash", teams: { a: "wall", b: "self" } }];
  for (const endCause of crashes) {
    assert.deepEqual(wordsFor(endCause, "b"), ["Both snakes crashed, so trivia decided it.", "Crashed", "Won the trivia"]);
    assert.deepEqual(wordsFor(endCause, "a"), ["Both snakes crashed, so trivia decided it.", "Won the trivia", "Crashed"]);
    assert.deepEqual(wordsFor(endCause, null), ["Both snakes crashed.", "Crashed", "Crashed"]);
  }
});

test("a screen reader gets the picture as two short sentences", function () {
  assert.equal(lanesLabel({ a: { number: "9", unit: "tiles" }, b: { number: "1", unit: "tile" } }), "Team A 9 tiles. Team B 1 tile.");
  assert.equal(lanesLabel({ a: { words: "Crashed into Team B" }, b: { words: "Still going" } }),
    "Team A crashed into Team B. Team B still going.");
});
