# Round modes

The host runs the game clock. Keyboard and room input enter the same model. Each round starts with an explicit mode ID. Both teammates must steer in the same board direction to move their snake. In Switcheroo, the game applies the selected player’s direction flip before checking agreement.

All seven released modes and the Orchard Sprint crate pilot use a shared 400 ms tick. A normal move advances one cell. Tick-based warnings, action windows and effects count these ticks, and round deadlines still use each mode's duration in seconds.

## Best-of matches

The room host currently starts a best-of-three. The model accepts best-of 1, 3, 5 and 7, with targets of 1, 2, 3 and 4 wins respectively. The host settings in #121 can choose the format through `setMatchLength(bestOf)` before starting a fresh match.

- A decisive round awards one win to that team. The round ID is recorded once, so another delivery of the same result cannot award a second point. The series stops as soon as a team reaches its target. The host can then start a fresh match at 0–0.
- A completed draw, including one accepted after the fallback in #97, gives neither team a win. The round counts in the results and the next round gets a new number. Extra rounds can be needed to reach the wins target.
- An interruption gives neither team a win. It leaves the round number available for replay, with a new round ID. The host's existing room recovery saves the series and rebuilds it from the stored results after a reload. Rooms saved before the series format was added can continue from their old score.

The keyboard playground keeps its open-ended replay. Run `node --test test/matchRules.test.mjs test/demoModel.test.mjs` to check the match rules and host recovery.

## Match playlists

Since #632 the TV lobby has no format choice: every new match uses **Mode vote**, the round-by-round ballot. The phones vote on the next mode before each round. A normal vote offers three different modes and leaves out the last one played. The draw prioritizes the least offered modes in the current match and shuffles their positions. The host locks the tie-break order before accepting votes. A 2–1–1 vote has an outright winner, and a 2–2 vote uses the higher-priority tied choice. A rematch keeps the teams and the match length and opens the same kind of vote for round 1 at 0–0, without the mode the last match ended with. Playlist rounds still offer one choice.

With the local Auth and Database emulators running, use `npm run test:room -- --tied-vote` for three normal ballots with four phone browsers. The test checks a changed vote, a TV reload, a 2–2 tie between the second and third choices, and coverage of the released modes. It also checks the shared start after a tied and a unanimous vote, including a phone reload during the intro. Mode-specific tests use playlists when they need to replay a particular mode.

Once a vote is decided, the TV shows the chosen mode and the shared timer starts at 15 seconds. The reveal lasts 12 seconds, then the TV and phones show 3, 2, 1 before steering unlocks at Go.

The model still has the playlist code (`setMatchPlaylist`, `toggleMatchPlaylistMode` and `playlist.js`). A playlist uses each selected mode once before cycling, and the same seed and catalogue give the same order. A match that was already stored with a playlist keeps it, so reopening that room keeps the next mode. Run `node --test test/playlist.test.mjs test/roomModel.test.mjs` to check the order, unavailable modes and reload recovery.

## Add a mode

Add the definition to the list in [roundModes.js](../src/model/roundModes.js). Double Snake is the example.

