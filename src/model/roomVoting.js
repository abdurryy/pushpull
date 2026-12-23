// Model: makes each hosted round pass through a fresh vote before play.
import { BALLOT_SLOTS, ballotResult, leadingBallotChoices, shuffleBallot, tallyBallot } from "./ballot.js";
import { MATCH_LENGTHS } from "./matchRules.js";

// The TV and phones share a 12-second mode reveal followed by 3, 2, 1.
export const MODE_INTRO_MS = 12_000;
export const COUNTDOWN_MS = 3_000;

export function currentMatch(room) {
  const match = room?.match;
  return match && match.hostInputEpoch === room.hostInputEpoch ? match : null;
}

export function activeVote(match) {
  return match?.rounds?.[match.activeRoundId] ?? null;
}

// How the players' votes decided the mode. A tie was settled by the slot drawn when the vote opened.
export function voteOutcome(round) {
  const leaders = leadingBallotChoices(round);
  return {
    votes: leaders.find(choice => choice.modeId === round.voteResult.modeId)?.votes ?? 0,
    total: Object.keys(round.eligible).length,
    tied: leaders.length > 1,
  };
}

// The whole seconds left until steering starts, and the share of the wait that is left (1 to 0).
export function introTimeLeft(remainingMs, introMs) {
  const totalMs = introMs + COUNTDOWN_MS;
  // The board counts 3, 2, 1. Stay on the second before that until the host's countdown arrives.
  const lastSecond = COUNTDOWN_MS / 1000 + 1;
  const seconds = Math.max(lastSecond, Math.ceil(Math.min(remainingMs, totalMs) / 1000));
  return { seconds, totalSeconds: Math.ceil(totalMs / 1000), share: Math.min(1, Math.max(0, remainingMs / totalMs)) };
}

export function openVote(match, { epoch, id, eligible, modeIds, now, expiresAt, tieBreakChoice, tieBreakOrder, rematchOf, bestOf }) {
  if (match?.hostInputEpoch === epoch && !["lobby", "results"].includes(match.phase)) return;
  const previous = activeVote(match);
  if (rematchOf && (match?.phase !== "results" || match.hostInputEpoch !== epoch || match.activeRoundId !== rematchOf
    || !previous?.matchComplete)) return;
  const [first, second, third] = modeIds;
  if (!first || match?.rounds?.[id]) return;
  // A vote can wait for every player as long as there is time to start the round.
  const voteClosesAt = expiresAt - MODE_INTRO_MS - COUNTDOWN_MS - 1_000;
  if (voteClosesAt <= now) return;
  const round = {
    // A finished match is followed by round 1 of a new one. A cancelled vote keeps its number.
    number: previous?.matchComplete ? 1 : previous && match.phase === "lobby" ? previous.number : (previous?.number ?? 0) + 1,
    choices: third ? { first, second, third } : second ? { first, second } : { first },
    eligible,
    voteClosesAt,
    ...(third ? { tieBreakOrder: tieBreakOrder ?? shuffleBallot(BALLOT_SLOTS).join(",") }
      : { tieBreakChoice: second ? tieBreakChoice : "first" }),
  };
  const matchLength = rematchOf ? previous.bestOf : bestOf;
  if (MATCH_LENGTHS.includes(matchLength)) round.bestOf = matchLength;
  // Links the new match to the finished one, so a cancelled vote can bring that result back.
  if (rematchOf) round.rematchOf = rematchOf;
  if (!rematchOf && match?.phase === "results" && !previous?.matchComplete
    && (previous?.awaitingReady || previous?.readyClosesAt)) round.readyAfter = match.activeRoundId;
  return {
    ...match,
    hostInputEpoch: epoch,
    phase: "voting",
    activeRoundId: id,
    rounds: { ...match?.rounds, [id]: round },
  };
}

// Ends a vote that can't start a round. A rematch and a next-round vote go back to the finished round's result
// (so a replacement seat must be ready too). The first vote goes back to the lobby.
export function cancelVote(match, epoch, id, phase) {
  const round = activeVote(match);
  if (round?.rematchOf && !match.rounds[round.rematchOf]?.matchComplete) return;
  const priorId = round?.rematchOf ?? round?.readyAfter;
  const cancelled = updateVote(match, epoch, id, phase, priorId ? "results" : "lobby");
  return cancelled && priorId ? { ...cancelled, activeRoundId: priorId } : cancelled;
}

export function updateVote(match, epoch, id, phase, next, fields = {}) {
  const round = activeVote(match);
  if (!round || match.hostInputEpoch !== epoch || match.activeRoundId !== id || match.phase !== phase) return;
  return { ...match, phase: next, rounds: { ...match.rounds, [id]: { ...round, ...fields } } };
}

export function freezeVote(match, epoch, id, votes, now) {
  const round = activeVote(match);
  if (!round) return;
  if (tallyBallot(round, votes).allVoted) return updateVote(match, epoch, id, "voting", "resolving");
  if (now >= round.voteClosesAt) return cancelVote(match, epoch, id, "voting");
}

// introMs is only shorter in the emulator tests, so they don't wait out a full intro every round.
export function acceptVote(match, { epoch, id, votes, now, expiresAt, introMs = MODE_INTRO_MS }) {
  const round = activeVote(match);
  const modeIntroEndsAt = now + introMs;
  const countdownEndsAt = modeIntroEndsAt + COUNTDOWN_MS;
  if (!round || round.voteResult) return;
  if (!tallyBallot(round, votes).allVoted || countdownEndsAt >= expiresAt) {
    return cancelVote(match, epoch, id, "resolving");
  }
  return updateVote(match, epoch, id, "resolving", "modeIntro", {
    voteResult: ballotResult(round, votes),
    modeIntroEndsAt,
    countdownEndsAt,
  });
}

export function startVotedCountdown(match, epoch, id, now) {
  const round = activeVote(match);
  if (!round?.voteResult || now < round.modeIntroEndsAt) return;
  return updateVote(match, epoch, id, "modeIntro", "countdown");
}

export function startVotedPlay(match, epoch, id, now) {
  const round = activeVote(match);
  if (!round?.voteResult || now < round.countdownEndsAt) return;
  return updateVote(match, epoch, id, "countdown", "playing");
}
