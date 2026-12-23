// Presenter helper: what the profile and the phone after a round both pass on about the score (#680).
import { SCORE_PARTS, SCORE_ROUNDS } from "../model/playerScore.js";

export function scoreProps(model) {
  return {
    parts: SCORE_PARTS,
    maxRounds: SCORE_ROUNDS,
    average: model.ownPoints,
    players: model.leaderboardPlayers,
    ownTitle: model.ownTitle,
    ownSnake: model.ownSnake,
  };
}