| Property | What the mode supplies |
| --- | --- |
| `id`, `columns`, `rows`, `seconds`, `tickMs` | Stable ID, board size and clock settings. |
| `weather`, `combineSticks(first, second)` | Which weather effects the mode supports and how two directions combine. Use an empty weather list for a calm board. |
| `setup(score, random)` | Create the first board with the match score. The random function is optional in live play. Orchard Sprint also reads the filtered forecast from a third argument, `{ weather }`. |
| `step(round, { inputs, weather, tick, random, actions })` | Advance the board once using four stick directions, optional weather and the accepted team actions. Use the supplied random function in deterministic tests. |
| `timeout(round)` | Return the finished board when the clock runs out. |
| `actions` | `APPLE_ABILITIES` (Dash, Hook) or `CHECKPOINT_ABILITIES` (Dash, Reach) from `teamAbilities.js`. Each ability has an ID, label, icon, call, `confirm` and `miss`. One charge and a six-tick request window (`CALL_WINDOW_TICKS`, 2.4 seconds). |
| `actionInputs(round, inputs, tick)` | Optional. The sticks the abilities read, when the mode changes steering (Switcheroo). |
| `crate` | Which crate notice the board shows: `"lucky"` for the Lucky Box, `"refill"` for a crate that gives a used action back, or `null` for none. |
| `pickupGoal` | Optional. In an apple race, the apple count that wins. The score bar then shows each team's apples toward it. |
| `checkpointGoal` | Optional. In Checkpoint Chase, the number of ordered markers each team needs to clear. |
| `idleDropTicks` | Optional. In Hot Apple, how many ticks in a row the carrier can stand still before it drops the apple. |

Return a board with `a` and `b` snakes, `score`, `outcome` and `stepEvents`. The round can also have an `apple` and a `box`. Set `outcome` to `a`, `b` or `tie` to finish.

An action's `confirm({ team, round, inputs, roundInputs, seats, presses, tick })` returns the event details when the team's input meets the condition, or returns nothing while it waits. Both teams check the starting board for that tick. `inputs` contains the team's two sticks. `roundInputs` contains all four for modes that need to check both teams' movement. An action can also have `contests(first, second)`. When both teams use that action on the same tick and it returns true, neither call goes through and both teams keep the charge. A mode can return `actionGrants` from its step to refill a spent slot. Each grant gives a `team`, a zero-based `slot`, and an optional `replacement` action. A ready slot keeps its original action and charge.

## Weather compatibility

At round start the model filters the host's local or selected city forecast through the mode's `weather` list. The keyboard demo can also use a city forecast. An empty list gives the mode a clear board, including after a Double Snake round that used weather.

### Current behavior

| Mode | Weather during play |
| --- | --- |
| Double Snake | Rain is visible on the floor. Wind can move an apple one cell downwind every fifth tick if the destination is on the board and free of snakes and crates. Night dims the floor and leaves light near the heads and crate. Normal movement is one cell per 400 ms tick in all conditions. |
| Orchard Sprint | Rain places the first and later apples in a free cell in the two centre columns whenever possible. A full centre falls back to any free cell, like clear weather. |
| Hot Apple | Wind can move a loose apple one cell downwind every fifth tick when the destination is free. Pickups and drops resolve first. |
| Closing Walls | Rain marks the cells outside the next safe area with a puddle pattern during a wall warning. The existing warning length, boundary and contraction rule stay the same. |
| Wraparound | Rain outlines the opposite-edge tile for a snake that is about to cross an edge under normal steering. |
| Checkpoint Chase | At night the next checkpoint for each team is lit. The checkpoint order and positions stay the same. |
| Switcheroo | At night the light around the warned team's head widens during the pre-flip warning. |
| Orchard Sprint with crates (opt-in pilot) | Rain uses the same centre-first placement as Orchard Sprint and leaves the crate's cell free of apples. |

These effects keep the 400 ms tick, ordinary movement distance, steering agreement, round deadlines and special-action movement. Puddles and extra light are visible with reduced motion. The TV scoreboard lists the active weather during play.

In `/components`, use **Objective weather preview** under **Mode objectives on the board** to compare clear, rain, wind and night on the same sample boards. This preview applies weather to the shared painter so you can check markers and wall lines in both motion settings. Reduced motion keeps the same objectives, with still rain strokes and directional wind arrows.

## Wall crashes and respawn ([#550](https://github.com/abdurryy/pushpull/issues/550))

A wall crash clears the affected team's progress for the round without awarding a match point. The other team keeps playing. The round timer continues, and the mode's existing win conditions still apply. In modes where a snake collision ends the round, that result takes precedence on a tick that also includes a wall crash.

