# Round modes

The host runs the game clock. Keyboard and room input enter the same model. Each round starts with an explicit mode ID. Both teammates must steer in the same board direction to move their snake. In Switcheroo, the game applies the selected player’s direction flip before checking agreement.

All eight released modes and the Orchard Sprint crate pilot use a shared 450 ms tick. A normal move advances one cell. Tick-based warnings, action windows and effects count these ticks, and round deadlines still use each mode's duration in seconds.

## Best-of matches

The room host currently starts a best-of-three. The model accepts best-of 1, 3, 5 and 7, with targets of 1, 2, 3 and 4 wins respectively. The host settings in #121 can choose the format through `setMatchLength(bestOf)` before starting a fresh match.

- A decisive round awards one win to that team. The round ID is recorded once, so another delivery of the same result cannot award a second point. The series stops as soon as a team reaches its target. The host can then start a fresh match at 0–0.
- A completed draw, including one accepted after the fallback in #97, gives neither team a win. The round counts in the results and the next round gets a new number. Extra rounds can be needed to reach the wins target.
- An interruption gives neither team a win. It leaves the round number available for replay, with a new round ID. The host's existing room recovery saves the series and rebuilds it from the stored results after a reload. Rooms saved before the series format was added can continue from their old score.

The keyboard playground keeps its open-ended replay. Run `node --test test/matchRules.test.mjs test/demoModel.test.mjs` to check the match rules and host recovery.

## Match playlists

In the TV lobby, **Mode vote** keeps the round-by-round ballot. **Mixed playlist** lets the host choose which released modes can play. **Surprise playlist** draws from all released modes. The lobby names the next scheduled mode and keeps the remaining order hidden. All four phones confirm that mode through the existing start flow.

The same seed and catalogue produce the same order. A playlist uses each selected mode once before cycling, so adjacent rounds use different modes whenever the host selected more than one. A completed draw advances the queue. An interrupted round replays its current mode with the same score. The TV stores the format and the chosen order with the match, so reopening the room keeps the next mode. Phones get the scheduled mode from the shared round.

To check the lobby, create a room on `/tv`, choose **Mixed playlist**, keep two modes selected and set **Best of 7**. Start with four phones and check that they confirm the same mode the lobby showed. Reopen the TV during a round and check that the format is locked and the same mode is next. Switch to **Surprise playlist** before a fresh match to try the full released catalogue. Run `node --test test/playlist.test.mjs test/roomModel.test.mjs` for repeatable order, unavailable modes and reload recovery.

## Add a mode

Add the definition to the list in [roundModes.js](../src/model/roundModes.js). Double Snake is the example.

| Property | What the mode supplies |
| --- | --- |
| `id`, `columns`, `rows`, `seconds`, `tickMs` | Stable ID, board size and clock settings. |
| `weather`, `combineSticks(first, second)` | Which weather effects the mode supports and how two directions combine. Use an empty weather list for a calm board. |
| `setup(score, random)` | Create the first board with the match score. The random function is optional in live play. Orchard Sprint also reads the filtered forecast from a third argument, `{ weather }`. |
| `step(round, { inputs, weather, tick, random, actions })` | Advance the board once using four stick directions, optional weather and the accepted team actions. Use the supplied random function in deterministic tests. |
| `timeout(round)` | Return the finished board when the clock runs out. |
| `actions` | A list in display order. Each action needs an ID, label, icon and short spoken call. The default is one charge and a six-tick request window (`CALL_WINDOW_TICKS`, 2.7 seconds). Where applicable, set `charges`, `cooldown` or `windowTicks`. |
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
| Double Snake | Rain is visible on the floor. Wind can move an apple one cell downwind every fifth tick if the destination is on the board and free of snakes and crates. Night dims the floor and leaves light near the heads and crate. Normal movement is one cell per 450 ms tick in all conditions. |
| Orchard Sprint | Rain places the first and later apples in a free cell in the two centre columns whenever possible. A full centre falls back to any free cell, like clear weather. |
| Hot Apple | Wind can move a loose apple one cell downwind every fifth tick when the destination is free. Pickups and drops resolve first. |
| Checkpoint Chase, Closing Walls, In Sync, Switcheroo and Wraparound | Clear in every forecast. |
| Orchard Sprint with crates (opt-in pilot) | Clear in every forecast. |

