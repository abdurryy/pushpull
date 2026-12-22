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
    clipAlt: "Both snakes race for one apple. Team A's orange snake gets there first and grows, and Team B's blue snake turns away.",
  },
  "orchard-sprint": {
    src: "/modes/orchard-sprint.svg",
    alt: "Team A's orange snake and Team B's blue snake race from their start areas towards the apple. Each team has its own tally of five: Team A has three apples so far and Team B has two.",
    clip: "/modes/orchard-sprint.gif",
    clipAlt: "Team B's blue snake hits the wall and goes back to its start. Team A's orange snake eats the apple, and its count goes to 1 of 5.",
  },
  wraparound: {
    src: "/modes/wraparound.svg",
    alt: "Team A's orange snake leaves on the right and comes back on the left. Team B's blue snake leaves at the bottom and comes back at the top.",
    clip: "/modes/wraparound.gif",
    clipAlt: "Team A's orange snake leaves through the top edge and comes back at the bottom. Team B's blue snake leaves through the bottom and comes back at the top.",
  },
  "in-sync": {
    src: "/modes/in-sync.svg",
    alt: "Team A's orange snake moves on because both its arrows point the same way. Team B's blue snake has arrows pointing opposite ways, so it waits, paused, next to the apple.",
    clip: "/modes/in-sync.gif",
    clipAlt: "Team B's blue snake waits while its two players push different ways, and moves once both push left. Team A's orange snake agrees all along and eats the apple.",
  },
  "checkpoint-chase": {
    src: "/modes/checkpoint-chase.svg",
    alt: "A dashed route links checkpoints one, two and three to a chequered finish. Team A's orange snake and Team B's blue snake both follow it.",
    clip: "/modes/checkpoint-chase.gif",
    clipAlt: "Team A's orange snake clears checkpoints A1 and A2 in order, and the score counts 2 of 3. Team B's blue snake clears B1 and heads for B2.",
  },
  "hot-apple": {
    src: "/modes/hot-apple.svg",
    alt: "Team A's orange snake carries the hot apple with a timer ring almost full. Team B's blue snake chases right behind.",
    clip: "/modes/hot-apple.gif",
    clipAlt: "Team A's orange snake grabs the apple, and its hold count climbs while Team B's blue snake chases close behind.",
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
    clipAlt: "One of Team A's players gets left and right swapped, so the orange snake stops until that player pushes the other way. Team B's blue snake steers normally.",
  },
};
