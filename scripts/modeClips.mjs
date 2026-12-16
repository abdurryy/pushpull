// Dev data (not app code): the scripted moves behind each mode's gameplay GIF (#243), used by captureModeGifs.mjs.
// A clip names its mode, its file, the Math.random seed and a list of steps. Each step holds sticks for some ticks:
// "a"/"b" for both players of a team, "a1"/"a2"/"b1"/"b2" for one player, and null to let go.
// "skip: true" plays a step without filming it, so the clip starts at a later moment of the round.
// Both snakes start on row 6, Team A's head at x 4 and Team B's at x 19. Seed 7 puts the first apple at 11,2.
export const modeClips = [
  {
    mode: "double-snake",
    file: "double-snake.gif",
    seed: 7,
    steps: [
      { ticks: 2, a: "right", b: "left" },
      { ticks: 2, a: "right", b: "up" },
      { ticks: 2, a: "right", b: null },
      { ticks: 1, a: "right", b: "left" },
      { ticks: 4, a: "up", b: "left" },
      { ticks: 3, a: "right", b: "down" },
    ],
  },
  {
    mode: "orchard-sprint",
    file: "orchard-sprint.gif",
    seed: 7,
    steps: [
      { ticks: 6, a: "right", b: "down" },
      { ticks: 1, a: "right", b: null },
      { ticks: 4, a: "up", b: null },
      { ticks: 3, a: "right", b: "left" },
    ],
  },
  {
    mode: "wraparound",
    file: "wraparound.gif",
    seed: 7,
    steps: [
      { ticks: 2, a: "right", b: "left" },
      { ticks: 9, a: "up", b: "down" },
    ],
  },
  {
    mode: "in-sync",
    file: "in-sync.gif",
    seed: 7,
    steps: [
      { ticks: 4, a: "right", b1: "left", b2: "up" },
      { ticks: 3, a: "right", b1: "left", b2: null },
      { ticks: 4, a: "up", b: "left" },
      { ticks: 1, a: "right", b: "left" },
    ],
  },
  {
    mode: "checkpoint-chase",
    file: "checkpoint-chase.gif",
    seed: 7,
    steps: [
      { ticks: 3, a: "right", b: null },
      { ticks: 3, a: "up", b: "left" },
      { ticks: 2, a: "right", b: "up" },
    ],
  },
  {
    mode: "hot-apple",
    file: "hot-apple.gif",
    seed: 7,
    steps: [
      { ticks: 2, a: "right", b: "up" },
      { ticks: 5, a: "right", b: "left" },
      { ticks: 1, a: "up", b: "left" },
      { ticks: 3, a: "up", b: "up" },
      { ticks: 5, a: "left", b: "left" },
    ],
  },
  {
    mode: "closing-walls",
    file: "closing-walls.gif",
    seed: 7,
    steps: [
      { ticks: 5, a: "up", b: "down", skip: true },
      { ticks: 1, a: "up", b: null, skip: true },
      { ticks: 4, a: null, b: null, skip: true },
      { ticks: 4, a: "right", b: "left" },
      { ticks: 3, a: "down", b: "up" },
      { ticks: 4, a: "right", b: "left" },
    ],
  },
  {
    mode: "switcheroo",
    file: "switcheroo.gif",
    seed: 7,
    steps: [
      { ticks: 17, a: null, b: null, skip: true },
      { ticks: 3, a: "up", b: "down" },
      { ticks: 4, a: "right", b: "left" },
      { ticks: 2, a: "right", b: "up" },
      { ticks: 5, a1: "left", a2: "right", b: "up" },
    ],
  },
];