### Proposals for group review ([#548](https://github.com/abdurryy/pushpull/issues/548))

| Mode | Condition | Proposed effect |
| --- | --- | --- |
| Wraparound | Rain | Show a puddle outline on the opposite-edge tile where a normal outward move would land. Show it only while a head is at the edge and the team aims outward. Actual landings, collisions and action effects follow the existing rules. |
| Closing Walls | Rain | Use a puddle pattern on the outer ring of cells that will become unsafe during the current wall warning. Keep the existing warning length, countdown and boundary line. |
| In Sync | Rain | Show a small ripple around a snake's head when both teammates hold the same valid direction. This reinforces the agreement cue with the same movement rule. |
| Switcheroo | Night | Light the ground around a team's snake head during its pre-flip warning so players can pick out the upcoming flip cue. Keep the existing warning duration, seat order and direction changes. |
| Checkpoint Chase | Night | Light each team's next checkpoint. Keep the other numbered markers readable and keep all marker positions and their order. |
| Orchard Sprint with crates (opt-in pilot) | Rain | Use the same apple-placement rule as Orchard Sprint, with the crate's cell excluded. |

The proposals keep the 450 ms tick, ordinary movement distance, steering agreement, round deadlines and special-action movement. Use the same rule for both teams and keep information readable in reduced motion with a static version of each cue. The group should agree on these effects before implementation.

In `/components`, use **Objective weather preview** under **Mode objectives on the board** to compare clear, rain, wind and night on the same sample boards. This preview applies weather to the shared painter so you can check markers and wall lines in both motion settings. Reduced motion keeps the same objectives, with still rain strokes and directional wind arrows.

## Wall-crash respawn proposal ([#550](https://github.com/abdurryy/pushpull/issues/550))

[Orchard Sprint](../src/model/orchardSprintRules.js) is the starting point. Today a crash resets the team's apples and returns its snake to its starting length of three. It tries the original start row first, then the nearest rows, checking the whole body and the cell ahead against the other snake, the apple and any crate. The snake waits three full ticks (1.35 seconds) after spawning. If every row is blocked, the current helper falls back to the original row.

### What resets on a wall crash

| Mode | Proposed reset for the team that hit the wall |
| --- | --- |
| Double Snake | Return to a three-cell snake and clear pending growth and any unused Lucky Box apple bonus. Use length at timeout. |
| In Sync | Apply the Double Snake reset. Both players still need matching sticks to move after respawn. Use length at timeout. |
| Switcheroo | Apply the Double Snake reset and keep the current flip, selected seat and flip schedule. Use length at timeout. |
| Closing Walls | Return to three cells and clear pending growth, including if a contraction catches only the tail. Place the new body inside the current safe area and keep the wall schedule. Use length at timeout. |
| Orchard Sprint | Keep the current reset to three cells and zero apples for that team. The other team's apples stay counted. Use apple count at timeout. |
| Orchard Sprint with crates (opt-in pilot) | Use the same reset as Orchard Sprint. Keep the existing crate state and spent action charges. Use apple count at timeout. |
| Checkpoint Chase | Return to three cells and zero cleared checkpoints. The first marker becomes the next target on the same course. Use cleared checkpoints at timeout. |
| Hot Apple | Return to three cells and zero the team's accumulated hold time on a wall crash, even if it is chasing. If it is carrying, drop the apple at the nearest free cell to the crash position and clear the idle-drop counter. Use total hold time at timeout. |
| Wraparound | Crossing an edge wraps to the opposite side, so there is no wall reset. Use length at timeout. |

A wall crash keeps the match score, round deadline, the other team's progress and both teams' action charges. Clear the crashed team's pending calls. Use each mode's existing result rules for snake collisions. In a mode where a snake collision ends the round, that result takes precedence on a tick that also includes a wall crash. Keep Orchard Sprint's five-apple win and Checkpoint Chase's completed-course win. The timer decides the result when no other win condition has been met.

### What happens if the start is occupied

