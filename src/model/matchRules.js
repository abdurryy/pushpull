// Model rules: create a best-of series and record its round results.
export const MATCH_LENGTHS = [1, 3, 5, 7];
export const DEFAULT_MATCH_LENGTH = 3;

export function createMatchSeries(bestOf = DEFAULT_MATCH_LENGTH) {
  if (!MATCH_LENGTHS.includes(bestOf)) return null;
  return {
    bestOf,
    winsNeeded: (bestOf + 1) / 2,
    score: { a: 0, b: 0 },
    results: [],
    nextRoundIndex: 1,
    winner: null,
  };
}

export function recordMatchRound(series, roundId, outcome) {
  if (!series || series.winner || typeof roundId !== "string" || !roundId) return series;
  if (!["a", "b", "tie", "interrupted"].includes(outcome)) return series;
  if (series.results.some(function alreadyRecordedCB(result) { return result.id === roundId; })) return series;

  const win = outcome === "a" || outcome === "b";
  const score = win ? { ...series.score, [outcome]: series.score[outcome] + 1 } : series.score;
  // A played draw closes a round. A lost connection replays the same round index with a fresh ID.
  return {
    ...series,
    score,
    results: [...series.results, { id: roundId, index: series.nextRoundIndex, outcome }],
    nextRoundIndex: series.nextRoundIndex + Number(outcome !== "interrupted"),
    winner: win && score[outcome] === series.winsNeeded ? outcome : null,
  };
}
