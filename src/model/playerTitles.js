// Model rules: the titles for the top three on the leaderboard, each for what that player stands out most in (#680).
import { scoreRounds } from "./playerScore.js";

// One title per number, in the order that settles a tie.
// fixed: mind-reading teammate. landed: ability abuser. crashes: tactical teammate. scored: apple magnet.
// followed: natural captain. late: last-second hero. teammates: wins with anyone.
export const TITLE_IDS = ["fixed", "landed", "crashes", "scored", "followed", "late", "teammates"];
const TITLED_PLAYERS = 3;
// Equal numbers can end up a hair apart after dividing, and that must not look like standing out.
const NO_DIFFERENCE = 1e-9;

function sum(numbers) {
  return numbers.reduce(function addCB(total, number) { return total + number; }, 0);
}

function average(numbers) {
  return sum(numbers) / numbers.length;
}

function share(part, whole) {
  return whole ? part / whole : 0;
}

// The player's number for each title, from the same rounds as their score.
export function titleNumbers(matches) {
  const rounds = scoreRounds(matches);
  function total(name) { return sum(rounds.map(match => match.counts[name])); }
  const won = rounds.filter(match => match.outcome === match.team);
  return {
    fixed: share(total("fixes"), sum(rounds.map(match => match.teamCancellations))),
    landed: share(total("landed"), rounds.length),
    crashes: share(total("crashes"), rounds.length),
    scored: share(total("scored"), rounds.length),
    followed: share(total("followed"), total("turns")),
    late: share(total("lateScores"), rounds.length),
    teammates: new Set(won.map(match => match.teammate)).size,
  };
}

// How far a player is from the top ten's average, counted in how much the top ten usually differ
// (the standard deviation). That makes a share and a number of crashes possible to compare.
function standsOut(numbers, id, rows) {
  const all = rows.map(row => row.titleNumbers[id]);
  const middle = average(all);
  const usual = Math.sqrt(average(all.map(number => (number - middle) ** 2)));
  if (usual < NO_DIFFERENCE) return 0;
  const difference = (numbers[id] - middle) / usual;
  // Fewest crashes is best.
  return id === "crashes" ? -difference : difference;
}

// rows: the top ten, best first. Returns { playerId: titleId } for the top three.
// The player who stands out most takes that title. Then the rest compare again without them and without it.
export function pickTitles(rows) {
  const titles = {};
  let players = rows.slice(0, TITLED_PLAYERS);
  let free = TITLE_IDS;
  while (players.length) {
    let best = null;
    for (const id of free) {
      for (const player of players) {
        const amount = standsOut(player.titleNumbers, id, rows);
        if (!best || amount > best.amount) best = { amount, id, player };
      }
    }
    titles[best.player.id] = best.id;
    players = players.filter(player => player !== best.player);
    free = free.filter(id => id !== best.id);
  }
  return titles;
}

// The title a player is closest to, compared with the top ten in the same way.
export function bestTitle(numbers, rows) {
  if (!rows.length) return null;
  return TITLE_IDS.reduce(function betterCB(best, id) {
    return standsOut(numbers, id, rows) > standsOut(numbers, best, rows) ? id : best;
  });
}
