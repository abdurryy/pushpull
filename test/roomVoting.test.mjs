// Model tests: voting and countdown use a single active round ID and freeze its result.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  acceptVote, activeVote, cancelVote, COUNTDOWN_MS, currentMatch, freezeVote, introTimeLeft, MODE_INTRO_MS, openVote, startVotedCountdown,
  startVotedPlay, updateVote, voteOutcome,
} from "../src/model/roomVoting.js";

const eligible = {
  s1: { uid: "ada", team: "a" }, s2: { uid: "max", team: "a" },
  s3: { uid: "bo", team: "b" }, s4: { uid: "kim", team: "b" },
};
const epoch = "host-connection-1";
const modeIds = ["double-snake", "fixture"];
const expiresAt = 60_000;
// acceptVote runs at 10 s, so the intro and the countdown end at these times.
const introEndsAt = 10_000 + MODE_INTRO_MS;
const playStartsAt = introEndsAt + COUNTDOWN_MS;
const votes = { ada: { choice: "first" }, max: { choice: "second" }, bo: { choice: "second" }, kim: { choice: "second" } };

function open(match, id, hostInputEpoch = epoch) {
  return openVote(match, { epoch: hostInputEpoch, id, eligible, modeIds, now: 1_000, expiresAt, tieBreakChoice: "second" });
}

function resolve(match, id) {
  return acceptVote(match, {
    epoch, id, votes, now: 10_000, expiresAt,
  });
}

test("Start and Continue only open a ballot, with a different ID for each round", function () {
  const vote = open(null, "first");
  assert.equal(vote.phase, "voting");
  assert.deepEqual(activeVote(vote).eligible, eligible);
  assert.equal(activeVote(vote).voteResult, undefined);
  assert.equal(open(vote, "second"), undefined);
  assert.equal(startVotedPlay(vote, epoch, "first", 60_000), undefined);

  const resolving = freezeVote(vote, epoch, "first", votes, 9000);
  const intro = resolve(resolving, "first");
  const countdown = startVotedCountdown(intro, epoch, "first", introEndsAt);
  const playing = startVotedPlay(countdown, epoch, "first", playStartsAt);
  assert.equal(open(playing, "second"), undefined);
  const results = updateVote(playing, epoch, "first", "playing", "results");
  assert.equal(open(results, "first"), undefined);
  const next = open(results, "second");
  assert.equal(next.phase, "voting");
  assert.equal(next.activeRoundId, "second");
  assert.equal(activeVote(next).number, 2);
  assert.equal(activeVote(next).voteResult, undefined);
  assert.equal(next.rounds.first.voteResult.modeId, "fixture");
  assert.equal(resolve(next, "first"), undefined);
});

test("a match opened from the lobby after a finished one starts at round 1, and keeps it if the vote is cancelled", function () {
  const finished = { hostInputEpoch: epoch, phase: "lobby", activeRoundId: "last", rounds: { last: { number: 4, matchComplete: true } } };
  const vote = open(finished, "next");
  assert.equal(activeVote(vote).number, 1);
  const cancelled = cancelVote(vote, epoch, "next", "voting");
  assert.equal(cancelled.phase, "lobby");
  assert.equal(activeVote(open(cancelled, "again")).number, 1);
});

