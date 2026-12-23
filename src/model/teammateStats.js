// Model rules: count what each player does during a round (#680), so their points can say how good they are to play with.
const TEAMS = ["a", "b"];
const LATE_SECONDS = 10;
// A teammate who picks the same way within about a second followed the turn.
const FOLLOW_TICKS = 4;

// pulls: started pulling apart. fixes: ended it. scored: steered the right way when the team scored.
// crashes: steered into a crash. followed: turns the teammate followed.
export const PLAYER_COUNTS = [
  "pulls", "fixes", "scored", "teamScores", "landed", "wasted", "crashes", "lateScores", "turns", "followed",
];

function newPlayer() {
  const player = { stick: null, turn: null };
  for (const name of PLAYER_COUNTS) player[name] = 0;
  return player;
}

// Players are kept by seat key, so a player who leaves never hands their counts to somebody else.
export function startTeammateStats() {
  return {};
}

// A score is an eaten apple, a cleared checkpoint, or picking up the hot apple or reaching its target.
export function countScores(before, round, team) {
  const eaten = round.stepEvents.filter(event => event.kind === "eat" && event.team === team).length;
  const cleared = round.progress ? Math.max(0, round.progress[team] - before.progress[team]) : 0;
  const carries = round.carrier === team;
  const pickedUp = carries && before.carrier !== team;
  const reachedTarget = carries && Boolean(round.target?.reached && !before.target?.reached);
  return eaten + cleared + Number(pickedUp) + Number(reachedTarget);
}

// The snake can score without moving, by tagging a checkpoint. Both teammates have to aim at it for that.
function steeredRight(stick, before, snake) {
  const [head, lastHead] = [snake.body[0], before.body[0]];
  const moved = head?.x !== lastHead?.x || head?.y !== lastHead?.y;
  return moved ? stick === snake.heading : Boolean(stick);
}

// A turn is a way neither teammate was steering. It is followed when the teammate picks it soon after.
function countTurn(player, stick, teammateStick, changed, teammateChanged) {
  if (player.turn && teammateChanged && !changed && teammateStick === player.turn.direction) {
    player.followed += 1;
    player.turn = null;
  }
  if (player.turn) player.turn = player.turn.ticksLeft > 1 ? { ...player.turn, ticksLeft: player.turn.ticksLeft - 1 } : null;
  if (changed && !teammateChanged && stick && stick !== teammateStick) {
    player.turns += 1;
    player.turn = { direction: stick, ticksLeft: FOLLOW_TICKS };
  }
}

// stats: the counts so far. before and round: the board before and after this tick.
// teamwork and nextTeamwork: teamworkEvents' state before and after it, which knows if a team pulls apart.
export function teammateStats(stats, { seats, inputs, taps, before, round, teamwork, nextTeamwork, seconds }) {
  const next = { ...stats };
  for (const team of TEAMS) {
    // Without a teammate there is nothing to count.
    if (seats[team].length !== 2) continue;
    const snake = round[team];
    const sticks = inputs[team].map(stick => stick ?? null);
    const players = seats[team].map(key => ({ ...(stats[key] ?? newPlayer()) }));
    const changed = players.map((player, index) => player.stick !== sticks[index]);
    const onlyOneChanged = changed[0] !== changed[1];
    const crash = round.stepEvents.find(event => event.kind === "crash" && event.team === team);
    const wasPulling = teamwork[team].tugging;
    const isPulling = nextTeamwork[team].tugging;
    // A frozen or crashed snake stops the pulling too, but then nobody fixed it.
    const stoppedPulling = wasPulling && !isPulling && !snake.frozenTicks && !crash;
    const scores = countScores(before, round, team);

    players.forEach(function countPlayerCB(player, index) {
      const stick = sticks[index];
      const didIt = onlyOneChanged && changed[index];
      if (didIt && isPulling && !wasPulling) player.pulls += 1;
      if (didIt && stoppedPulling) player.fixes += 1;
      player.teamScores += scores;
      if (scores && steeredRight(stick, before[team], snake)) {
        player.scored += scores;
        if (seconds <= LATE_SECONDS) player.lateScores += scores;
      }
      if (crash && stick === crash.heading) player.crashes += 1;
      countTurn(player, stick, sticks[1 - index], changed[index], changed[1 - index]);
      player.stick = stick;
      const key = seats[team][index];
      for (const tap of taps) {
        if (tap.seatKey === key) player[tap.landed ? "landed" : "wasted"] += 1;
      }
      next[key] = player;
    });
  }
  return next;
}

// The counts to save, by player. In a room the seat key is the seat and the player's id, as in "s1:uid".
export function playerCounts(stats) {
  const players = {};
  for (const [key, player] of Object.entries(stats)) {
    const uid = key.split(":").at(-1);
    players[uid] = Object.fromEntries(PLAYER_COUNTS.map(name => [name, player[name]]));
  }
  return players;
}
