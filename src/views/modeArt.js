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
};