| Mode | Wall-crash reset | Result at timeout |
| --- | --- | --- |
| Double Snake | Return to three cells and clear pending growth and any unused Lucky Box apple bonus. | Longer snake wins. |
| Switcheroo | Apply the Double Snake reset. The current flip and schedule continue. | Longer snake wins. |
| Closing Walls | Return to three cells inside the current safe area, including after a wall catches only the tail. The next contraction stays on schedule. | Longer snake wins. |
| Orchard Sprint, including the crate pilot | Return to three cells and zero apples for that team. The crate and action charges continue normally. | More apples wins. |
| Checkpoint Chase | Return to three cells and zero cleared checkpoints. The first marker is the next target on the same course. | More cleared checkpoints wins. |
| Hot Apple | Return to three cells and zero the team's hold time. A carrier drops the apple far from the crash. | Longer total hold wins. |
| Wraparound | Crossing an edge wraps to the opposite side. | Longer snake wins. |

The start search tries the original inward-facing row first. If it is occupied, it tries the nearest usable row on the team's side, with the upper row first on a tie. Closing Walls moves the starting columns just far enough inward for the body and first step to fit. The search keeps clear of snakes, apples, crates and checkpoints. If both teams hit walls, each successful placement is reserved before the other team is placed.

A team with no safe row waits off the board and retries each tick. It cannot steer onto the board or use an action while waiting. A wall crash clears pending calls and keeps spent charges spent. After placement the snake waits three full ticks (1.2 seconds) before moving. At timeout a waiting snake counts as three cells in length-based modes, and its mode-specific progress is already reset.

Orchard Sprint can still end when a team picks up its fifth apple, and Checkpoint Chase can still end when a team completes its course. Equal progress at timeout uses the existing tie rules.

## Abilities