1. Try the normal inward-facing starting position. If the boundary in Closing Walls has moved past it, shift the starting position the minimum distance inward so the full body and the cell ahead fit inside the current safe area.
2. If the position is blocked, try the nearest usable row on the team's side, checking the row above first if both rows are equally close. Check the full three-cell body and the cell ahead against the boundary, both snakes already on the board, the apple, the crate and any checkpoint markers.
3. If all candidate rows are blocked, keep the snake off the board and retry on each tick while the round clock and the other team keep going. A snake cannot occupy space, collect anything, or call an action while waiting. If both teams crash into walls on the same tick, reset each team's progress once and reserve any chosen spawn before placing the other snake.
4. After placement, wait three full ticks before the snake can move. If time runs out while a team is waiting for a position, count its reset progress, including the three-cell starting length in length-based modes.

Group decisions before implementation: confirm the Hot Apple hold-time reset, the wait when every start row is blocked, and keeping the early goal wins. Later verification should cover a free start, a blocked start, no safe row, simultaneous wall crashes, a Closing Walls contraction and timeout while a snake is waiting.

## Double Snake

The keyboard demo and hosted room both offer three team actions. **Dash** moves an extra step when both teammates aim the same way. **Shed** trims the tail before an agreed turn. **Hold up** brakes for one tick when the caller steers and their teammate lets go.

## In Sync

