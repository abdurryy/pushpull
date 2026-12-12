// Model: the shared-control moments the TV calls out (#149). Teammates who start pulling apart make a "tug",
// and teammates who push the same way for a few ticks in a row make an "in sync" moment.
// Each moment is one event at the snake's head, like a crash or an apple, so the board and the sound play it once.
// Its direction is the way the board draws it: one of the pulls for a tug, the shared push for in sync.

const TEAMS = ["a", "b"];
// Four ticks is about a second: long enough to be on purpose, short enough to happen in every round.
export const SYNC_TICKS = 4;

export function startTeamwork() {
  return { a: { tugging: false, streak: 0 }, b: { tugging: false, streak: 0 } };
}

// previous: what each team was doing last tick. inputs: each team's two sticks this tick.
// Returns the new state and the events to add. A frozen or missing snake has no moments.
export function teamworkEvents(previous, inputs, round, combineSticks) {
  const state = {};
  const events = [];
  TEAMS.forEach(function checkTeamCB(team) {
    const snake = round?.[team];
    const head = snake?.body?.[0];
    const [first, second] = inputs[team] ?? [];
    if (!head || snake.frozenTicks) {
      state[team] = { tugging: false, streak: 0 };
      return;
    }
    const tugging = Boolean(first && second && !combineSticks(first, second));
    const streak = first && first === second ? previous[team].streak + 1 : 0;
    if (tugging && !previous[team].tugging) events.push({ kind: "tug", team, x: head.x, y: head.y, direction: first });
    if (streak === SYNC_TICKS) events.push({ kind: "sync", team, x: head.x, y: head.y, direction: first });
    state[team] = { tugging, streak };
  });
  return { state, events };
}
