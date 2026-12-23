# Mode gameplay GIFs

One short looping clip per round mode, for the mode picker (#136, #540), the vote (#539) and the mode intro (#124). The files live in [`public/modes/`](../../../public/modes/). Each clip shows the moment that makes the mode different. The [still art](../mode-kit.md) (#146) says what a mode looks like, and the clip shows how it plays. The clips have no sound, so the board and its labels carry the whole idea. Issue: #243.

Every clip is real gameplay. A script plays the keyboard board in a browser, holding the same keys a player would. Run it again on the same code and you get the same files, byte for byte.

## Make or update a clip

1. Run `npm run dev`.
2. Run `npm run gifs` for every clip, or `npm run gifs -- wraparound` for one. Set `BASE_URL` if the dev server isn't on port 8080.
3. Open the GIF in a browser and watch it loop at least twice. Then add or update its row below with the size the command prints.

Each clip's moves are in [scripts/modeClips.mjs](../../../scripts/modeClips.mjs). A step holds sticks for some ticks, for example `{ ticks: 4, a: "up", b: "left" }`. To plan a new clip, run `npm run gifs -- <mode> --trace`. It plays the script and prints the heads, apple and score after every tick, without saving a GIF. The recorder is [scripts/captureModeGifs.mjs](../../../scripts/captureModeGifs.mjs).

## Rules for every clip

- **Name:** the mode ID from `src/model/roundModes.js`, such as `double-snake.gif`. One file per mode, all in `public/modes/` next to the mode's still SVG, so the picker and the vote load them from one place (#540). This README stays here with the other visual-direction docs.
- **Source:** the keyboard board at `/demo?mode=<mode-id>`, in a 1280 × 800 browser window. `Math.random` uses seed 7, so the apples and the Lucky Box always land in the same cells. The first apple in Double Snake is at 13, 1 and Hot Apple's is at 7, 4, counted from 0 in the top left corner of the 16 × 9 board.
- **Crop:** only the board, 752 × 423 for every clip. The score bar on `/demo` is left out, because a room round shows the TV scoreboard instead (#692).
- **Timing:** two frames per game tick (200 ms each), so you can see the snakes glide. The last frame holds for 1.6 s before the loop starts again. Clips run 4.6–7.4 seconds.
- **The result stays on the board.** The keyboard board switches to the results screen on the tick a round ends, so a clip always stops before then. The recorder refuses a script that ends the round.
- **Size:** one 128-colour palette per clip, and only the pixels that change are stored in each frame. Every clip is under 200 KB.
- **Motion:** recorded with motion on. With reduced motion, the picker and intro should show the still art instead.

## The clips

Recorded again for #692 (23 December 2026) on the 16 × 9 board. Ticks count from the start of the round, 400 ms each.

| File | Mode | What it shows | Description | Size |
|---|---|---|---|---|
| [double-snake.gif](../../../public/modes/double-snake.gif) | Double Snake (#81) | Ticks 1–12: Team B eats the first apple on tick 4. Team A opens the Lucky Box on tick 6, gets Triple bite and eats the next apple on tick 10 for three tiles. | Both snakes race for apples, and a Lucky Box makes Team A's next apple worth three tiles. | 135 KB (139,175 bytes) |
| [orchard-sprint.gif](../../../public/modes/orchard-sprint.gif) | Orchard Sprint (#83) | Ticks 1–15: Team B steers into the bottom wall on tick 5 and goes back to its start cells. Team A eats the apple on tick 13. | One team crashes and restarts from its start area while the other eats an apple toward its five. | 165 KB (169,886 bytes) |
| [wraparound.gif](../../../public/modes/wraparound.gif) | Wraparound (#84) | Ticks 1–11: Team A leaves through the top edge and comes back at the bottom. Team B leaves through the bottom and comes back at the top. | Both snakes cross an edge and come out on the opposite side. | 116 KB (118,854 bytes) |
| [checkpoint-chase.gif](../../../public/modes/checkpoint-chase.gif) | Checkpoint Chase (#86) | Ticks 1–8: Team A clears A1, A2 and A3 on ticks 2, 4 and 5. Team B clears B1, B2 and B3 on ticks 4, 6 and 7. Each next checkpoint turns into a solid coin. | Each team races through its own numbered checkpoints in order. | 97 KB (100,075 bytes) |
| [hot-apple.gif](../../../public/modes/hot-apple.gif) | Hot Apple (#87) | Ticks 1–15: Team A grabs the burning apple on tick 4. It has to keep moving inside the marked corner, and Team B chases close behind. | One team grabs the apple and holds on while the other team chases it. | 192 KB (197,448 bytes) |
| [closing-walls.gif](../../../public/modes/closing-walls.gif) | Closing Walls (#88) | Ticks 11–21: both snakes start on the outer rows. The dashed line shows the next wall. Both snakes move inside in time, and the wall closes to a 14 × 7 safe area on tick 18. | A dashed line warns where the wall will close, and both snakes get inside before it does. | 145 KB (148,722 bytes) |
| [switcheroo.gif](../../../public/modes/switcheroo.gif) | Switcheroo (#89) | Ticks 18–31: Player 1 is reversed on both teams on tick 24. Both players still push the same way, so the snakes stop for three ticks. Player 1 then pushes the other way, and both snakes move again. | When one player's directions reverse, the team has to adjust to keep moving together. | 128 KB (132,040 bytes) |

The roster follows #81: the seven modes above. Every mode on the roster has a playable keyboard board, so no clip is waiting for a build. Switcheroo's own issue (#89) is still open, but its board is playable at `/demo?mode=switcheroo` and the clip shows that build. The opt-in crate pilot `orchard-sprint-crates` isn't on the roster, so it has no clip.
