// View copy: how a round's points are said in words, on the profile and on the phone after a round (#680).
export const PART_NAMES = {
  reading: "Reading your teammate", winning: "Winning", scoring: "Scoring", abilities: "Abilities",
};
const RESULT_LABELS = { win: "Won", loss: "Lost", tie: "Tied" };
const WINNING_REASONS = { win: "Your team won.", loss: "Your team lost.", tie: "It was a tie." };

export function pointsText(count) {
  return count + (count === 1 ? " point" : " points");
}

function times(count) {
  return count === 1 ? "once" : count + " times";
}

function readingReason({ fixes, pulls }) {
  if (fixes && pulls) return "You fixed it " + times(fixes) + ", but started pulling apart " + times(pulls) + ".";
  if (fixes) return "You fixed it " + times(fixes) + " and never started pulling apart.";
  if (pulls) return "You started pulling apart " + times(pulls) + " and never fixed it.";
  return "You never started pulling apart, and never fixed it either.";
}

function scoringReason({ scored, teamScores }) {
  if (!teamScores) return "Your team never scored, so you get half.";
  if (teamScores === 1) return scored ? "You steered the right way for your team's only score." : "You didn't steer the right way for your team's only score.";
  return "You steered the right way for " + scored + " of your team's " + teamScores + " scores.";
}

function abilitiesReason({ landed, wasted }) {
  if (!landed && !wasted) return "You didn't use any.";
  return (landed || "None") + " landed, " + (wasted || "none") + " wasted.";
}

// Why the player got their points in a round, one sentence for each part.
export function roundReasons({ result, counts }) {
  return {
    reading: readingReason(counts),
    winning: WINNING_REASONS[result],
    scoring: scoringReason(counts),
    abilities: abilitiesReason(counts),
  };
}

// How each part works, for "How the score works".
export function partExplanations(parts) {
  const winning = parts.find(function isWinningCB({ id }) { return id === "winning"; });
  return {
    reading: "You lose points when you start pulling apart, and win them back when you're the one who fixes it.",
    winning: winning.most + " for a win and " + winning.tie + " for a tie.",
    scoring: "How often you were steering the right way when your team scored.",
    abilities: "Points for every ability you tap that lands. A wasted tap costs a little.",
  };
}

// Both are points from the model with a total. average is null until the player has a score.
export function averageText(points, average) {
  if (!average) return null;
  const gap = points.total - average.total;
  if (gap === 0) return "Same as your average";
  return Math.abs(gap) + (gap > 0 ? " above" : " below") + " your average";
}

export function resultText({ result, finishedAt }) {
  const date = new Date(finishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  // The no-break space keeps "23 Dec" together on a narrow phone.
  return RESULT_LABELS[result] + ", " + date.replace(" ", "\u00a0");
}
