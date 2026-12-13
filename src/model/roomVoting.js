// Model: makes each hosted round pass through a fresh vote before play.
export const VOTE_MS = 8_000;
export const SINGLE_CHOICE_VOTE_MS = 1_500;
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
  if (voteClosesAt + COUNTDOWN_MS >= expiresAt) return;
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

export function acceptVote(match, { epoch, id, result, modeIds, now, expiresAt }) {
  const round = activeVote(match);
  if (!round || round.voteResult || now + COUNTDOWN_MS >= expiresAt) return;
  const { modeId, votesFirst, votesSecond } = result;
  const counts = [votesFirst, votesSecond];
  if (!counts.every(Number.isInteger) || counts.some(function invalidCB(count) { return count < 0; })) return;
  if (votesFirst + votesSecond > Object.keys(round.eligible).length || (!round.choices.second && votesSecond)) return;
  if (!modeIds.includes(modeId) || !Object.values(round.choices).includes(modeId)) return;
  return updateVote(match, epoch, id, "voting", "countdown", {
    voteResult: { modeId, votesFirst, votesSecond },
    countdownEndsAt: now + COUNTDOWN_MS,
  });
}

export function startVotedPlay(match, epoch, id, now) {
  const round = activeVote(match);
  if (!round?.voteResult || now < round.countdownEndsAt) return;
  return updateVote(match, epoch, id, "countdown", "playing");
}
