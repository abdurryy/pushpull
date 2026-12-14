// Model rules: count pickups from authoritative events and summarize the completed board.
import { HIGHLIGHT_STREAK_TICKS } from "./teamworkEvents.js";

const teams = ["a", "b"];

export function countRoundApples(counts, events) {
  const apples = events.filter(function appleCB(event) { return event.kind === "eat"; });
  if (!apples.length) return counts;
  const next = { ...counts };
  for (const { team } of apples) next[team] += 1;
  return next;
}

function roundHighlight(teamwork) {
  const lateTugs = teams.filter(team => teamwork?.[team]?.lateTug);
  if (lateTugs.length) return { kind: "lateTug", teams: lateTugs };
  const streaks = teams.filter(team => teamwork?.[team]?.longestStreak >= HIGHLIGHT_STREAK_TICKS);
  if (streaks.length) return { kind: "streak", teams: streaks };
}

// The finished round in a form the results screen can show. endCause says why the round ended; a mode
// that doesn't record one gives null, and the screen still shows the winner.
export function summarizeRound(round, apples, teamwork) {
  if (!round?.outcome) return null;
  const highlight = roundHighlight(teamwork);
  return {
    winner: round.outcome === "tie" ? null : round.outcome,
    score: round.score,
    apples,
    endCause: round.endCause ?? null,
    ...(highlight && { highlight }),
  };
}