Every mode gives each team the same two abilities (#656), defined in [teamAbilities.js](../src/model/teamAbilities.js). **Dash** is always the first button. The second is **Hook** in the apple modes and **Reach** in Checkpoint Chase. Each starts with one charge. Both teammates must steer the same way, and either one presses. A request stays open for six ticks.

- **Dash** (`dash`, `rocket_launch`): the snake moves one extra tile that tick. Both steps check for apples, flags and crashes.
- **Hook** (`hook`, `phishing`): the loose apple two to five tiles straight ahead is pulled to the tile in front of the head, so the snake eats it as it moves. Every tile between must be free. When both teams hook the same apple on one tick, it stays put and both keep the charge.
- **Reach** (`reach`, `front_hand`): when the team's next flag is right beside the tile the snake moves into, the snake collects it on the way past. A normal pickup on the same move comes first.

A hit spends the charge. A request that runs out keeps the charge and rests for 1.2 seconds (three ticks). The phones say why: "Missed. Aim together.", "Missed. Out of reach.", "Missed. Path blocked." or "Missed. No flag beside you." In Switcheroo the abilities read the flipped steering, the same sticks the snake moves by. Replay restores both charges. On the keyboard, Dash uses `1 2 3 4` and the second ability `5 6 7 8`, in player order A1, A2, B1, B2. Run `node --test test/abilityModes.test.mjs test/checkpointAbilities.test.mjs test/teamAbilities.test.mjs` for every mode. The board effects are in [design.md](design.md#ability-effects).

## Double Snake

Double Snake uses Dash and Hook.

## Orchard Sprint

Orchard Sprint (`orchard-sprint`, #83) is a race to five apples. Rain changes where apples appear, while ordinary movement stays one cell per 400 ms tick. The rules are in [orchardSprintRules.js](../src/model/orchardSprintRules.js). It uses Dash and Hook (see [Abilities](#abilities)).

- Each apple counts toward the team's total. Eating it also grows the snake by one cell. The first team to five wins the round. When the clock runs out, the team with more apples wins. Equal counts are a tie.
- A crash never scores and never ends the round. The crashed snake waits three ticks after spawning. A wall crash uses the nearest safe start row and can wait off the board when every start row is blocked. The crash itself leaves the apple in place. The crashed team's apple count resets to zero, and the other team can still collect the apple.
**Crate pilot.** `orchard-sprint-crates` is the same race with one neutral crate per round. It drops 40 ticks in, at the Lucky Box spot. A team with a spent ability that steers into it gets the first spent slot back, in button order, and the TV names the action. A team with both abilities ready leaves it on the board. A crash on the crate grants nothing. No default mode list picks the pilot until #106 records the decision.

**Try it.** Open `/demo?mode=orchard-sprint` (or `?mode=orchard-sprint-crates`) for the keyboard board. In a room, the host opens `/room/game?mode=orchard-sprint` and starts the round there. Both teammates get two full touch zones for Dash and Hook. Run `node --test test/orchardSprintRules.test.mjs test/abilityModes.test.mjs test/luckyBox.test.mjs` for the pickups, crashes, timeouts, both abilities and the crate. By hand:

1. Eat an apple, crash one snake into a wall, crash both head-on and let the clock run out on equal counts. A respawned snake never lands on the other snake.
2. Start Double Snake afterwards and check that its board and scoring are unchanged.
3. Dash once down a clear lane and once just before a wall. Hook an apple four or five cells ahead (once with reduced motion on), try a pull across a snake, and have both teams hook the same apple.
4. In the crate pilot, cross the crate with both abilities ready, then again after using one.

## Wraparound

In Wraparound ([#84](https://github.com/abdurryy/pushpull/issues/84)), crossing any edge carries the snake to the opposite side in the same direction. Apples grow the snake. A crash gives the other team a point, two simultaneous crashes tie, and the longer snake wins when time runs out. The mode uses a calm board without a crate.

Wraparound uses Dash and Hook (see [Abilities](#abilities)). A Dash can cross an edge: both steps wrap. A Hook looks straight ahead on the board and does not reach across an edge.

**Try it.** Open `/demo?mode=wraparound` for the keyboard board. In a hosted room, open the vote and choose Wraparound on the phones when it appears on the ballot. Both phones on each team show Dash and Hook and their live states.

Run `node --test test/wraparoundRules.test.mjs test/abilityModes.test.mjs` for crossings, occupied exits and a Dash across an edge. `npm run test:routes` checks keyboard play and replay. With the local Firebase emulators running, `npm run test:room:rules` checks a Dash across the edges with four simulated players and `npm run test:room -- --mode wraparound --seed 42` checks seam movement, a missed and two confirmed Dashes, a timeout win and replay in a four-controller room.

## Checkpoint Chase

Each team has five checkpoints on a mirrored course. Each new round draws five random cells in each team's half, at least three moves apart and never along a wall. The board marks the next one with the team letter and checkpoint number. The score bar shows how many each team has cleared. Only the next marker counts. The first team to finish wins. Finishing on the same tick ties the round. When time runs out, the team with more checkpoints wins, or the round ties if they are level. Wall crashes reset the team's checkpoint progress and let the round continue. Body collisions use the same rules as Double Snake.

Checkpoint Chase uses Dash and Reach (see [Abilities](#abilities)). A Dash can collect two flags in one tick if they are in order. Reach only collects the next flag, never a later one. Replay resets the course and both charges.

**Try it.** Open `/demo?mode=checkpoint-chase` or pick Checkpoint Chase on the TV to put it on the room ballot. The phones show Dash and Reach. Run `node --test test/checkpointChaseRules.test.mjs test/checkpointAbilities.test.mjs`, then try these cases:

1. Cross a future marker first, then clear the course in order. Opposite directions near the finish stop the snake.
2. Reach the next flag beside the head, try the same with a later flag, and check the call, Waiting…, "Missed. No flag beside you." and No charges left on the phones. Confirm that replay restores both charges.
3. Dash onto the next flag from two tiles away, and again into a wall. Try again with only one stick steering and check "Missed. Aim together.".
4. Finish on the same tick and compare a tied timeout with a timeout that has a leader. Start Double Snake next and confirm its apples and scoring are back.

With the Firebase Auth and Database emulators running, use `npm run test:room -- --mode checkpoint-chase --seed 42` to check a missed Reach, a Reach and a Dash onto a flag, an ordered finish and replay with four browser controllers.

## Hot Apple

One apple starts in the middle. Steer onto its cell to pick it up, then keep it for as long as you can. Rounds last 90 seconds, and the team with the most total hold time wins when the clock runs out. Equal totals are a tie. The score bar shows both totals in seconds, and a badge on the board marks the snake that has the apple.

On pickup, the board marks a zone of random size (3 to 7 columns by 3 to 5 rows) in a random reachable place, never under the carrier's head. The carrier has the shortest route around occupied cells at pickup plus four extra moves. Only a completed move spends the allowance. The snake's head can reach the target on its last move. Once inside, it must keep moving inside the marked area. The dashed edge becomes solid when the head reaches it.

Each tick with the apple adds 0.4 seconds to the carrier's total. The pickup and drop ticks add nothing. Missing or leaving the target, crashing, or standing still for six ticks in a row drops the apple in one of the farthest free cells. The ring beside the carrier shows the separate idle limit. A wall crash clears the crashed team's accrued time. The other drops keep it. A head-on contest for the neutral apple leaves it free.

Wind only moves loose apples, after both snakes have moved and any pickup or drop has resolved. A freshly dropped apple can start drifting on a later fifth tick. The shared tick and hold totals follow the same rules in calm and windy rounds.

The numbers are `HOT_APPLE_SECONDS` and `HOT_APPLE_IDLE_TICKS` in [hotAppleRules.js](../src/model/hotAppleRules.js).

Hot Apple uses Dash and Hook (see [Abilities](#abilities)). A Dash while carrying counts the hold once for the tick, not twice. Hook only pulls the loose apple, never one a snake carries. Replay puts the apple back in the middle, clears both totals and restores both charges.

**Try it.** Open `/demo?mode=hot-apple` or pick Hot Apple on the TV to put it on the room ballot. The phones show Dash and Hook. Run `node --test test/hotAppleRules.test.mjs test/abilityModes.test.mjs`, then try these cases. With the Firebase emulators running, use `npm run test:room -- --mode hot-apple --seed 42` for the four-phone vote, action state and score check.

1. Pick up the apple, crash and let the other team recover it. Meet head-on at a neutral apple and check that neither team takes it.
2. Dash while carrying on a clear step and again just before a crash. Check that the hold grows by one tick and a wall crash drops the apple and clears the team's hold time.
3. Hook the loose apple from three tiles away, then try to hook an apple the other snake carries.
4. Hold the apple and stand still. Check that the ring empties and the apple drops after 2.4 seconds, with the total kept.
5. Try a direct route and a four-move detour. Enter on the last move, then leave the zone or miss on purpose. Check the TV counts moves and stops showing the target when the apple drops.
6. Let the timer run out and check that the longer total wins.
7. Replay and check the neutral apple, empty totals and fresh charges. Start Double Snake next and check that its apples and scoring are back.

## From phone to TV

The phone writes a press to its own input record. A press carries an action ID, slot, round ID, mode ID, current host input epoch and unique press ID. The host checks both teammates' requests in the game tick and publishes the slots and the numbered action events. The board and sound use the same event list. The controller reads the current slot state and only receives new confirmations as feedback after reconnecting.

The Firebase rules allow only the host to publish the round state. They check a new press against the player's seat, team, active round, epoch and action slot. The existing Double Snake button fields are kept for older room checks.

Under each action the phone shows its call when it can be used, “Waiting…” with the call while a request is open, “No charges left” or “Cooling down”. The cooldown ring advances with the TV's ticks. Both teammates see Counted when the TV executes the action. An expired request shows “Missed” with the call on the phone that sent it, and the call stays until the next press. A refill or replacement keeps the same touch zone, and reconnecting restores the current slots without replaying old confirmations.

With the Firebase emulators running, use `npm run test:room -- --action-feedback` for the Double Snake and Orchard Sprint controller checks.

For the device check in #141, record the browser and OS on a physical iPhone and Android phone. Try steering with one thumb while calling an action with the other, rotate the phone and check the safe areas. Compare a confirmed action, a missed window and a spent slot. Check the visible feedback with vibration off, then check vibration on devices that support it. Record the observed results in the PR.

For the keyboard playground, Dash uses `1 2 3 4` and the second ability `5 6 7 8`, in player order with Team A first. The shared fixture exercises keyboard calls in [demoModel.test.mjs](../test/demoModel.test.mjs) and four Firebase clients in [roomSync.emulator.mjs](../test/roomSync.emulator.mjs).

## Closing Walls

Closing Walls ([#88](https://github.com/abdurryy/pushpull/issues/88)) starts at 16 × 9. Every 18 ticks the safe rectangle loses one cell from each edge, down to 12 × 5. The dashed line and timer warn five ticks ahead. On the contraction tick, any segment that remains outside after movement causes a respawn and length reset. Both teams are checked together. An apple outside the new rectangle respawns inside it.

Closing Walls uses Dash and Hook (see [Abilities](#abilities)). The walls always close on schedule. A Dash that ends outside a closing wall counts like any other move.

**Try it.** Open `/demo?mode=closing-walls` with the keyboard. In a hosted room, vote for Closing Walls when the ballot offers it. The mode uses a calm board without Lucky Boxes. Both phones on each team show Dash and Hook and their live states.

Run `node --test test/closingWallsRules.test.mjs test/abilityModes.test.mjs` for escape, ties and a Dash into a wall. `npm run test:routes` checks the warning and keyboard replay. With the local Realtime Database emulator running, `npm run test:room:rules` checks a Dash, walls that close on time and a fresh round with four clients. With both Firebase emulators running, `npm run test:room -- --mode closing-walls --seed 42` checks the TV warning, a missed and a confirmed Dash, a wall respawn and replay with four browser controllers.

## Switcheroo

Open `/demo?mode=switcheroo` for keyboard play, or choose Switcheroo when it appears on the room ballot. Both teams start with normal steering. All directions reverse for one teammate every 24 ticks, with a warning four ticks beforehand. Up swaps with down and left swaps with right. The room TV names the current and upcoming players above the board. A second cue by each snake shows the next player's name and countdown, then the active player's name after the flip. The board cue appears only when there is space clear of both snakes, their arrows and pickups. Each phone says whose directions are reversed and whose turn is next. The result uses the usual Double Snake collision and timeout rules.

Switcheroo uses Dash and Hook (see [Abilities](#abilities)). They read the flipped steering, so during a flip the teammates agree when the snake would move, not when the sticks point the same way.

Run `node --test test/switcherooRules.test.mjs test/abilityModes.test.mjs` to check the timing, ties and a Dash during a flip. With the Firebase Auth and Database emulators running, use `npm run test:room -- --mode switcheroo --seed 42` to check two flips and the team input mapping with four browser controllers. For a device check, reload a controller during a warning and check that the affected seat is still shown.

For the remaining device check in #89, use the same Switcheroo task on the rail-only build and the build with the board cue. Set up two pairs, one TV at sofa distance and four phones. Ask each pair to plan a horizontal turn just before a flip. After the turn, ask what they expected and where they found that information. Record how many players predicted the timing, named the affected teammate and explained which way each person should push without help. Repeat one flip with reduced motion, then reload a controller during a flip and compare its restored cue to the TV. Record the build and observations on #89.
