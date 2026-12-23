// View copy tests: the words around a round's points say what happened in the round (#680).
import assert from "node:assert/strict";
import { test } from "node:test";
import { SCORE_PARTS } from "../src/model/playerScore.js";
import { TITLE_IDS } from "../src/model/playerTitles.js";
import { averageText, partExplanations, pointsText, roundReasons } from "../src/views/pointsCopy.js";
import { TITLES } from "../src/views/titleCopy.js";

const QUIET = { pulls: 0, fixes: 0, scored: 0, teamScores: 0, landed: 0, wasted: 0 };

function reasons(counts, result = "win") {
  return roundReasons({ result, counts: { ...QUIET, ...counts } });
}

test("every part has a reason with the numbers from the round", function () {
  assert.deepEqual(reasons({ fixes: 4, pulls: 1, scored: 3, teamScores: 4, landed: 2, wasted: 1 }), {
    reading: "You fixed it 4 times, but started pulling apart once.",
    winning: "Your team won.",
    scoring: "You steered the right way for 3 of your team's 4 scores.",
    abilities: "2 landed, 1 wasted.",
  });
});

test("a round where nothing happened still has a reason for every part", function () {
  assert.deepEqual(reasons({}, "tie"), {
    reading: "You never started pulling apart, and never fixed it either.",
    winning: "It was a tie.",
    scoring: "Your team never scored, so you get half.",
    abilities: "You didn't use any.",
  });
});

test("one of something is written in the singular", function () {
  assert.equal(pointsText(1), "1 point");
  assert.equal(pointsText(778), "778 points");
  assert.equal(reasons({ scored: 1, teamScores: 1 }).scoring, "You steered the right way for your team's only score.");
  assert.equal(reasons({ teamScores: 1 }).scoring, "You didn't steer the right way for your team's only score.");
});

test("the round is compared with the average, once there is one", function () {
  assert.equal(averageText({ total: 778 }, { total: 641 }), "137 above your average");
  assert.equal(averageText({ total: 600 }, { total: 641 }), "41 below your average");
  assert.equal(averageText({ total: 641 }, { total: 641 }), "Same as your average");
  assert.equal(averageText({ total: 778 }, null), null);
});

test("the help explains every part, with the same points for winning as the rules", function () {
  assert.deepEqual(partExplanations(SCORE_PARTS), {
    reading: "You lose points when you start pulling apart, and win them back when you're the one who fixes it.",
    winning: "250 for a win and 125 for a tie.",
    scoring: "How often you were steering the right way when your team scored.",
    abilities: "Points for every ability you tap that lands. A wasted tap costs a little.",
  });
});

test("every title from the rules has a name and a text", function () {
  assert.deepEqual(TITLES.map(({ id }) => id), TITLE_IDS);
  assert.deepEqual(TITLES.map(({ name, text }) => name + ": " + text), [
    "Mind-reading teammate: Fixes it when you pull apart",
    "Ability abuser: Lands the most abilities",
    "Tactical teammate: Almost never steers into a crash",
    "Apple magnet: Steers the most apples home",
    "Natural captain: Teammates follow their lead",
    "Last-second hero: Scores in the final ten seconds",
    "Wins with anyone: Won with the most different teammates",
  ]);
});
