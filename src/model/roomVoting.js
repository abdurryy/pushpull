// Model: makes each hosted round pass through a fresh vote before play.
import { ballotClosed, ballotResult, tallyBallot } from "./ballot.js";

export const VOTE_MS = 8_000;
export const SINGLE_CHOICE_VOTE_MS = 1_500;
const MODE_INTRO_MS = 1_500;
export const COUNTDOWN_MS = 3_000;

export function currentMatch(room) {
  const match = room?.match;
  return match && match.hostInputEpoch === room.hostInputEpoch ? match : null;
}

export function activeVote(match) {
  return match?.rounds?.[match.activeRoundId] ?? null;
}

export function openVote(match, { epoch, id, eligible, modeIds, now, expiresAt, tieBreakChoice }) {
  if (match?.hostInputEpoch === epoch && !["lobby", "results"].includes(match.phase)) return;
  if (!modeIds.length || match?.rounds?.[id]) return;
  const [first, second] = modeIds;
  const voteClosesAt = now + (second ? VOTE_MS : SINGLE_CHOICE_VOTE_MS);
  if (voteClosesAt + MODE_INTRO_MS + COUNTDOWN_MS >= expiresAt) return;
  const round = {
    number: (activeVote(match)?.number ?? 0) + 1,
    choices: second ? { first, second } : { first },
    eligible,
    voteClosesAt,
    tieBreakChoice: second ? tieBreakChoice : "first",
  };
  return {
    ...match,
    hostInputEpoch: epoch,
    phase: "voting",
    activeRoundId: id,
    rounds: { ...match?.rounds, [id]: round },
  };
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

export function acceptVote(match, { epoch, id, votes, now, expiresAt }) {
  const round = activeVote(match);
  const modeIntroEndsAt = now + MODE_INTRO_MS;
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
