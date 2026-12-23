// Model rules: how many points a round gives a player, and their average over their last rounds (#680).
// The numbers are a first guess. Change them here after real games.
export const SCORE_ROUNDS = 50;
export const ROUNDS_FOR_SCORE = 10;
const READING = { most: 300, start: 150, fix: 30, pull: -30 };
const WINNING = { most: 250, tie: 125 };
const SCORING = { most: 250, teamNeverScored: 125 };
const ABILITIES = { most: 200, landed: 60, wasted: -20 };

// The four parts, in the order they are always shown. Winning also has the points for a tie.
export const SCORE_PARTS = [
  { id: "reading", most: READING.most },
  { id: "winning", ...WINNING },
  { id: "scoring", most: SCORING.most },
  { id: "abilities", most: ABILITIES.most },
];

function limit(points, most) {
  return Math.max(0, Math.min(most, points));
}

function winningPoints({ outcome, team }) {
  if (outcome === "tie") return WINNING.tie;
  return outcome === team ? WINNING.most : 0;
}

function scoringPoints({ scored, teamScores }) {
  if (!teamScores) return SCORING.teamNeverScored;
  return limit(Math.round(SCORING.most * scored / teamScores), SCORING.most);
}

function addParts(parts) {
  return SCORE_PARTS.reduce(function addCB(sum, { id }) { return sum + parts[id]; }, 0);
}

// One saved round's points: { total, reading, winning, scoring, abilities }. Null for a round from before #680.
export function roundPoints(match) {
  const { counts } = match;
  if (!counts) return null;
  const parts = {
    reading: limit(READING.start + counts.fixes * READING.fix + counts.pulls * READING.pull, READING.most),
    winning: winningPoints(match),
    scoring: scoringPoints(counts),
    abilities: limit(counts.landed * ABILITIES.landed + counts.wasted * ABILITIES.wasted, ABILITIES.most),
  };
  return { total: addParts(parts), ...parts };
}

// The rounds the score is made of: the newest ones that have counts.
export function scoreRounds(matches) {
  return matches.filter(match => match.counts)
    .sort(function newestFirstCB(first, second) { return second.finishedAt - first.finishedAt; })
    .slice(0, SCORE_ROUNDS);
}

// Rounds the parts down, then gives the points that are missing to the parts that lost the most.
// That way the four parts on screen always add up to the score.
function wholeParts(averages, total) {
  const parts = {};
  for (const { id } of SCORE_PARTS) parts[id] = Math.floor(averages[id]);
  const mostLost = SCORE_PARTS.slice().sort(function lostCB(first, second) {
    return (averages[second.id] - parts[second.id]) - (averages[first.id] - parts[first.id]);
  });
  for (const { id } of mostLost.slice(0, total - addParts(parts))) parts[id] += 1;
  return parts;
}

// The player's score: the average of their last rounds, as { total, reading, winning, scoring, abilities }.
// Null until they have played enough rounds.
export function averagePoints(matches) {
  const rounds = scoreRounds(matches).map(roundPoints);
  if (rounds.length < ROUNDS_FOR_SCORE) return null;
  const averages = {};
  for (const { id } of SCORE_PARTS) {
    averages[id] = rounds.reduce(function addCB(sum, points) { return sum + points[id]; }, 0) / rounds.length;
  }
  const total = Math.round(addParts(averages));
  return { total, ...wholeParts(averages, total) };
}
