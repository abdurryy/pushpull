// Model: makes each hosted round pass through a fresh vote before play.
import { BALLOT_SLOTS, ballotClosed, ballotResult, leadingBallotChoices, shuffleBallot, tallyBallot } from "./ballot.js";
import { MATCH_LENGTHS } from "./matchRules.js";

export const SINGLE_CHOICE_VOTE_MS = 1_500;
// Long enough to read the longest intro (Double Snake, 67 words) aloud at about 160 words a minute (#426).
// TV and phones both wait for the same modeIntroEndsAt, so the countdown still starts once for everyone.
export const MODE_INTRO_MS = 25_000;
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
    || !previous?.matchComplete || !previous.voteResult?.modeId)) return;
  const [first, second, third] = rematchOf ? [previous.voteResult.modeId] : modeIds;
  if (!first || match?.rounds?.[id]) return;
  // A map choice can wait for every player as long as there is time to start the round.
  // A same-mode rematch already has a mode and still starts after its short confirmation window.
  const latestVote = expiresAt - MODE_INTRO_MS - COUNTDOWN_MS - 1_000;
  const voteClosesAt = rematchOf ? now + SINGLE_CHOICE_VOTE_MS : latestVote;
  if (voteClosesAt <= now || voteClosesAt > latestVote) return;
  const round = {
    // A cancelled vote keeps its number. A rematch starts a new series in the same room.
    number: rematchOf ? 1 : previous && match.phase === "lobby" ? previous.number : (previous?.number ?? 0) + 1,
    choices: third ? { first, second, third } : second ? { first, second } : { first },
    eligible,
    voteClosesAt,
    ...(third ? { tieBreakOrder: tieBreakOrder ?? shuffleBallot(BALLOT_SLOTS).join(",") }
      : { tieBreakChoice: second ? tieBreakChoice : "first" }),
  };
  const matchLength = rematchOf ? previous.bestOf : bestOf;
  if (MATCH_LENGTHS.includes(matchLength)) round.bestOf = matchLength;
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

export function cancelRematch(match, epoch, id, phase) {
  const round = activeVote(match);
  if (!round?.rematchOf || !match.rounds[round.rematchOf]?.matchComplete) return;
  const cancelled = updateVote(match, epoch, id, phase, "results");
  if (cancelled) return { ...cancelled, activeRoundId: round.rematchOf };
}

// A cancelled next-round ballot returns to the finished round, so a replacement seat must be ready too.
export function cancelRoundVote(match, epoch, id, phase) {
  const priorId = activeVote(match)?.readyAfter;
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
  if (ballotClosed(round, tallyBallot(round, votes), now)) return updateVote(match, epoch, id, "voting", "resolving");
  if (now >= round.voteClosesAt) return cancelRoundVote(match, epoch, id, "voting");
}

// introMs is only shorter in the emulator tests, so they don't wait out a full intro every round.
export function acceptVote(match, { epoch, id, votes, now, expiresAt, introMs = MODE_INTRO_MS }) {
  const round = activeVote(match);
  const modeIntroEndsAt = now + introMs;
  const countdownEndsAt = modeIntroEndsAt + COUNTDOWN_MS;
  if (!round || round.voteResult) return;
  if ((!round.rematchOf && !tallyBallot(round, votes).allVoted) || countdownEndsAt >= expiresAt) {
    if (round.rematchOf) return cancelRematch(match, epoch, id, "resolving");
    return cancelRoundVote(match, epoch, id, "resolving");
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
