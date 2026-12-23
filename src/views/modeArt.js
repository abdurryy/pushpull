// View data: the still picture and the looping gameplay clip of each round mode, with alt text for each.
// The SVGs come from scripts/drawModeArt.mjs (rules in docs/visual-direction/mode-kit.md), the GIFs from
// scripts/captureModeGifs.mjs (docs/visual-direction/gifs/README.md, #243). The mode name stays live text next
// to the picture, so the alt text describes the mechanic, not the name. clipAlt says what the clip shows (#540), and alt is used
// for the still, also when it replaces the clip under reduced motion (#569).
export const modeArt = {
  "double-snake": {
    src: "/modes/double-snake.svg",
    alt: "Team A's orange snake and Team B's blue snake race head to head towards the same apple.",
    clip: "/modes/double-snake.gif",
    clipAlt: "Team B's blue snake eats the first apple. Team A's orange snake opens a Lucky Box, gets Triple bite and grows three tiles from the next apple.",
  },
  "orchard-sprint": {
    src: "/modes/orchard-sprint.svg",
    alt: "Team A's orange snake and Team B's blue snake race from their start areas towards the apple. Each team has its own tally of five: Team A has three apples so far and Team B has two.",
    clip: "/modes/orchard-sprint.gif",
    clipAlt: "Team B's blue snake hits the wall and goes back to its start. Team A's orange snake eats the apple.",
  },
  wraparound: {
    src: "/modes/wraparound.svg",
    alt: "Team A's orange snake leaves on the right and comes back on the left. Team B's blue snake leaves at the bottom and comes back at the top.",
    clip: "/modes/wraparound.gif",
    clipAlt: "Team A's orange snake leaves through the top edge and comes back at the bottom. Team B's blue snake leaves through the bottom and comes back at the top.",
  },
  "checkpoint-chase": {
    src: "/modes/checkpoint-chase.svg",
    alt: "A dashed route links checkpoints one, two and three to a chequered finish. Team A's orange snake and Team B's blue snake both follow it.",
    clip: "/modes/checkpoint-chase.gif",
    clipAlt: "Each snake clears its own checkpoints one, two and three in order. Team A's orange snake gets there first, and both head for number four.",
  },
  "hot-apple": {
    src: "/modes/hot-apple.svg",
    alt: "Team A's orange snake carries the burning hot apple with a timer ring almost full. Team B's blue snake chases right behind.",
    clip: "/modes/hot-apple.gif",
    clipAlt: "Team A's orange snake grabs the hot apple and keeps moving inside the marked corner, while Team B's blue snake chases close behind.",
  },
  "closing-walls": {
    src: "/modes/closing-walls.svg",
    alt: "Striped walls fill the edge of the board, and a dashed line with arrows shows where the walls close in next. Team A's orange snake and Team B's blue snake are inside.",
    clip: "/modes/closing-walls.gif",
    clipAlt: "A dashed line warns where the wall closes next. Both snakes move inside in time, and the wall closes around them.",
  },
  switcheroo: {
    src: "/modes/switcheroo.svg",
    alt: "A swap sign over Team A's orange snake, whose two arrows point opposite ways after a zigzag. Team B's blue snake steers normally.",
    clip: "/modes/switcheroo.gif",
    clipAlt: "One player on each team gets their directions reversed, so both snakes stop. They move again when that player pushes the other way.",
  },
};
