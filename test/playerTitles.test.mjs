// Model tests: the numbers behind the titles, and who gets which one (#680).
import assert from "node:assert/strict";
import { test } from "node:test";
import { TITLE_IDS, bestTitle, pickTitles, titleNumbers } from "../src/model/playerTitles.js";

const SAME = { fixed: 0.5, landed: 1, crashes: 1, scored: 2, followed: 0.5, late: 0.2, teammates: 3 };

function player(id, numbers = {}) {
  return { id, titleNumbers: { ...SAME, ...numbers } };
}

test("the numbers come from the rounds that make up the score", function () {
  const quiet = { pulls: 0, fixes: 0, scored: 0, teamScores: 0, landed: 0, wasted: 0, crashes: 0, lateScores: 0, turns: 0, followed: 0 };
  const matches = [
    { team: "a", outcome: "a", finishedAt: 1, teamCancellations: 4, teammate: "max",
      counts: { ...quiet, fixes: 3, landed: 2, crashes: 1, scored: 5, turns: 6, followed: 3, lateScores: 1 } },
    { team: "b", outcome: "b", finishedAt: 2, teamCancellations: 0, teammate: "bo", counts: { ...quiet, scored: 1 } },
    { team: "b", outcome: "b", finishedAt: 3, teamCancellations: 0, teammate: "bo", counts: { ...quiet, turns: 2 } },
    { team: "a", outcome: "b", finishedAt: 4, teamCancellations: 2, teammate: "kim", counts: { ...quiet, landed: 2 } },
    // From before the counts, so it is left out.
    { team: "a", outcome: "a", finishedAt: 5, teamCancellations: 9 },
  ];
  assert.deepEqual(titleNumbers(matches), {
    fixed: 0.5, landed: 1, crashes: 0.25, scored: 1.5, followed: 0.375, late: 0.25, teammates: 2,
  });
  assert.deepEqual(titleNumbers([]), { fixed: 0, landed: 0, crashes: 0, scored: 0, followed: 0, late: 0, teammates: 0 });
});

test("the top three get the titles they stand out most for", function () {
  const rows = [
    player("noor", { fixed: 0.9 }), player("max", { landed: 4 }), player("ada", { crashes: 0 }),
    ...["bo", "sam", "kim"].map(id => player(id)),
  ];
  assert.deepEqual(pickTitles(rows), { noor: "fixed", max: "landed", ada: "crashes" });
});

test("two players who are best at the same thing get different titles", function () {
  const rows = [player("noor", { landed: 6, late: 0.9 }), player("max", { landed: 5 }), player("ada"), player("bo"), player("sam")];
  const titles = pickTitles(rows);
  assert.equal(titles.noor, "late");
  assert.equal(titles.max, "landed");
  assert.equal(new Set(Object.values(titles)).size, 3);
});

test("a player outside the top three counts in the comparison but gets no title", function () {
  const rows = [player("noor"), player("max"), player("ada"), player("bo", { scored: 20 })];
  // Bo is far ahead at scoring, so the top three are all below average there.
  assert.deepEqual(pickTitles(rows), { noor: "fixed", max: "landed", ada: "crashes" });
});

test("one, two or no players work, and a tie follows the order of the titles", function () {
  assert.deepEqual(pickTitles([]), {});
  assert.deepEqual(pickTitles([player("noor", { landed: 9 })]), { noor: "fixed" });
  assert.deepEqual(pickTitles([player("noor"), player("max")]), { noor: "fixed", max: "landed" });
});

test("the same numbers always give the same titles, also when every share is a fraction", function () {
  const rows = Array.from({ length: 10 }, (_empty, index) => player("p" + index, { fixed: 0.1, followed: 1 / 3, late: 0.7 }));
  // Everybody is equal, so rounding errors must not hand out a title.
  assert.deepEqual(pickTitles(rows), { p0: "fixed", p1: "landed", p2: "crashes" });
  assert.deepEqual(pickTitles(structuredClone(rows)), pickTitles(rows));
});

test("your best shot is where you stand out most from the top ten", function () {
  const rows = [player("noor", { followed: 0.4 }), player("max", { followed: 0.6 }), player("ada", { scored: 3 })];
  assert.equal(bestTitle({ ...SAME, followed: 0.9 }, rows), "followed");
  assert.equal(bestTitle(SAME, []), null);
  assert.deepEqual(TITLE_IDS.length, 7);
});
