// Model: chooses available modes and counts one ballot per eligible player.
export function chooseBallotModes(modeIds, random = Math.random) {
  const remaining = [...new Set(modeIds)];
  if (remaining.length < 2) return remaining;
  const first = remaining.splice(Math.floor(random() * remaining.length), 1)[0];
  return [first, remaining[Math.floor(random() * remaining.length)]];
}

export function tallyBallot(round, votes = {}) {
  let votesFirst = 0;
  let votesSecond = 0;
  const eligible = Object.values(round.eligible);
  for (const { uid } of eligible) {
    const choice = Object.hasOwn(votes, uid) ? votes[uid]?.choice : null;
    if (choice === "first") votesFirst += 1;
    if (round.choices.second && choice === "second") votesSecond += 1;
  }
  return { votesFirst, votesSecond, allVoted: votesFirst + votesSecond === eligible.length };
}

export function ballotClosed(round, tally, now) {
  return tally.allVoted || now >= round.voteClosesAt;
}

export function ballotResult(round, votes) {
  const { votesFirst, votesSecond } = tallyBallot(round, votes);
  // The host draws the tie-break slot before opening the ballot. An empty ballot is a 0–0 tie.
  let winner = round.choices.second ? round.tieBreakChoice : "first";
  if (votesFirst > votesSecond) winner = "first";
  if (votesSecond > votesFirst) winner = "second";
  return { modeId: round.choices[winner], votesFirst, votesSecond };
}
