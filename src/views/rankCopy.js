// View copy: how a player's place on the leaderboard is said in words, on the profile and on the join screen (#679).
const PLACES = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"];

export function winsText(count) {
  return count + (count === 1 ? " win" : " wins");
}

// rank is the model's ownRank: { place, score, rival }.
export function rankTitle({ place, score }) {
  if (place) return "You're " + PLACES[place - 1];
  return score === null ? "Play a round to get on the snake" : "You're not on the snake yet";
}

export function rankDetail({ place, rival }) {
  if (!rival) return null;
  const name = place ? rival.displayName : rival.displayName + " in " + PLACES[rival.place - 1];
  if (rival.gap === 0) return "Level with " + name + ".";
  return winsText(rival.gap) + (place === 1 ? " ahead of " : " behind ") + name + ".";
}
