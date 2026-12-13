// View data: the still picture of each round mode (#146) and the alt text that says what it shows.
// The SVGs come from scripts/drawModeArt.mjs (rules in docs/visual-direction/mode-kit.md). The mode name
// stays live text next to the picture, so the alt text describes the mechanic, not the name.
export const modeArt = {
  "double-snake": {
    src: "/modes/double-snake.svg",
    alt: "An orange and a blue snake race head to head towards the same apple.",
  },
  "orchard-sprint": {
    src: "/modes/orchard-sprint.svg",
    alt: "Apples all over the board. Each team has a start area and a tally of five apples: orange has three, blue has two.",
  },
  wraparound: {
    src: "/modes/wraparound.svg",
    alt: "The orange snake leaves on the right and comes back on the left. The blue snake leaves at the bottom and comes back at the top.",
  },
  "in-sync": {
    src: "/modes/in-sync.svg",
    alt: "The orange snake moves on because both its arrows point the same way. The blue snake's arrows point opposite ways, so it waits, paused, next to an apple.",
  },
  "checkpoint-chase": {
    src: "/modes/checkpoint-chase.svg",
    alt: "A dashed route links checkpoints one, two and three to a chequered finish. Both snakes follow the route.",
  },
  "hot-apple": {
    src: "/modes/hot-apple.svg",
    alt: "The orange snake carries a hot apple with a timer ring almost full. The blue snake chases right behind.",
  },
  "closing-walls": {
    src: "/modes/closing-walls.svg",
    alt: "Striped walls fill the edge of the board, and a dashed line with arrows shows where the walls close in next.",
  },
  switcheroo: {
    src: "/modes/switcheroo.svg",
    alt: "A swap sign over the orange snake, whose two arrows point opposite ways after a zigzag. The blue snake steers normally.",
  },
};