test("the accepted mode remains the same through countdown, play, and a fresh room snapshot", function () {
  const vote = open(null, "first");
  assert.equal(freezeVote(vote, epoch, "first", {}, 8999), undefined);
  assert.equal(resolve(vote, "first"), undefined);
  assert.equal(freezeVote(vote, epoch, "first", {}, 9000), undefined);
  const intro = resolve(freezeVote(vote, epoch, "first", votes, 9000), "first");
  assert.equal(intro.phase, "modeIntro");
  assert.equal(activeVote(intro).modeIntroEndsAt, 22_000);
  assert.equal(activeVote(intro).countdownEndsAt, 25_000);
  assert.equal(startVotedCountdown(intro, epoch, "first", introEndsAt - 1), undefined);
  const countdown = startVotedCountdown(intro, epoch, "first", introEndsAt);
  assert.equal(countdown.phase, "countdown");
  assert.equal(resolve(countdown, "first"), undefined);
  assert.equal(startVotedPlay(countdown, epoch, "first", playStartsAt - 1), undefined);
  const playing = startVotedPlay(countdown, epoch, "first", playStartsAt);
  assert.equal(playing.phase, "playing");
  assert.equal(startVotedPlay(playing, epoch, "first", playStartsAt), undefined);
  const reconnect = currentMatch(JSON.parse(JSON.stringify({ hostInputEpoch: epoch, match: playing })));
  assert.equal(activeVote(reconnect).voteResult.modeId, "fixture");
  assert.equal(currentMatch({ hostInputEpoch: "new-connection", match: playing }), null);
  assert.equal(open(playing, "fresh", "new-connection").activeRoundId, "fresh");
});

function openRematch() {
  const vote = open(null, "completed");
  const completed = {
    ...vote,
    phase: "results",
    rounds: { completed: {
      ...activeVote(vote), number: 3, bestOf: 5, matchComplete: true, voteResult: { modeId: "fixture" },
    } },
  };
  return openVote(completed, {
    epoch, id: "rematch", eligible, modeIds: ["wraparound", "hot-apple", "switcheroo"], now: 1_000, expiresAt,
    tieBreakOrder: "second,first,third", rematchOf: "completed",
  });
}

test("a rematch opens a normal vote for round 1 and only starts with four fresh votes", function () {
  const id = "rematch";
  const rematch = openRematch();
  assert.equal(activeVote(rematch).number, 1);
  assert.equal(activeVote(rematch).bestOf, 5);
  assert.deepEqual(activeVote(rematch).choices, { first: "wraparound", second: "hot-apple", third: "switcheroo" });
  assert.equal(rematch.rounds.completed.number, 3);

  // Waiting never picks a mode, neither after the old 1.5 seconds nor with three votes in.
  const { kim, ...threeVotes } = votes;
  assert.equal(freezeVote(rematch, epoch, id, {}, 2_501), undefined);
  assert.equal(freezeVote(rematch, epoch, id, threeVotes, 10_000), undefined);

  const tied = { ...votes, kim: { choice: "first" } };
  const resolving = freezeVote(rematch, epoch, id, tied, 10_000);
  const intro = acceptVote(resolving, { epoch, id, votes: tied, now: 10_000, expiresAt });
  assert.equal(intro.phase, "modeIntro");
  assert.equal(activeVote(intro).voteResult.modeId, "hot-apple");
  const countdown = startVotedCountdown(intro, epoch, id, introEndsAt);
  assert.equal(countdown.phase, "countdown");
  const playing = startVotedPlay(countdown, epoch, id, playStartsAt);
  const results = updateVote(playing, epoch, id, "playing", "results");
  assert.equal(activeVote(open(results, "next")).number, 2);
});

test("a rematch vote that can't finish brings back the finished result", function () {
  const rematch = openRematch();
  const { voteClosesAt } = activeVote(rematch);
  const expired = freezeVote(rematch, epoch, "rematch", {}, voteClosesAt);
  const incomplete = acceptVote({ ...rematch, phase: "resolving" }, { epoch, id: "rematch", votes: {}, now: 10_000, expiresAt });
  for (const cancelled of [expired, incomplete, cancelVote(rematch, epoch, "rematch", "voting")]) {
    assert.equal(cancelled.phase, "results");
    assert.equal(cancelled.activeRoundId, "completed");
    assert.deepEqual(cancelled.rounds.completed, rematch.rounds.completed);
  }
  // A late write from an older connection or phase changes nothing.
  assert.equal(cancelVote(rematch, "old-connection", "rematch", "voting"), undefined);
  assert.equal(cancelVote(rematch, epoch, "rematch", "modeIntro"), undefined);
});

