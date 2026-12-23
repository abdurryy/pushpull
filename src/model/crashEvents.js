// Model: the crash event every mode emits, so the board can draw a different effect for each kind of crash (#664).

// cause is "wall", "self", "rival" or "headOn". heading is where the snake tried to go, and body is the snake
// before the move: the board needs both, because a snake that hit the wall is already back at its start.
// endsRound says the round ends on this crash, so the board keeps its effect up until the results open.
export function crashEvent(team, before, cause, heading, endsRound = false) {
  return { kind: "crash", team, ...before.body[0], cause, heading: heading ?? before.heading, body: before.body, endsRound };
}
