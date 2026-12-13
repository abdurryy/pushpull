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
  if (outcome !== "a" && outcome !== "b") return series;
  if (series.results.some(function alreadyRecordedCB(result) { return result.id === roundId; })) return series;

  const score = { ...series.score, [outcome]: series.score[outcome] + 1 };
  return {
    ...series,
    score,
    results: [...series.results, { id: roundId, index: series.nextRoundIndex, outcome }],
    nextRoundIndex: series.nextRoundIndex + 1,
    winner: score[outcome] === series.winsNeeded ? outcome : null,
  };
}
