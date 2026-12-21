# Mode gameplay GIFs

One short looping clip per round mode, for the mode picker (#136, #540), the vote (#539) and the mode intro (#124). The files live in [`public/modes/`](../../../public/modes/). Each clip shows the moment that makes the mode different. The [still art](../mode-kit.md) (#146) says what a mode looks like, and the clip shows how it plays. The clips have no sound, so the board and its labels carry the whole idea. Issue: #243.

Every clip is real gameplay. A script plays the keyboard board in a browser, holding the same keys a player would. Run it again on the same code and you get the same files, byte for byte.

## Make or update a clip

1. Run `npm run dev`.
2. Run `npm run gifs` for every clip, or `npm run gifs -- in-sync` for one. Set `BASE_URL` if the dev server isn't on port 8080.
3. Open the GIF in a browser and watch it loop at least twice. Then add or update its row below with the size the command prints.

Each clip's moves are in [scripts/modeClips.mjs](../../../scripts/modeClips.mjs). A step holds sticks for some ticks, for example `{ ticks: 4, a: "up", b: "left" }`. To plan a new clip, run `npm run gifs -- <mode> --trace`. It plays the script and prints the heads, apple and score after every tick, without saving a GIF. The recorder is [scripts/captureModeGifs.mjs](../../../scripts/captureModeGifs.mjs).

## Rules for every clip

- **Name:** the mode ID from `src/model/roundModes.js`, such as `double-snake.gif`. One file per mode, all in `public/modes/` next to the mode's still SVG, so the picker and the vote load them from one place (#540). This README stays here with the other visual-direction docs.
- **Source:** the keyboard board at `/demo?mode=<mode-id>`, in a 1280 × 800 browser window. `Math.random` uses seed 7, so the first apple is always at column 11, row 2 (Hot Apple's starts at 11, 6).
- **Crop:** 752 × 540 for every clip. The board is always 752 × 376, 84 px from the top. The score bar sits above it and the mode's status row (In Sync's waiting reason, Switcheroo's flips) below it. Space a mode doesn't use is the page background, so the board never moves between clips.
- **Timing:** two frames per game tick (180 ms each), so you can see the snakes glide. The last frame holds for 1.6 s before the loop starts again. Clips run 4.3–7.2 seconds.
- **The result stays on the board.** The keyboard board switches to the results screen on the tick a round ends, so a clip always stops before then. The recorder refuses a script that ends the round.
- **Size:** one 128-colour palette per clip, and only the pixels that change are stored in each frame. Every clip is under 150 KB.
- **Motion:** recorded with motion on. With reduced motion, the picker and intro should show the still art instead.

## The clips

Recorded from `main` at `0605ad5` (16 December 2026). Ticks count from the start of the round, 350 ms each.

| File | Mode | What it shows | Description | Size |
|---|---|---|---|---|
| [double-snake.gif](../../../public/modes/double-snake.gif) | Double Snake (#81) | Ticks 1–14: both teams race for the same apple. Team A eats it on tick 11 and grows to four cells. Team B gets there too late and turns away. | Both snakes race for one apple, and Team A gets there first and grows. | 104 KB (106,112 bytes) |
| [orchard-sprint.gif](../../../public/modes/orchard-sprint.gif) | Orchard Sprint (#83) | Ticks 1–14: Team B steers into the bottom wall on tick 6 and goes back to its start cells. Team A eats the apple on tick 11, and its count goes to 1 of 5. | One team crashes and restarts from its start area while the other eats an apple toward its five. | 128 KB (130,949 bytes) |
| [wraparound.gif](../../../public/modes/wraparound.gif) | Wraparound (#84) | Ticks 1–11: Team A leaves through the top edge and comes back at the bottom. Team B leaves through the bottom and comes back at the top. | Both snakes cross an edge and come out on the opposite side. | 91 KB (93,145 bytes) |
| [in-sync.gif](../../../public/modes/in-sync.gif) | In Sync (#85) | Ticks 1–12: Team B's sticks point different ways, then one player lets go, and the snake waits both times. The row under the board gives the reason. Once both push left, it moves. Team A agrees all along and eats the apple. | A snake only moves when both teammates push the same way, and the board says why it is waiting. | 82 KB (84,176 bytes) |
| [checkpoint-chase.gif](../../../public/modes/checkpoint-chase.gif) | Checkpoint Chase (#86) | Ticks 1–8: Team A clears A1 and A2 in order, and the score bar counts 2 of 3. Team B clears B1 and heads for B2. | Each team races through its own numbered checkpoints in order. | 81 KB (82,956 bytes) |
| [hot-apple.gif](../../../public/modes/hot-apple.gif) | Hot Apple (#87) | Ticks 1–16: Team A grabs the apple on tick 7. The score bar's hold count climbs toward 16, and Team B chases close behind. | One team grabs the apple and holds on while the other team chases it. | 132 KB (134,767 bytes) |
| [closing-walls.gif](../../../public/modes/closing-walls.gif) | Closing Walls (#88) | Ticks 11–21: both snakes start on the outer rows. The dashed line shows the next wall and the score bar counts down. Both snakes move inside in time, and the wall closes to a 22 × 10 safe area on tick 18. | A dashed line warns where the wall will close, and both snakes get inside before it does. | 114 KB (116,837 bytes) |
| [switcheroo.gif](../../../public/modes/switcheroo.gif) | Switcheroo (#89) | Ticks 18–31: the row under the board warns that Player 1 is about to flip. On tick 24, Team A's Player 1 is reversed: both players still push right, so the snake stops for three ticks. Player 1 then pushes left, which now means right, and the snake moves again. | When one player's left and right swap, the team has to adjust to keep moving together. | 110 KB (112,901 bytes) |

The roster follows #81: Double Snake plus the seven modes above. Every mode on the roster has a playable keyboard board, so no clip is waiting for a build. Switcheroo's own issue (#89) is still open, but its board is playable at `/demo?mode=switcheroo` and the clip shows that build. The opt-in crate pilot `orchard-sprint-crates` isn't on the roster, so it has no clip.
