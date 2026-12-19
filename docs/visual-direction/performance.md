# How smoothly the board paints

Measured on 18 December 2026 for [#152](https://github.com/abdurryy/pushpull/issues/152). The question: do the richer board graphics (screen shake, canvas markers, weather and score updates) stay smooth on the screens people host with?

## What was tested

- **Device:** a laptop with an Intel Core i7-8665U (4 cores, 1.9 GHz, built-in graphics) and 32 GB of memory, Windows 11.
- **Browser:** Chromium 159 (Playwright's build), in a visible window at TV size, 1920×1080, on the production build.
- **A modest laptop or TV browser:** the same run with the CPU slowed down 4 times. This slows only the CPU, not the graphics chip, so it is an estimate. A real TV browser is still worth a try (see the end of this page).
- **Route:** the keyboard board, `/demo?mode=<mode>`, with five modes in turn: Double Snake, Checkpoint Chase, Closing Walls, Switcheroo and Hot Apple. Double Snake gets a rainy, windy night from a faked weather answer, so it paints every weather layer.
- **Each mode:**
  - **Start:** the 2 seconds after pressing *Start round*, the handoff from the rules card to the live board.
  - **Busy minute:** 60 seconds of random sticks, mostly the same for both teammates, and an action key now and then. When a round ends, the next one starts at once. The minute is full of crashes, screen shake, effects, score changes and handoffs.

The board is a 60 Hz canvas, so a smooth frame takes 16.7 ms. A frame over 33 ms means at least one screen refresh was missed. A *long frame* is one that the browser itself reports as taking over 50 ms, together with the script that used the time.

## Baseline

### Full speed

| Mode | Start: worst frame | Busy minute: fps | Frames over 33 ms | Long frames |
| --- | --- | --- | --- | --- |
| Double Snake (rain, wind, night) | **233 ms** | 60 | 0 | 0 |
| Checkpoint Chase | 17 ms | 60 | 0 | 0 |
| Closing Walls | 17 ms | 60 | 0 | 0 |
| Switcheroo | 17 ms | 60 | 0 | 0 |
| Hot Apple | 17 ms | 60 | 0 | 1 (55 ms) |

During play every mode keeps 60 fps, with 95 % of frames at 16.8 ms or less. The painter uses about 7–9 % of the main thread.

The one hitch is **the press on *Start round* on a fresh page: the page stops for 233 ms.** The long frame is the click itself (226–234 ms in `dispatchDiscreteEvent`), and a CPU profile puts 195 ms of it in `audio()` in `src/sound/soundPlayer.js`. The keyboard board plays no music before the first round, so the round music is what creates the `AudioContext`. Creating it opens the sound device, which blocks the page. The countdown sound and the first frames of the round are the moment it hides. The other modes don't show it because their page is the second one in the same browser, and the sound device is already open by then. The TV lobby doesn't have it either: its lobby music creates the `AudioContext` while the lobby loads.

### CPU four times slower

| Mode | Start: worst frame | Busy minute: fps | Frames over 33 ms | Long frames (worst) |
| --- | --- | --- | --- | --- |
| Double Snake (rain, wind, night) | **300 ms** | 52 | 130 | 48 (174 ms) |
| Checkpoint Chase | 117 ms | 56 | 63 | 20 (167 ms) |
| Closing Walls | 383 ms | 49 | 198 | 18 (160 ms) |
| Switcheroo | 333 ms | 56 | 64 | 19 (150 ms) |
| Hot Apple | 433 ms | 58 | 37 | 6 (87 ms) |

- **Painting is not the problem.** `paintACB`, which paints one board frame, takes 6–11 ms in the few long frames it appears in during play.
- **The game tick is.** Almost every long frame during play is a model action (`res`, MobX's wrapper around `DemoModel.tick`) taking 20–170 ms. Most of that time is the React re-render that the tick sets off. Pressing *Play another round* costs another 60–125 ms in one frame. Filed as [#502](https://github.com/abdurryy/pushpull/issues/502).
- Double Snake's start freezes for 263 ms of the 300 ms in the `AudioContext`, as at full speed.
- The other modes' worst start frames (117–433 ms) come from the page still loading when the measurement began: the app's first script run and the first board paint (`paintACB` 105–301 ms once). They happen before *Start round* is pressed.

### CPU four times slower, reduced motion

| Mode | Start: worst frame | Busy minute: fps | Frames over 33 ms | Long frames (worst) |
| --- | --- | --- | --- | --- |
| Double Snake (rain, wind, night) | **450 ms** | 53 | 130 | 40 (178 ms) |
| Checkpoint Chase | 467 ms | 58 | 28 | 13 (161 ms) |
| Closing Walls | 217 ms | 53 | 105 | 13 (663 ms) |
| Switcheroo | 300 ms | 60 | 6 | 2 (104 ms) |
| Hot Apple | 250 ms | 60 | 5 | 2 (62 ms) |

The low-motion path paints the same layers without movement, so it costs about the same per frame. The long frames have the same causes as above: the game tick, *Play another round*, and the `AudioContext` on Double Snake's start (412 ms here). The single 663 ms frame in Closing Walls had only 10 ms of script, so the browser was busy outside the page (one-off, not seen again).

## The fix: make the sound system before the round

`MusicTrack` now creates the `AudioContext` while a screen waits, so the first *Start round* press no longer has to. A muted screen still makes none. Measured again the same way, with 30-second busy windows:

| Double Snake start | Worst frame | Long frame and its script |
| --- | --- | --- |
| Full speed, before | 233 ms | 247 ms, 234 ms in the click |
| Full speed, after | **33 ms** | none |
| CPU 4× slower, before | 300 ms | 313 ms, 263 ms in the click |
| CPU 4× slower, after | **117 ms** | 128 ms, 83 ms in the click |
| CPU 4× slower, reduced motion, before | 450 ms | 468 ms, 412 ms in the click |
| CPU 4× slower, reduced motion, after | **83 ms** | 107 ms, 68 ms in the click |

What is left of the click on a slow CPU is React rendering the round, the same cost as each game tick ([#502](https://github.com/abdurryy/pushpull/issues/502)). At full speed every mode still holds 60 fps in the busy window, with no frame over 33 ms except 8 short ones in Closing Walls.

## Lighter re-renders on each tick (#502)

Measured on 18 December 2026 for [#502](https://github.com/abdurryy/pushpull/issues/502), on the same laptop, Double Snake only, with the CPU slowed down 4 times. The laptop was also syncing OneDrive and running a virtual machine, which made single runs vary a lot. To be fair to both sides, the old and new builds were measured in turns, and the table only has the quiet runs.

Every game tick and every key press re-rendered the whole keyboard board, including the parts that never change during a round. The two router links at the bottom cost more to re-render than the rest of the page. The keyboard guide, weather settings, links, score bar and Lucky Box notice now skip the re-render while their props stay the same (`memo` in `demoView.jsx`).

A CPU profile of 30 busy seconds shows the effect:

| 30 busy seconds | React rendering | Game tick (`DemoModel.tick`) | Board painting |
| --- | --- | --- | --- |
| Before | 114–121 ms per second | 34–36 ms per second | about 300 ms per second |
| After | 86–92 ms per second | about 35 ms per second | about 300 ms per second |

React rendering is down about a quarter. The long frames in the busy minute stayed about the same:

| Busy minute, 60 s | Rounds | Long frames from `res` | Long frames from `dispatchDiscreteEvent` |
| --- | --- | --- | --- |
| Before (3 runs) | 11–14 | 4–6 | 10–13 |
| After (4 runs) | 13–18 | 3–9 | 12–19 |

**So the per-tick re-render was not what makes the long frames.** What is left:

- **Pressing *Play another round*** still stops the page for 65–110 ms, about once a round. The results screen makes way for a new board, so React builds the board, its canvas and the keyboard guide again. Followed up in [#519](https://github.com/abdurryy/pushpull/issues/519).
- **The `res` frames** are mostly the tick that ends a round (the results screen appears), plus a few busy ticks where the tick, the render and a board frame together pass 50 ms. About a third of a tick's own time goes to MobX making a deep observable copy of the new round. Storing the round as a plain reference made the tick about 20 % cheaper in a trial, with every test passing. Followed up in [#518](https://github.com/abdurryy/pushpull/issues/518).

## Memory over rematches

Double Snake with rain, wind and night on one page for five busy minutes, about 50 rounds with a handoff after each. Measured after a forced garbage collection, at full speed, with the fix:

| After | JavaScript heap | DOM nodes | Event listeners |
| --- | --- | --- | --- |
| Page loaded | 4.3 MB | 220 | 171 |
| 1 minute | 6.5 MB | 172 | 168 |
| 2 minutes | 6.5 MB | 78 | 168 |
| 3 minutes | 6.7 MB | 172 | 168 |
| 4 minutes | 6.7 MB | 176 | 168 |
| 5 minutes | 6.7 MB | 172 | 168 |

No leak: after the first round the heap stays at 6.5–6.7 MB and the listeners stay at 168. The node count depends on what was on screen at the moment of measuring (78 is the results screen, about 172 the board).

## A lighter game tick (#518)

Measured on 19 December 2026 for [#518](https://github.com/abdurryy/pushpull/issues/518), on the same laptop, Double Snake only, with the CPU slowed down 4 times.

Every tick used to copy the whole new round (both snakes, their bodies, the apple and the box) into deep MobX observables. The mode rules always return a new round and never change one in place, so the model now stores the round as a plain reference (`round: observableRef` in `DemoModel.js`): MobX only notices that the round was replaced.

A CPU profile of 30 busy seconds, the old and new builds in turns:

| 30 busy seconds | Game tick (`res`) | React rendering |
| --- | --- | --- |
| Before | 27–30 ms per second | 90–99 ms per second |
| After | **20 ms per second** | 87–92 ms per second |

The tick costs about 30 % less. The count of long frames in the busy minute stayed about the same, because most of them are the handoffs between the board and the results ([#519](https://github.com/abdurryy/pushpull/issues/519)).

## The handoff between the board and the results (#519)

Measured on 19 December 2026 for [#519](https://github.com/abdurryy/pushpull/issues/519), on the same laptop, Double Snake only, with the CPU slowed down 4 times. Each handoff was measured on its own: Team A steers into the wall, the results appear, then *Play another round* is pressed. For each build, 8 handoffs were timed with the browser's long-frame report, the builds in turns, and a few were CPU-profiled and traced.

**Result: no code change.** The handoff costs what it costs to show a new screen, and none of the ideas below made it reliably cheaper.

### Where the time goes

Pressing *Play another round* takes one frame of about 60–70 ms (median 63–68 ms over the runs):

| Part of the click | Time |
| --- | --- |
| The browser working out styles and layout for the new page | about 25 ms (one style pass of about 10 ms, one layout of the page's 133 boxes of 10–15 ms) |
| React building the board page | 15–20 ms |
| The model starting the round (`startRound`) | 11–18 ms before #518, less after |
| The start sound (`go`), built note by note in Web Audio | 7–10 ms |

The style and layout happen only once per click. In `GameBoard` they show up inside `readPalette` and `resizeACB`, because those are the first code to ask for a style or a size, but taking them out only moves the same work to the next caller.

The tick that ends a round costs about 50 ms, often just under the 50 ms limit: the win jingle (15–18 ms), focusing the results heading (about 11 ms, the results screen's style and layout), the tick itself and React building the results.

### What was tried

| Change | Click frame, median of 8 | Round-end frame |
| --- | --- | --- |
| Before, same session | 63–68 ms | under 50 ms in most rounds |
| Palette read once per page, canvas sized by its `ResizeObserver` (no forced layout) | 61–63 ms | same |
| The above, and new sounds played in their own task after the frame | 56–72 ms (one run each side of the old build) | same |
| Board kept mounted under the results (`visibility: hidden` and `inert`) | 63–66 ms | **73–74 ms**, slower |

- **Reading the palette once and sizing the canvas from the observer** saves the second canvas size-up after mounting (about 5 ms of frame callbacks), but the style and layout move to the board's `focus()` call in the same click.
- **Playing sounds after the frame** usually lands in the same frame anyway, because the browser runs the next task before it draws.
- **Keeping the board mounted** saves React and layout work on the click, but the round end then builds the results on top of a live board, and the canvas keeps painting behind them. The `hidden` version tried in #502 behaved the same way.

The runs varied by up to 15 ms between rounds with the same build, more than any of the gains, so none of these changes is worth the extra code.

### What might still help

- **A smaller board page:** fewer boxes and simpler layout rules (`container-type: size` on the board space) would shorten the 25 ms of style and layout. It touches the CSS of several Views and needs the ui-design checks.
- **Lighter sounds:** the start sound and the win jingle build every note at once. Building the later notes just before they play would take 7–18 ms off the handoffs. That is a change to `src/sound/`, under the game-audio skill.

## Not measured yet

A real TV browser and a real low-end laptop. The 4× CPU slowdown doesn't slow the graphics chip, so a weak GPU could still struggle with the full-screen weather and night layers. If you try one, run `npm run perf -- --seconds 30` on it, or play a five-round match on `/demo` with the browser's performance panel open.

## Repeat the measurements

```sh
npm run perf                                  # five modes, a busy minute each
npm run perf -- --throttle 4                  # the CPU four times slower
npm run perf -- --throttle 4 --reduced-motion
npm run perf -- --rematches 5                 # five busy minutes on one page, memory after each
npm run perf -- --throttle 4 --mode double-snake  # one mode only
```

The script is [scripts/measureBoardFrames.mjs](../../scripts/measureBoardFrames.mjs). It builds the app, serves the build and opens a Chromium window. Add `--seconds 30` for shorter busy windows and `--headless` to hide the window (headless frame timing is less like a real screen).
