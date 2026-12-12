// Model rules: count pickups from authoritative events and summarize the completed board.
export function countRoundApples(counts, events) {
  const apples = events.filter(function appleCB(event) { return event.kind === "eat"; });
  if (!apples.length) return counts;
  const next = { ...counts };
  for (const { team } of apples) next[team] += 1;
  return next;
}

export function summarizeRound(round, apples) {
  if (!round?.outcome) return null;
  return {
    winner: round.outcome === "tie" ? null : round.outcome,
    score: round.score,
    apples,
  };
}
