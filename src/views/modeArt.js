// View data: the still picture of each round mode (#146) and the alt text that says what it shows.
// The SVGs come from scripts/drawModeArt.mjs (rules in docs/visual-direction/mode-kit.md). The mode name
// stays live text next to the picture, so the alt text describes the mechanic, not the name.
export const modeArt = {
  "double-snake": {
    src: "/modes/double-snake.svg",
    alt: "Team A's orange snake and Team B's blue snake race head to head towards the same apple.",
  },
  "orchard-sprint": {
    src: "/modes/orchard-sprint.svg",
    alt: "Team A's orange snake and Team B's blue snake race from their start areas towards the apple. Each team has its own tally of five: Team A has three apples so far and Team B has two.",
  },
  wraparound: {
    src: "/modes/wraparound.svg",
    alt: "Team A's orange snake leaves on the right and comes back on the left. Team B's blue snake leaves at the bottom and comes back at the top.",
  },
  "in-sync": {
    src: "/modes/in-sync.svg",
    alt: "Team A's orange snake moves on because both its arrows point the same way. Team B's blue snake has arrows pointing opposite ways, so it waits, paused, next to the apple.",
  },
  "checkpoint-chase": {
    src: "/modes/checkpoint-chase.svg",
    alt: "A dashed route links checkpoints one, two and three to a chequered finish. Team A's orange snake and Team B's blue snake both follow it.",
  },
  "hot-apple": {
    src: "/modes/hot-apple.svg",
    alt: "Team A's orange snake carries the hot apple with a timer ring almost full. Team B's blue snake chases right behind.",
  },
  "closing-walls": {
    src: "/modes/closing-walls.svg",
    alt: "Striped walls fill the edge of the board, and a dashed line with arrows shows where the walls close in next. Team A's orange snake and Team B's blue snake are inside.",
  },
  switcheroo: {
    src: "/modes/switcheroo.svg",
    alt: "A swap sign over Team A's orange snake, whose two arrows point opposite ways after a zigzag. Team B's blue snake steers normally.",
  },
};
