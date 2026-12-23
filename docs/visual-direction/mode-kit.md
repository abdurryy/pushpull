# Mode art kit

One still per round mode, so players can tell the modes apart before they read a name (#146). The mode picker (#136) and the mode intro (#124) show them. This page sets the shared rules: a new still that follows them will look like it belongs with the others.

It builds on the artwork scale in [README.md](README.md) and the board rules in [design.md](../design.md). It changes no tokens.

![The seven mode stills on /components, with their names as live text](images/mode-art.png)

## The frame

- **Every still uses a 24 × 12 export grid.** The live game board uses 16 × 9 cells (`COLUMNS` and `ROWS` in `src/model/doubleSnakeRules.js`). No border, no background outside the board and no crop: every still shows the whole board, so the tiles line up in a picker.
- **10 units per cell.** The SVG's `viewBox` is `0 0 240 120`, so a cell's top-left corner is at `x * 10, y * 10`.
- **Safe area:** keep the mechanic inside the middle 22 × 10 cells, unless the edge is the mechanic (Wraparound's gates, Closing Walls' walls). The picker rounds the corners with `--radius`, so nothing important sits in the corner cells.
- **The View owns the shape:** the image fills its slot with `aspect-ratio: 2 / 1` and `border-radius: var(--radius)`. The SVG has square corners.

## Palette

Only token colours, the same ones the live board uses. The export script reads them from `src/styles/tokens.css`, so a token change updates the art when you run it again.

| Part | Token |
|---|---|
| Floor, grid lines and dots | `--color-board`, `--color-board-dot` |
| Team A and Team B snakes | `--color-team-a`, `--color-team-b` |
| Team areas and tallies | `--color-team-a-soft`, `--color-team-b-soft` |
| Eyes, marks and outlines | `--color-surface`, `--color-ink`, `--color-muted` |
| Apples | The apple from `src/views/pickupArt.js` (`--color-apple`, `--color-success`), and the flame behind a hot one (`--color-lucky`) |
| Walls | `--color-sunken` with `--color-muted` stripes |

Team A is always orange and Team B always blue, as on every screen. The art never uses colour as the only clue: each mechanic also has a shape (a dashed line, an arrow, a ring, stripes).

## Shapes everyone shares

The stills reuse a small set of marks, so a player learns them once.

| Mark | Means | Used in |
|---|---|---|
| Snake: a thick rounded line with a snout and two eyes | A team's snake, the head shows where it goes | All |
| Apple | Something to eat or carry. Like the model, a board has one apple at a time. | Every mode but Checkpoint Chase |
| Flame behind the apple | This apple is hot: carry it, don't eat it | Hot Apple |
| Round coin with an ink edge | A checkpoint, the same shape as on the live board | Checkpoint Chase |
| Small chevron next to a head | One player's stick | Switcheroo |
| Dashed line | Something that will happen: a route, the next wall | Checkpoint Chase, Closing Walls |
| Striped cells | A wall you can't enter | Closing Walls |
| White badge with an ink symbol | A state that changes the controls (swapped) | Switcheroo |

## What each still shows

Each still shows the one thing that only that mode has. It never shows a rule the mode doesn't have (the issue's out-of-scope rule): for example, never more than one apple on the board.

| Mode | The mechanic in the picture |
|---|---|
| Double Snake | Two snakes head to head, racing to the same apple. |
| Orchard Sprint | Each team's start area and a five-apple tally per team, with both snakes racing for the apple. |
| Wraparound | Both snakes cut in two by the edges: one leaves on the right and comes back on the left, the other leaves at the bottom and comes back at the top. |
| Checkpoint Chase | Checkpoint coins with dots for their order, a dashed route and a chequered finish. |
| Hot Apple | Team A carries the burning apple with a hold timer around it, and Team B chases right behind. |
| Closing Walls | Striped walls around the edge, and a dashed line where the wall closes in next. |
| Switcheroo | A swap badge over Team A's snake, its sticks pointing opposite ways, and the zigzag it leaves behind. |

## Export rules

- **SVG only**, made by `scripts/drawModeArt.mjs` and saved in `public/modes/<mode-id>.svg`. Run `npm run art` after a change and commit the SVGs with the script.
- **Light:** each file stays under 8 KB. The floor's grid and dots are one SVG pattern, and the apple is drawn once and reused.
- **No text in the art.** Mode names, goals and rules stay live text in the View (the README's mode card), so they can be translated, read by a screen reader and sized for the TV. Checkpoint order is shown with dots, not numbers.
- **No fonts, photos, gradients, shadows or glow,** as design.md says for the board.
- **Original only:** drawn for Push/Pull from the board's own shapes. No art, logos or characters from other games.

## Alt text

The art carries meaning, so every still has an alt text that says what the picture shows, not the mode name (the name is live text next to it). The texts live with the image paths in `src/views/modeArt.js`. Write them as one sentence about the mechanic, and name each team with its colour, because colour alone means nothing to a screen reader. For example: "Team A's orange snake and Team B's blue snake race head to head towards the same apple."

## Checking a still

1. Run `npm run art`, then `npm run dev`, and open `/components`. The Mode art section shows every still.
2. Check every file is under 8 KB: `ls -l public/modes`.
3. Take screenshots at a small phone and a TV: `npm run shots -- "/components" --sizes=phone-small,tv`. Every mark should still be clear at the phone's tile size.
4. Cover the names and ask a teammate which mechanic each still shows.
