// Model tests: ballot choices, eligible votes and closing conditions.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ballotClosed, ballotResult, chooseBallotModes, tallyBallot } from "../src/model/ballot.js";

const ballot = {
  choices: { first: "double-snake", second: "orchard-sprint" },
  eligible: {
    s1: { uid: "ada", team: "a" }, s2: { uid: "max", team: "a" },
    s3: { uid: "bo", team: "b" }, s4: { uid: "kim", team: "b" },
  },
  voteClosesAt: 8000,
};

test("the ballot offers up to three distinct available modes without a reserved choice", function () {
  const modes = ["double-snake", "orchard-sprint", "wraparound", "double-snake"];
  assert.deepEqual(chooseBallotModes(modes, () => 0), ["double-snake", "orchard-sprint", "wraparound"]);
  assert.deepEqual(chooseBallotModes(modes, () => 0.99), ["double-snake", "orchard-sprint", "wraparound"]);
  assert.deepEqual(chooseBallotModes(["orchard-sprint"]), ["orchard-sprint"]);
  assert.deepEqual(chooseBallotModes([]), []);
});

test("unseated votes and abstentions never close a map ballot", function () {
  const votes = {
    ada: { choice: "first" }, max: { choice: "second" },
    bo: { choice: "third" }, guest: { choice: "second" },
  };
  const partial = tallyBallot(ballot, votes);
  assert.deepEqual(partial, { votesFirst: 1, votesSecond: 1, allVoted: false });
  assert.equal(ballotClosed(ballot, partial, 7999), false);
  assert.equal(ballotClosed(ballot, partial, 8000), false);
  assert.equal(ballotClosed({ ...ballot, rematchOf: "previous-round" }, partial, 8000), true);

  const complete = tallyBallot(ballot, { ...votes, bo: { choice: "first" }, kim: { choice: "first" } });
  assert.deepEqual(complete, { votesFirst: 3, votesSecond: 1, allVoted: true });
  assert.equal(ballotClosed(ballot, complete, 1000), true);
});

test("the larger count wins and a tie or no votes use the same pre-drawn choice", function () {
  const votes = { ada: { choice: "first" }, bo: { choice: "second" } };
  const drawFirst = { ...ballot, tieBreakChoice: "first" };
  const drawSecond = { ...ballot, tieBreakChoice: "second" };
  assert.deepEqual(ballotResult(drawFirst, votes), { modeId: "double-snake", votesFirst: 1, votesSecond: 1 });
  assert.deepEqual(ballotResult(drawSecond, votes), { modeId: "orchard-sprint", votesFirst: 1, votesSecond: 1 });
  assert.equal(ballotResult(drawFirst, {}).modeId, "double-snake");
  assert.equal(ballotResult(drawSecond, {}).modeId, "orchard-sprint");
  assert.equal(ballotResult(drawSecond, { ada: { choice: "first" } }).modeId, "double-snake");
  const single = { ...drawSecond, choices: { first: "orchard-sprint" } };
  assert.equal(ballotResult(single, {}).modeId, "orchard-sprint");
});

test("three choices use the saved priority among leaders, and two votes can win outright", function () {
  const round = { ...ballot, choices: { ...ballot.choices, third: "wraparound" }, tieBreakOrder: "third,first,second" };
  const expectedWinners = [
    [["first", "first", "second", "second"], "double-snake"],
    [["first", "first", "third", "third"], "wraparound"],
    [["second", "second", "third", "third"], "wraparound"],
    [["first", "second", "second", "third"], "orchard-sprint"],
    [["third", "third", "third", "first"], "wraparound"],
    [["second", "second", "second", "second"], "orchard-sprint"],
  ];
  for (const [choices, winner] of expectedWinners) {
    const votes = Object.fromEntries(choices.map((choice, index) => [Object.values(round.eligible)[index].uid, { choice }]));
    assert.equal(tallyBallot(round, votes).allVoted, true);
    assert.equal(ballotResult(round, votes).modeId, winner);
  }
});

for (const size of [7, 8]) {
  test("three ballots cover " + size + " modes without repeating the previous winner", function () {
    const pool = ["a", "b", "c", "d", "e", "f", "g", "h"].slice(0, size);
    for (const draw of [0, 0.4, 0.99]) {
      const offered = {};
      let lastPlayed;
      for (let vote = 0; vote < 3; vote += 1) {
        const choices = chooseBallotModes(pool, () => draw, { offered, lastPlayed });
        assert.equal(new Set(choices).size, 3);
        assert.ok(!choices.includes(lastPlayed));
        for (const mode of choices) offered[mode] = (offered[mode] ?? 0) + 1;
        lastPlayed = choices[vote];
      }
      assert.equal(Object.keys(offered).length, size);
    }
  });
}
