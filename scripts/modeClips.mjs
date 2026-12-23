// Dev data (not app code): the scripted moves behind each mode's gameplay GIF (#243), used by captureModeGifs.mjs.
// A clip names its mode, its file, the Math.random seed and a list of steps. Each step holds sticks for some ticks:
// "a"/"b" for both players of a team, "a1"/"a2"/"b1"/"b2" for one player, and null to let go.
// "skip: true" plays a step without filming it, so the clip starts at a later moment of the round.
// The board is 16 × 9. Team A's head starts at 3,4 and Team B's at 12,4. Seed 7 puts the first apple at 13,1.
export const modeClips = [
  {
    mode: "double-snake",
    file: "double-snake.gif",
    seed: 7,
    steps: [
      { ticks: 3, a: "right", b: "up" },
      { ticks: 1, a: "right", b: "right" },
      { ticks: 1, a: "down", b: "right" },
      { ticks: 3, a: "right", b: "down" },
      { ticks: 4, a: "right", b: "left" },
    ],
  },
  {
    mode: "orchard-sprint",
    file: "orchard-sprint.gif",
    seed: 7,
    steps: [
      { ticks: 6, a: "right", b: "down" },
      { ticks: 1, a: "right", b: null },
      { ticks: 3, a: "up", b: null },
      { ticks: 3, a: "right", b: "left" },
      { ticks: 2, a: "down", b: "left" },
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
    mode: "checkpoint-chase",
    file: "checkpoint-chase.gif",
    seed: 7,
    steps: [
      { ticks: 1, a: "right", b: "up" },
      { ticks: 1, a: "right", b: "left" },
      { ticks: 1, a: "up", b: "down" },
      { ticks: 1, a: "up", b: "left" },
      { ticks: 1, a: "right", b: "up" },
      { ticks: 1, a: "down", b: "up" },
      { ticks: 2, a: "down", b: "left" },
    ],
  },
  {
    mode: "hot-apple",
    file: "hot-apple.gif",
    seed: 7,
    steps: [
      { ticks: 1, a: "right", b: "up" },
      { ticks: 5, a: "right", b: "left" },
      { ticks: 1, a: "right", b: "down" },
      { ticks: 2, a: "right", b: "right" },
      { ticks: 3, a: "down", b: "right" },
      { ticks: 3, a: "right", b: "down" },
    ],
  },
  {
    mode: "closing-walls",
    file: "closing-walls.gif",
    seed: 7,
    steps: [
      { ticks: 4, a: "up", b: "down", skip: true },
      { ticks: 6, a: "right", b: "left", skip: true },
      { ticks: 3, a: "right", b: "left" },
      { ticks: 3, a: "down", b: "up" },
      { ticks: 5, a: "left", b: "right" },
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
      { ticks: 2, a: "right", b: "left" },
      { ticks: 5, a1: "left", a2: "right", b1: "right", b2: "left" },
    ],
  },
];