In Sync ([#85](https://github.com/abdurryy/pushpull/issues/85)) moves a team one cell when both sticks point in the same direction. If one teammate lets go or the sticks disagree, the team waits. The board distinguishes these two cases. Apples, Lucky Boxes, crashes and timeout scoring use the familiar Double Snake rules, with calm weather.

- **Echo step** (`sync-echo-step`). After an agreed move, call the action while both sticks keep holding the same direction. The snake takes one extra straight step.
- **Unison** (`sync-unison`). Both teammates tap within the same six-tick window and push in the same direction. The snake takes two steps, each checked for pickups and collisions. Two taps from the same player count as one seat.

**Try it.** Open `/demo?mode=in-sync` on the keyboard. In a hosted room, open the vote and choose In Sync on the phones when it appears on the ballot. On the keyboard, Echo step uses `1 2 3 4` and Unison uses `5 6 7 8`, in player order. Both phones on each team show In Sync’s two actions and their live states.

Run `node --test test/inSyncRules.test.mjs test/inSyncActions.test.mjs` for stick combinations and action timing. `npm run test:routes` checks keyboard play and replay. With the local Firebase emulators running, `npm run test:room:rules` checks both actions with four simulated authenticated players and `npm run test:room -- --mode in-sync --seed 42` checks solo and conflicting inputs, both actions, and a voted handoff to Double Snake with four browser controllers. The handoff keeps the teams and score and loads fresh Double Snake controls.

## Orchard Sprint

Orchard Sprint (`orchard-sprint`, #83) is a race to five apples. Rain changes where apples appear, while ordinary movement stays one cell per 450 ms tick. The rules are in [orchardSprintRules.js](../src/model/orchardSprintRules.js) and the actions in [orchardSprintActions.js](../src/model/orchardSprintActions.js).

- Each apple counts toward the team's total. Eating it also grows the snake by one cell. The first team to five wins the round. When the clock runs out, the team with more apples wins. Equal counts are a tie.
- A crash never scores and never ends the round. The crashed snake goes back to its starting cells and waits three ticks. When the other snake or the apple covers those cells, it uses the nearest free row. The crash itself leaves the apple in place. The crashed team's apple count resets to zero, and the other team can still collect the apple.
- **Sprint** (`orchard-sprint`): both sticks in the same lane take one extra step that tick. Both steps check for apples and crashes.
- **Reel apple** (`orchard-reel`): both sticks aimed at an apple two to five cells ahead pull it to the cell in front of the head, so the snake eats it as it moves. On the TV the apple slides along the lane to the head. With reduced motion there is no slide: the apple disappears as the snake eats it, the score goes up and a new apple appears. Every cell between the head and the apple must be free: a blocked pull keeps waiting and spends nothing. When both teams reel the same apple on one tick, it stays put and both keep the charge.

**Crate pilot.** `orchard-sprint-crates` is the same race with one neutral crate per round. It drops 40 ticks in, at the Lucky Box spot. A team with a spent action that steers into it gets the first spent slot back, in button order, and the TV names the action. A team with both actions ready leaves it on the board. A crash on the crate grants nothing. No default mode list picks the pilot until #106 records the decision. The Quick turn replacement fixture from the issue is not built yet.

**Try it.** Open `/demo?mode=orchard-sprint` (or `?mode=orchard-sprint-crates`) for the keyboard board. In a room, the host opens `/room/game?mode=orchard-sprint` and starts the round there. Both teammates get two full touch zones for Sprint and Reel apple. Run `node --test test/orchardSprintRules.test.mjs test/orchardSprintActions.test.mjs test/luckyBox.test.mjs` for the pickups, crashes, timeouts, both actions and the crate. By hand:

1. Eat an apple, crash one snake into a wall, crash both head-on and let the clock run out on equal counts. A respawned snake never lands on the other snake.
2. Start Double Snake afterwards and check that its board and scoring are unchanged.
3. Call Sprint once down a clear lane and once just before a wall. Reel an apple four or five cells ahead (once with reduced motion on), try a pull across a snake, and have both teams reel the same apple.
4. In the crate pilot, cross the crate with both actions ready, then again after using one.

## Wraparound

In Wraparound ([#84](https://github.com/abdurryy/pushpull/issues/84)), crossing any edge carries the snake to the opposite side in the same direction. Apples grow the snake. A crash gives the other team a point, two simultaneous crashes tie, and the longer snake wins when time runs out. The mode uses a calm board without a crate.

- **Edge hook** (`wrap-edge-hook`). With the head facing out at the edge, both teammates hold the same sideways direction and one calls the action. The snake lands one cell to that side of the usual exit and faces the turn. At a corner the offset can cross the second edge. Only the actual landing can collect an apple or hit a body.
- **Slipstream** (`wrap-slipstream`). Both teammates push out across an edge. The snake crosses and takes one more straight step during the same tick. Both cells are checked separately for apples and crashes.

**Try it.** Open `/demo?mode=wraparound` for the keyboard board. In a hosted room, open the vote and choose Wraparound on the phones when it appears on the ballot. On the keyboard, Edge hook uses `1 2 3 4` and Slipstream uses `5 6 7 8`, in player order. Both phones on each team show Wraparound’s two actions and their live states.

Run `node --test test/wraparoundRules.test.mjs test/wraparoundActions.test.mjs` for crossings, occupied exits and action timing. `npm run test:routes` checks keyboard play and replay. With the local Firebase emulators running, `npm run test:room:rules` checks both actions with four simulated players and `npm run test:room -- --mode wraparound --seed 42` checks seam movement, both phone actions, a timeout win and replay in a four-controller room.

## Checkpoint Chase

Each team has five checkpoints on a mirrored course. Each new round picks a fresh route within each team's half. The board marks the next one with the team letter and checkpoint number. The score bar shows how many each team has cleared. Only the next marker counts. The first team to finish wins. Finishing on the same tick ties the round. When time runs out, the team with more checkpoints wins, or the round ties if they are level. Wall and body collisions use the same rules as Double Snake.

- **Tag from here.** When the next marker is one cell away, both teammates aim at it and one calls Tag. The team clears it while the snake stays in place. A future marker never counts.
- **Corner cut.** When the next marker is directly ahead, both teammates hold the same perpendicular exit direction and one calls Corner cut. The snake enters the marker and then turns in the same tick. Both steps check for collisions, so a blocked exit costs the round and still spends the charge.

Each action starts with one charge and a six-tick request window. An expired request keeps its charge. Replay resets the course and both charges.

**Try it.** Open `/demo?mode=checkpoint-chase` or pick Checkpoint Chase on the TV to put it on the room ballot. On the keyboard, Tag uses `1 2 3 4` and Corner cut uses `5 6 7 8`, in player order A1, A2, B1, B2. The phones show the same action names. Run `node --test test/checkpointChaseRules.test.mjs test/checkpointChaseActions.test.mjs`, then try these cases:

1. Cross a future marker first, then clear the course in order. Opposite directions near the finish stop the snake.
2. Tag the current marker, try the same action facing a future marker, and check the call, Waiting… and No charges left on the phones. Confirm that replay restores both charges.
3. Try Corner cut with a clear exit and again into a snake. Try again with only one stick on the exit direction and check that the action stays pending.
4. Finish on the same tick and compare a tied timeout with a timeout that has a leader. Start Double Snake next and confirm its apples and scoring are back.

With the Firebase Auth and Database emulators running, use `npm run test:room -- --mode checkpoint-chase --seed 42` to check a rejected Tag, both successful calls, an ordered finish and replay with four browser controllers.

## Hot Apple

One apple starts in the middle. Steer onto its cell to pick it up, then keep it for as long as you can. Rounds last 90 seconds, and the team with the most total hold time wins when the clock runs out. Equal totals are a tie. The score bar shows both totals in seconds, and a badge on the board marks the snake that has the apple.

Each tick with the apple adds one tick (0.35 seconds) to the carrier's total. The pickup tick adds nothing. The carrier drops the apple on a nearby open cell when it crashes, or when it hasn't moved for six ticks in a row (about 2 seconds). The ring beside the carrier is full while it moves and empties while it stands still. A drop never takes away time a team has already earned. A crash also sends the snake back to its side. A head-on contest for the neutral apple leaves it free.

Wind only moves loose apples, after both snakes have moved and any pickup or drop has resolved. A freshly dropped apple can start drifting on a later fifth tick. The shared tick and hold totals follow the same rules in calm and windy rounds.

The numbers are `HOT_APPLE_SECONDS`, `HOT_APPLE_IDLE_TICKS` and `HOT_APPLE_CALL_TICKS` in [hotAppleRules.js](../src/model/hotAppleRules.js).

- **Steady grip.** While carrying, both teammates steer the same way and one calls Grip. A safe move adds six extra hold ticks (about 2 seconds). A crash drops the apple before the extra time counts.
- **Rattle.** While chasing, both teammates steer the same way and one calls Rattle. Finish the move safely one edge away from the carrier to remove six hold ticks from the carrier's total, never below zero. The carrier keeps the apple. If both teams call on the same tick, the two cancel out.

Each action starts with one charge and a six-tick request window. An expired request keeps its charge. Replay puts the apple back in the middle, clears both totals and restores both charges.

**Try it.** Open `/demo?mode=hot-apple` or pick Hot Apple on the TV to put it on the room ballot. On the keyboard, Steady grip uses `1 2 3 4` and Rattle uses `5 6 7 8`, in player order A1, A2, B1, B2. The phones show the same labels. Run `node --test test/hotAppleRules.test.mjs test/hotAppleActions.test.mjs`, then try these cases. With the Firebase emulators running, use `npm run test:room -- --mode hot-apple --seed 42` for the four-phone vote, action state and score check.

1. Pick up the apple, crash and let the other team recover it. Meet head-on at a neutral apple and check that neither team takes it.
2. Use Steady grip on a clear step and again just before a crash. Check that the safe move adds about 2 seconds and the crash drops the apple.
3. Try a wide Rattle, then end safely beside the carrier as it moves. Check that the carrier's total goes down and that it keeps the apple.
4. Hold the apple and stand still. Check that the ring empties and the apple drops after about 2 seconds, with the total kept.
5. Let the timer run out and check that the longer total wins.
6. Replay and check the neutral apple, empty totals and fresh charges. Start Double Snake next and check that its apples and scoring are back.

## From phone to TV

The phone writes a press to its own input record. A press carries an action ID, slot, round ID, mode ID, current host input epoch and unique press ID. The host checks both teammates' requests in the game tick and publishes the slots and the numbered action events. The board and sound use the same event list. The controller reads the current slot state and only receives new confirmations as feedback after reconnecting.

The Firebase rules allow only the host to publish the round state. They check a new press against the player's seat, team, active round, epoch and action slot. The existing Double Snake button fields are kept for older room checks.

Under each action the phone shows its call when it can be used, “Waiting…” with the call while a request is open, “No charges left” or “Cooling down”. The cooldown ring advances with the TV's ticks. Both teammates see Counted when the TV executes the action. An expired request shows “Missed” with the call on the phone that sent it, and the call stays until the next press. A refill or replacement keeps the same touch zone, and reconnecting restores the current slots without replaying old confirmations.

With the Firebase emulators running, use `npm run test:room -- --action-feedback` for the Double Snake and Orchard Sprint controller checks.

For the device check in #141, record the browser and OS on a physical iPhone and Android phone. Try steering with one thumb while calling an action with the other, rotate the phone and check the safe areas. Compare a confirmed action, a missed window and a spent slot. Check the visible feedback with vibration off, then check vibration on devices that support it. Record the observed results in the PR.

For the keyboard playground, the first two action slots use `1 2 3 4` and `5 6 7 8`, in player order with Team A first. Slots three and four use `Z X C V` and `B N M ,`. The shared fixture exercises keyboard calls in [demoModel.test.mjs](../test/demoModel.test.mjs) and four Firebase clients in [roomSync.emulator.mjs](../test/roomSync.emulator.mjs).

## Closing Walls

Closing Walls ([#88](https://github.com/abdurryy/pushpull/issues/88)) starts at 24 × 12. Every 18 ticks the safe rectangle loses one cell from each edge, down to 18 × 6. The dashed line and timer warn five ticks ahead. On the contraction tick, any segment that remains outside after movement causes a crash. Both teams are checked together. An apple outside the new rectangle respawns inside it.

- **Tuck tail** (`walls-tuck-tail`). During the warning, both sticks point the same way toward the centre. The action trims one segment before movement if the snake is longer than two cells.
- **Hold wall** (`walls-hold-wall`). Both teammates tap near the end of the warning (the last three ticks). The wall closes one tick later for both teams. If both teams use it, both spend their charge and the wall still moves only one tick later. The following wall keeps its original schedule.

**Try it.** Open `/demo?mode=closing-walls` with the keyboard. In a hosted room, vote for Closing Walls when the ballot offers it. Tuck tail uses `1 2 3 4` and Hold wall uses `5 6 7 8`, in player order. The mode uses a calm board without Lucky Boxes. Both phones on each team show Closing Walls’s two actions and their live states.

Run `node --test test/closingWallsRules.test.mjs test/closingWallsActions.test.mjs` for escape, ties and action timing. `npm run test:routes` checks the warning and keyboard replay. With the local Realtime Database emulator running, `npm run test:room:rules` checks action states, both teams holding the same wall, and a fresh round with four clients. With both Firebase emulators running, `npm run test:room -- --mode closing-walls --seed 42` checks the TV warning, both phone actions, a wall defeat and replay with four browser controllers.

## Switcheroo

Open `/demo?mode=switcheroo` for keyboard play, or choose Switcheroo when it appears on the room ballot. Both teams start with normal steering. All directions reverse for one teammate every 24 ticks, with a warning four ticks beforehand. Up swaps with down and left swaps with right. The room TV names the current and upcoming players above the board. A second cue by each snake shows the next player's name and countdown, then the active player's name after the flip. The board cue appears only when there is space clear of both snakes, their arrows and pickups. Each phone says whose directions are reversed and whose turn is next. The result uses the usual Double Snake collision and timeout rules.

- **Steady stick** restores normal steering for one tick when the teammates push the same direction while one stick is flipped.
- **Pass the flip** hands the next flip to the other teammate for one phase if both tap within the warning. A new round resets the order and both charges.

Run `node --test test/switcherooRules.test.mjs test/switcherooActions.test.mjs` to check the timing, ties and action windows. With the Firebase Auth and Database emulators running, use `npm run test:room -- --mode switcheroo --seed 42` to check two flips and the team input mapping with four browser controllers. For a device check, reload a controller during a warning and check that the affected seat is still shown.

For the remaining device check in #89, use the same Switcheroo task on the rail-only build and the build with the board cue. Set up two pairs, one TV at sofa distance and four phones. Ask each pair to plan a horizontal turn just before a flip. After the turn, ask what they expected and where they found that information. Record how many players predicted the timing, named the affected teammate and explained which way each person should push without help. Repeat one flip with reduced motion, then reload a controller during a flip and compare its restored cue to the TV. Record the build and observations on #89.
