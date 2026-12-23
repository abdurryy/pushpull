// Presenter helper: what the profile and the phone after a round both pass on about the score (#680).
import { SCORE_PARTS, SCORE_ROUNDS } from "../model/playerScore.js";
import { snakeFromText } from "../model/snakeParts.js";

export function scoreProps(model) {
  // A saved snake is a short text, and the views draw it from its parts.
  function toPlayerCB(player) {
    return { ...player, snake: snakeFromText(player.snake), title: model.titles[player.id] };
  }

  return {
    parts: SCORE_PARTS,
    maxRounds: SCORE_ROUNDS,
    average: model.ownPoints,
    players: model.leaderboard.map(toPlayerCB),
    ownTitle: model.ownTitle,
    ownSnake: snakeFromText(model.profile?.snake),
  };
}
