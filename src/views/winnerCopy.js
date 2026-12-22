// View text: the words on the round winner screen (#635): who won, why, and what stands beside each snake.

// Why the round ended, when one team was ahead.
const reasons = {
  timeout: "Longest snake when time ran out.",
  fullBoard: "Longest snake when the board filled up.",
  orchardFive: "First to eat 5 apples.",
  orchardTimeout: "Most apples when time ran out.",
  checkpointFinish: "First to clear the course.",
  checkpointTimeout: "Most checkpoints when time ran out.",
  hotAppleTimeout: "Held the apple longest.",
};

// The same, when both teams were level: a trivia question then decided the round, or it stayed a draw.
const levelReasons = {
  tiles: { trivia: "Same length, so trivia decided it.", draw: "Both snakes were the same length." },
  crash: { trivia: "Both snakes crashed, so trivia decided it.", draw: "Both snakes crashed." },
  apples: { trivia: "Same number of apples, so trivia decided it.", draw: "Both teams ate the same number of apples." },
  checkpoints: {
    trivia: "Same number of checkpoints, so trivia decided it.", draw: "Both teams cleared the same number of checkpoints.",
  },
  seconds: { trivia: "Same hold time, so trivia decided it.", draw: "Both teams held the apple equally long." },
};

const singularUnits = { tiles: "tile", apples: "apple", checkpoints: "checkpoint" };

export function teamName(team) { return "Team " + team.toUpperCase(); }

function otherTeam(team) { return team === "a" ? "b" : "a"; }

export function winnerTitle(winner, roundNumber) {
  if (winner) return teamName(winner) + " wins round " + roundNumber;
  return "Round " + roundNumber + " is a draw";
}

function crashedTeams(endCause) {
  if (endCause?.kind === "headOn") return ["a", "b"];
  if (endCause?.kind !== "crash") return [];
  return ["a", "b"].filter(function crashedCB(team) { return endCause.teams[team]; });
}

// What the round compared: the unit, each team's value and who crashed.
// A crash, or a mode that doesn't say why its round ended, shows how long the snakes were.
export function comparedInRound(endCause, snakeLengths) {
  const crashed = crashedTeams(endCause);
  if (crashed.length) return { unit: "crash", values: snakeLengths, crashed };
  if (endCause?.pickups) return { unit: "apples", values: endCause.pickups, crashed };
  if (endCause?.progress) return { unit: "checkpoints", values: endCause.progress, crashed };
  if (endCause?.holdSeconds) return { unit: "seconds", values: endCause.holdSeconds, crashed };
  return { unit: "tiles", values: endCause?.lengths ?? snakeLengths, crashed };
}

function crashReason(team, cause) {
  if (cause === "wall") return teamName(team) + " hit the wall.";
  if (cause === "self") return teamName(team) + " ran into its own body.";
  return teamName(team) + " ran into " + teamName(otherTeam(team)) + ".";
}

// One sentence under the heading. No cause, no sentence.
export function winnerReason(endCause, winner) {
  if (!endCause) return null;
  const { unit, values, crashed } = comparedInRound(endCause);
  if (crashed.length === 1) return crashReason(crashed[0], endCause.teams[crashed[0]]);
  const level = crashed.length === 2 || values.a === values.b;
  if (level) return winner ? levelReasons[unit].trivia : levelReasons[unit].draw;
  return reasons[endCause.kind];
}

function crashWords(team, endCause, winner, crashed) {
  if (!crashed.includes(team)) return "Still going";
  if (crashed.length === 2) return team === winner ? "Won the trivia" : "Crashed";
  const cause = endCause.teams[team];
  if (cause === "wall") return "Crashed into the wall";
  if (cause === "self") return "Crashed into itself";
  return "Crashed into " + teamName(otherTeam(team));
}

// The text beside one snake: a number with its unit, or words after a crash.
export function besideSnake(team, endCause, winner, { unit, values, crashed }) {
  if (unit === "crash") return { words: crashWords(team, endCause, winner, crashed) };
  const value = values[team];
  // Hold times always show one decimal, so two close totals never look the same.
  if (unit === "seconds") return { number: value.toFixed(1), unit };
  return { number: String(value), unit: value === 1 ? singularUnits[unit] : unit };
}

// The picture in words, for screen readers: "Team A 9 tiles. Team B 5 tiles."
export function lanesLabel(beside) {
  return ["a", "b"].map(function laneCB(team) {
    const { words, number, unit } = beside[team];
    const text = words ? words[0].toLowerCase() + words.slice(1) : number + " " + unit;
    return teamName(team) + " " + text + ".";
  }).join(" ");
}
