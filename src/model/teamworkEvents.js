// Model: the shared-control moments the TV calls out (#149). Teammates who start pulling apart make a "tug",
// and teammates who push the same way for a few ticks in a row make an "in sync" moment.
// Each moment is one event at the snake's head, like a crash or an apple, so the board and the sound play it once.
// Its direction is the way the board draws it: one of the pulls for a tug, the shared push for in sync.

const TEAMS = ["a", "b"];
// Four ticks is about a second: long enough to be on purpose, short enough to happen in every round.
export const SYNC_TICKS = 4;
export const HIGHLIGHT_STREAK_TICKS = 2 * SYNC_TICKS;
const LATE_TUG_SECONDS = 3;

export function startTeamwork() {
  const team = { tugging: false, tugs: 0, streak: 0, longestStreak: 0, lateTug: false };
  return { a: { ...team }, b: { ...team } };
}

// previous: what each team was doing last tick. inputs: each team's two sticks this tick.
// Returns the new state and the events to add. A frozen or missing snake has no moments.
export function teamworkEvents(previous, inputs, round, combineSticks, seconds = Infinity) {
  const state = {};
  const events = [];
  TEAMS.forEach(function checkTeamCB(team) {
    const last = previous[team];
    const snake = round?.[team];
    const head = snake?.body?.[0];
    const [first, second] = inputs[team] ?? [];
    if (!head || snake.frozenTicks) {
      state[team] = { ...last, tugging: false, streak: 0 };
      return;
    }
    const tugging = Boolean(first && second && !combineSticks(first, second));
    const streak = first && first === second ? Math.min(last.streak + 1, HIGHLIGHT_STREAK_TICKS) : 0;
    const newTug = tugging && !last.tugging;
    if (newTug) events.push({ kind: "tug", team, x: head.x, y: head.y, direction: first });
    if (streak === SYNC_TICKS) events.push({ kind: "sync", team, x: head.x, y: head.y, direction: first });
    const crashed = round.stepEvents?.some(event => event.kind === "crash" && event.team === team);
    state[team] = {
      tugging,
      tugs: last.tugs + Number(newTug),
      streak,
      longestStreak: crashed ? last.longestStreak : Math.max(last.longestStreak, streak),
      lateTug: last.lateTug || Boolean(!crashed && newTug && seconds > 0 && seconds <= LATE_TUG_SECONDS),
    };
  });
  return { state, events };
}
