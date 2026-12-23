// Model: turns the finished rounds in a room into rows of the signed-in player's own match history (#30).
import { compareStructural, reaction } from "mobx";

// What the player did, for their points (#680), and who they did it with. A round without counts has no points.
function ownCounts(result, players, { uid, team }) {
  const counts = result.players?.[uid];
  const teammate = players.find(function isTeammateCB(voter) { return voter.team === team && voter.uid !== uid; });
  return counts && teammate ? { counts, teammate: teammate.uid } : {};
}

// The rounds in this room that the player took part in and that were played to the end.
// The round remembers who was on which team, so a later team change can't rewrite an old game.
export function finishedRoundsFor(room, uid) {
  const rows = [];
  for (const [id, result] of Object.entries(room?.roundResults ?? {})) {
    const round = room.match?.rounds?.[id];
    const players = Object.values(round?.eligible ?? {});
    const player = players.find(function isPlayerCB(voter) { return voter.uid === uid; });
    if (!player || !round.voteResult) continue;
    rows.push({
      id,
      modeId: round.voteResult.modeId,
      team: player.team,
      outcome: result.outcome,
      finishedAt: result.finishedAt,
      teamApples: result.teams[player.team].apples,
      teamCancellations: result.teams[player.team].cancellations,
      ...ownCounts(result, players, player),
    });
  }
  return rows;
}

// Side effect between the room and the profile: when the phone's room gets a new result, add it to the history.
// index.jsx connects this once.
export function connectMatchHistory(roomModel, appModel) {
  return reaction(
    function finishedRoundsACB() {
      return roomModel.role === "player" ? finishedRoundsFor(roomModel.room, appModel.user?.uid) : [];
    },
    function addRoundsACB(rows) { rows.forEach(appModel.addMatch, appModel); },
    // Every stick move replaces the room object. Only a new result should run the effect.
    { equals: compareStructural },
  );
}
