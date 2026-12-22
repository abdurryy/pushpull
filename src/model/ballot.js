// Model: chooses available modes and counts one ballot per eligible player.
export const BALLOT_SLOTS = ["first", "second", "third"];
const COUNT_FIELDS = { first: "votesFirst", second: "votesSecond", third: "votesThird" };

export function shuffleBallot(values, random = Math.random) {
  const remaining = [...values];
  const shuffled = [];
  while (remaining.length) {
    shuffled.push(remaining.splice(Math.floor(random() * remaining.length), 1)[0]);
  }
  return shuffled;
}

export function chooseBallotModes(modeIds, random = Math.random, { preferred, lastPlayed, offered = {} } = {}) {
  const available = [...new Set(modeIds)].filter(id => id !== lastPlayed);
  const featured = available.includes(preferred) ? [preferred] : [];
  const alternatives = shuffleBallot(available.filter(id => id !== preferred), random);
  alternatives.sort((a, b) => (offered[a] ?? 0) - (offered[b] ?? 0));
  return shuffleBallot([...featured, ...alternatives.slice(0, 3 - featured.length)], random);
}

export function tallyBallot(round, votes = {}) {
  const counts = { votesFirst: 0, votesSecond: 0 };
  if (round.choices.third) counts.votesThird = 0;
  const eligible = Object.values(round.eligible);
  for (const { uid } of eligible) {
    const choice = Object.hasOwn(votes, uid) ? votes[uid]?.choice : null;
    if (BALLOT_SLOTS.includes(choice) && round.choices[choice]) counts[COUNT_FIELDS[choice]] += 1;
  }
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  return { ...counts, allVoted: total === eligible.length };
}

export function ballotClosed(round, tally, now) {
  return tally.allVoted || Boolean(round.rematchOf && now >= round.voteClosesAt);
}

export function ballotResult(round, votes) {
  const { allVoted, ...counts } = tallyBallot(round, votes);
  const highest = Math.max(...Object.values(counts));
  // Older two-option rounds stored one tie-break slot. Three-option rounds store a full priority order.
  const order = round.tieBreakOrder?.split(",") ?? [round.tieBreakChoice, ...BALLOT_SLOTS];
  const winner = order.find(slot => round.choices[slot] && counts[COUNT_FIELDS[slot]] === highest);
  return { modeId: round.choices[winner], ...counts };
}

export function leadingBallotChoices(round) {
  const counts = BALLOT_SLOTS.filter(slot => round.choices[slot]).map(slot => ({
    modeId: round.choices[slot],
    votes: round.voteResult[COUNT_FIELDS[slot]] ?? 0,
  }));
  const highest = Math.max(...counts.map(choice => choice.votes));
  return counts.filter(choice => choice.votes === highest);
}
