// Model tests: ballot choices, eligible votes and closing conditions.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ballotClosed, chooseBallotModes, tallyBallot } from "../src/model/ballot.js";

const ballot = {
  choices: { first: "double-snake", second: "orchard-sprint" },
  eligible: {
    s1: { uid: "ada", team: "a" }, s2: { uid: "max", team: "a" },
    s3: { uid: "bo", team: "b" }, s4: { uid: "kim", team: "b" },
  },
  voteClosesAt: 8000,
};

test("the ballot offers up to two distinct available modes without a reserved choice", function () {
  const modes = ["double-snake", "orchard-sprint", "wraparound", "double-snake"];
  assert.deepEqual(chooseBallotModes(modes, () => 0), ["double-snake", "orchard-sprint"]);
  assert.deepEqual(chooseBallotModes(modes, () => 0.99), ["wraparound", "orchard-sprint"]);
  assert.deepEqual(chooseBallotModes(["orchard-sprint"]), ["orchard-sprint"]);
  assert.deepEqual(chooseBallotModes([]), []);
});

test("unseated votes and abstentions are excluded and a complete ballot closes early", function () {
  const votes = {
    ada: { choice: "first" }, max: { choice: "second" },
    bo: { choice: "third" }, guest: { choice: "second" },
  };
  const partial = tallyBallot(ballot, votes);
  assert.deepEqual(partial, { votesFirst: 1, votesSecond: 1, allVoted: false });
  assert.equal(ballotClosed(ballot, partial, 7999), false);
  assert.equal(ballotClosed(ballot, partial, 8000), true);

  const complete = tallyBallot(ballot, { ...votes, bo: { choice: "first" }, kim: { choice: "first" } });
  assert.deepEqual(complete, { votesFirst: 3, votesSecond: 1, allVoted: true });
  assert.equal(ballotClosed(ballot, complete, 1000), true);
});
