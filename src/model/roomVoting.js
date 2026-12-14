// Model: makes each hosted round pass through a fresh vote before play.
import { ballotClosed, ballotResult, tallyBallot } from "./ballot.js";

export const VOTE_MS = 8_000;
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

export function openVote(match, { epoch, id, eligible, modeIds, now, expiresAt, tieBreakChoice, rematchOf }) {
  if (match?.hostInputEpoch === epoch && !["lobby", "results"].includes(match.phase)) return;
  const previous = activeVote(match);
  if (rematchOf && (match?.phase !== "results" || match.hostInputEpoch !== epoch || match.activeRoundId !== rematchOf
    || !previous?.matchComplete || !previous.voteResult?.modeId)) return;
  const [first, second] = rematchOf ? [previous.voteResult.modeId] : modeIds;
  if (!first || match?.rounds?.[id]) return;
  const voteClosesAt = now + (second ? VOTE_MS : SINGLE_CHOICE_VOTE_MS);
  if (voteClosesAt + MODE_INTRO_MS + COUNTDOWN_MS >= expiresAt) return;
  const round = {
    // A vote that returned to the lobby never started its round.
    number: previous && match.phase === "lobby" ? previous.number : (previous?.number ?? 0) + 1,
    choices: second ? { first, second } : { first },
    eligible,
    voteClosesAt,
    tieBreakChoice: second ? tieBreakChoice : "first",
  };
  if (rematchOf) round.rematchOf = rematchOf;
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

export function updateVote(match, epoch, id, phase, next, fields = {}) {
  const round = activeVote(match);
  if (!round || match.hostInputEpoch !== epoch || match.activeRoundId !== id || match.phase !== phase) return;
  return { ...match, phase: next, rounds: { ...match.rounds, [id]: { ...round, ...fields } } };
}

export function freezeVote(match, epoch, id, votes, now) {
  const round = activeVote(match);
  if (!round || !ballotClosed(round, tallyBallot(round, votes), now)) return;
  return updateVote(match, epoch, id, "voting", "resolving");
}

// introMs is only shorter in the emulator tests, so they don't wait out a full intro every round.
export function acceptVote(match, { epoch, id, votes, now, expiresAt, introMs = MODE_INTRO_MS }) {
  const round = activeVote(match);
  const modeIntroEndsAt = now + introMs;
  const countdownEndsAt = modeIntroEndsAt + COUNTDOWN_MS;
  if (!round || round.voteResult || countdownEndsAt >= expiresAt) return;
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