test("three votes can wait past eight seconds, but a room nearing expiry cancels the incomplete vote", function () {
  const vote = open(null, "first");
  assert.equal(activeVote(vote).voteClosesAt, 44_000);
  const partial = { ada: votes.ada, max: votes.max, bo: votes.bo };
  assert.equal(freezeVote(vote, epoch, "first", partial, 10_000), undefined);
  const expired = freezeVote(vote, epoch, "first", partial, activeVote(vote).voteClosesAt);
  assert.equal(expired.phase, "lobby");
  assert.equal(activeVote(expired).voteResult, undefined);
  assert.equal(activeVote(open(expired, "retried")).number, 1);
});

test("a 2-2 vote keeps the pre-drawn winner through intro, countdown and play", function () {
  const tied = { ...votes, kim: { choice: "first" } };

  for (const tieBreakChoice of ["first", "second"]) {
    const id = "tied-" + tieBreakChoice;
    const vote = openVote(null, { epoch, id, eligible, modeIds, now: 1_000, expiresAt, tieBreakChoice });
    const resolving = freezeVote(vote, epoch, id, tied, 9_000);
    assert.equal(resolving.phase, "resolving");

    const intro = acceptVote(resolving, { epoch, id, votes: tied, now: 10_000, expiresAt });
    assert.equal(intro.phase, "modeIntro");
    assert.equal(activeVote(intro).modeIntroEndsAt, 22_000);
    assert.equal(activeVote(intro).countdownEndsAt, 25_000);
    assert.equal(startVotedCountdown(intro, epoch, id, 21_999), undefined);
    const result = { modeId: activeVote(vote).choices[tieBreakChoice], votesFirst: 2, votesSecond: 2 };
    assert.deepEqual(activeVote(intro).voteResult, result);

    const countdown = startVotedCountdown(intro, epoch, id, introEndsAt);
    assert.equal(countdown.phase, "countdown");
    assert.equal(startVotedPlay(countdown, epoch, id, playStartsAt - 1), undefined);

    const playing = startVotedPlay(countdown, epoch, id, playStartsAt);
    assert.equal(playing.phase, "playing");
    assert.equal(playing.activeRoundId, id);
    assert.deepEqual(activeVote(playing).voteResult, result);
  }
});

test("the outcome counts the chosen mode's votes and marks a tie in either slot", function () {
  const choices = { first: "double-snake", second: "wraparound" };
  function outcome(modeId, votesFirst, votesSecond) {
    return voteOutcome({ choices, eligible, voteResult: { modeId, votesFirst, votesSecond } });
  }
  assert.deepEqual(outcome("double-snake", 4, 0), { votes: 4, total: 4, tied: false });
  assert.deepEqual(outcome("wraparound", 1, 3), { votes: 3, total: 4, tied: false });
  assert.deepEqual(outcome("double-snake", 2, 2), { votes: 2, total: 4, tied: true });
  assert.deepEqual(outcome("wraparound", 2, 2), { votes: 2, total: 4, tied: true });
});

test("the intro counts from 15 seconds and leaves 3, 2, 1 to the board", function () {
  function seconds(remainingMs) { return introTimeLeft(remainingMs, MODE_INTRO_MS).seconds; }
  assert.deepEqual(introTimeLeft(15_000, MODE_INTRO_MS), { seconds: 15, totalSeconds: 15, share: 1 });
  // A clock estimate that is a little off never shows more than the full wait.
  assert.deepEqual(introTimeLeft(15_400, MODE_INTRO_MS), { seconds: 15, totalSeconds: 15, share: 1 });
  assert.equal(introTimeLeft(7_500, MODE_INTRO_MS).share, 0.5);
  assert.deepEqual([12_001, 12_000, 11_999].map(seconds), [13, 12, 12]);
  // The host's write can arrive just after the deadline, so 4 stays until the board takes over.
  assert.deepEqual([4_001, 4_000, 3_001, 3_000, 2_500, -100].map(seconds), [5, 4, 4, 4, 4, 4]);
  assert.equal(introTimeLeft(-100, MODE_INTRO_MS).share, 0);
});
