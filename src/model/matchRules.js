// Model rules: create a best-of series and record its round results.
export const MATCH_LENGTHS = [1, 3, 5, 7];
export const DEFAULT_MATCH_LENGTH = 3;

export const MATCH_PRESETS = [
  { id: "quick", label: "Quick", bestOf: 1, featuredModeId: "double-snake", useWeather: false },
  { id: "standard", label: "Standard", bestOf: 3, featuredModeId: null, useWeather: true },
  { id: "extended", label: "Extended", bestOf: 5, featuredModeId: "orchard-sprint", useWeather: true },
];

export function getMatchPreset(id) {
  return MATCH_PRESETS.find(function presetCB(preset) { return preset.id === id; });
}

export function createMatchSeries(bestOf = DEFAULT_MATCH_LENGTH, playlist, playlistFormat) {
  if (!MATCH_LENGTHS.includes(bestOf)) return null;
  return {
    bestOf,
    winsNeeded: (bestOf + 1) / 2,
    score: { a: 0, b: 0 },
    results: [],
    nextRoundIndex: 1,
    winner: null,
    ...(playlist?.length && { playlist: [...playlist], playlistFormat }),
  };
}

// Draws advance the series and can take it past the length of the initial queue.
export function nextPlaylistMode(series) {
  if (series?.winner || !series?.playlist?.length) return null;
  return series.playlist[(series.nextRoundIndex - 1) % series.playlist.length];
}

// modeId is optional: it names the mode the round was played in, for the match summary (#99).
export function recordMatchRound(series, roundId, outcome, modeId = null) {
  if (!series || series.winner || typeof roundId !== "string" || !roundId) return series;
  if (!["a", "b", "tie", "interrupted"].includes(outcome)) return series;
  if (series.results.some(function alreadyRecordedCB(result) { return result.id === roundId; })) return series;

  const win = outcome === "a" || outcome === "b";
  const score = win ? { ...series.score, [outcome]: series.score[outcome] + 1 } : series.score;
  // A played draw closes a round. A lost connection replays the same round index with a fresh ID.
  return {
    ...series,
    score,
    results: [...series.results, { id: roundId, index: series.nextRoundIndex, outcome, modeId }],
    nextRoundIndex: series.nextRoundIndex + Number(outcome !== "interrupted"),
    winner: win && score[outcome] === series.winsNeeded ? outcome : null,
  };
}

// The finished match in a form the summary screen can show: the winner, the wins and every round that was
// played to the end, in order. Interrupted rounds were replayed under the same number, so they are left out.
export function summarizeMatch(series) {
  if (!series?.winner) return null;
  const rounds = series.results.filter(function playedCB(result) { return result.outcome !== "interrupted"; });
  return {
    winner: series.winner,
    score: series.score,
    bestOf: series.bestOf,
    rounds: rounds.map(function roundCB({ index, outcome, modeId }) {
      return { index, winner: outcome === "tie" ? null : outcome, modeId };
    }),
  };
}
