// Model rules: count pickups from authoritative events and summarize the completed board.
export function countRoundApples(counts, events) {
  const apples = events.filter(function appleCB(event) { return event.kind === "eat"; });
  if (!apples.length) return counts;
  const next = { ...counts };
  for (const { team } of apples) next[team] += 1;
  return next;
}

// The finished round in a form the results screen can show. endCause says why the round ended; a mode
// that doesn't record one gives null, and the screen still shows the winner.
export function summarizeRound(round, apples) {
  if (!round?.outcome) return null;
  return {
    winner: round.outcome === "tie" ? null : round.outcome,
    score: round.score,
    apples,
    endCause: round.endCause ?? null,
  };
}
