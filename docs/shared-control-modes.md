# Seven shared-control modes

Proposed roster for [#81](https://github.com/abdurryy/pushpull/issues/81). Start with Orchard Sprint as the pilot for the shared action rules. The rank reflects how easily a new pair can learn the mode, what their two sticks add to it, and how much of Double Snake the mode can reuse. Team sign-off and player feedback are pending.

## Nine ideas

1. **Orchard Sprint.** Race for five apples. A crash sends the snake back to a safe spot, so a wrong turn costs time and the pair can get back into the race.
2. **Wraparound.** Cross one edge and come out on the opposite side. Both players get to call shortcuts, and a bad exit leaves the room a clear reason for the crash.
3. **In Sync.** Move only when both sticks agree. A pair that calls turns can keep moving, while one idle stick can strand the snake one cell from safety.
4. **Checkpoint Chase.** Reach markers in order before the other team. Teammates have to agree on the next corner, even when a later marker looks closer.
5. **Hot Apple.** Carry one apple long enough to score, then race for it again. The chaser can pressure the carrier into a tight turn and recover a dropped apple.
6. **Closing Walls.** Stay inside an arena that shrinks on a visible countdown. One player can call an escape while the other pulls the snake to a stop just before the wall moves.
7. **Switcheroo.** Flip one seat's left and right for a signaled phase. The pair has to call the board direction and work out which way each person should push.
8. **Bridge Builder.** Pairs steer to opposite ends of a broken crossing and agree on when to place a temporary bridge. Hold for later because it needs both board construction and new rules for what happens when an occupied bridge expires.
9. **Twin Delivery.** Carry an apple to the team's depot and choose a new route back to the next pickup. Hold for later because it combines possession and a second navigation target, which Hot Apple and Checkpoint Chase can teach separately.

## Proposed order and round rules

| Rank and implementation issue | Goal and scoring | First-round cue and the moment to watch | Reuse and smallest mode change |
| --- | --- | --- | --- |
| 1. [Orchard Sprint #83](https://github.com/abdurryy/pushpull/issues/83) | Collect five apples first. On the same tick, two finishes tie. At time, more apples wins and equal counts tie. A crash resets only the crashed snake, with its apple count intact. | “Eat five apples. A crash costs time.” Both line up a straight pickup or cancel on the approach while the other team's counter climbs. Show each team's apples out of five. | Reuse movement, collision checks, apple placement and safe cells. Add pickup counts and safe respawn. Keep respawn and optional crate behavior as separate parts of the pilot. |
| 2. [Wraparound #84](https://github.com/abdurryy/pushpull/issues/84) | Cross edges to escape and make the other snake crash. A single crash loses, simultaneous crashes tie, and timeout uses length with equal lengths tied. | “Cross an edge to come out opposite. Look before you cross.” Label matching edges. An agreed wrap opens a shortcut, while a bad call can send both players into a blocked exit. | Reuse movement, timeout and the gallery seam drawing. Normalize the destination before checking pickups and collisions. Keep head swaps and shared landings simultaneous across the seam. |
| 3. [In Sync #85](https://github.com/abdurryy/pushpull/issues/85) | Agree on every move and outlast the other team. Use the same crash and timeout rules as Double Snake. | “Point both sticks the same way to move.” Show both stick chevrons and use “Waiting for both sticks” when one is idle. Match a quick turn or see disagreement stop the snake short of an apple. | Swap only the input rule. Reuse the board, movement, apples, crash scoring and clock. |
| 4. [Checkpoint Chase #86](https://github.com/abdurryy/pushpull/issues/86) | Clear a short mirrored course in order. A simultaneous finish ties. At time, more checkpoints wins and equal counts tie. For review, a crashed snake would respawn safely and retain progress. | “Follow your numbered markers in order.” Show the next number and each team's progress. Call the exit together, or follow a later marker and watch the count stay put. | Reuse the grid, checks and score bar. Track the next marker per team and draw the active target with a number. The proposal to respawn adds a dependency on Orchard Sprint's safe respawn. |
| 5. [Hot Apple #87](https://github.com/abdurryy/pushpull/issues/87) | Carry the apple long enough to score. Start paper trials at five safe hold ticks and three points to win. At time, compare banked points and tie equal scores. Crashes drop the apple and clear the hold count. Use safe respawn. | “Grab the apple and keep it until the count fills.” Show the carrier's team and hold count. Agree on a safe escape, or pull into a body and drop the apple where the other pair can reach it. | Reuse pickups, collisions and free-cell placement. Add a carrier, hold count and scoring order. Needs possession and round recovery, two engine changes to review before scheduling. |
| 6. [Closing Walls #88](https://github.com/abdurryy/pushpull/issues/88) | Stay inside the marked rectangle as it shrinks. A head outside the new safe area crashes even when idle. A single crash loses, simultaneous crashes tie, and timeout uses length with equal lengths tied. | “Get inside the line before the wall closes.” Show the next boundary and a countdown. Call the same inward turn or cancel until the new wall catches the snake. | Reuse grid collisions and timeouts. Add a shared shrink schedule and boundary display. The proposal lets tail cells follow a safe head inward and moves apples outside the new area to a safe cell. |
| 7. [Switcheroo #89](https://github.com/abdurryy/pushpull/issues/89) | Survive announced changes to one seat's left and right. Use Double Snake crash and timeout scoring. | “When your seat is marked, left and right swap.” Label the affected seat on TV and on the phone and show the effective stick directions. A pair that calls a board direction can turn normally, while matching raw sticks during a flip can stop the snake. | Reuse the standard combiner after translating the affected seat. Publish the symmetric schedule and seat assignment. The new input rule and phone phase on reconnect both need verification. |

End a round with the existing result and replay flow. Use a labeled marker or number for each objective and keep permanent cues readable without motion. Start the paper boards in calm weather so both teams can read the action outcomes. The mode contract in [#82](https://github.com/abdurryy/pushpull/issues/82) owns weather compatibility and [#104](https://github.com/abdurryy/pushpull/issues/104) owns the teaching screen.

## Two actions per mode

Both seats see the same two action slots and one team charge per slot per round. The host resolves a call within two ticks, including the acceptance tick, unless a mode specifies a shorter window. A move that executes spends the charge even if it helps less than expected. An invalid, duplicate or expired request keeps it. The TV displays the result and the phones show the slot state through the existing plans in [#82](https://github.com/abdurryy/pushpull/issues/82) and [#141](https://github.com/abdurryy/pushpull/issues/141).

Use these short calls in the paper cards. Give each pair the good setup, then the early or conflicting setup. Swap caller roles and have both players explain what counted, including whether the charge was spent. Reuse each candidate issue's base movement and replay checks.

| Mode | Slot and spoken cue | Timely use | Early use or wrong input |
| --- | --- | --- | --- |
| Orchard Sprint | **Sprint**. “Straight ahead.” Both point down the lane for an extra step. | Start two cells from an apple in a clear lane and collect it on the extra step. | Align early before a turn. The extra step can crash and spend the charge. Opposite sticks let the request expire. |
| Orchard Sprint | **Reel apple**. “Aim at the apple.” Both point at an apple two or three cells away to pull it one cell. | Start two cells out, pull into the free cell and collect on the normal step. | Pull from three cells out just to spend the charge before the pickup is useful. A blocked or contested pull preserves it. |
| Wraparound | **Edge hook**. “Out, then up or down.” Caller holds outward and partner points along the exit edge. | From the right edge, land one row above the ordinary exit and turn up. | An occupied shifted landing still crashes. Calling out of range or pointing the same way does not trigger a hook. |
| Wraparound | **Slipstream**. “Both out.” Both point through the seam to take one extra straight step. | Cross into a clear lane and reach the second cell in the same tick. | Use it where the ordinary landing is clear but the extra cell is blocked. Spend the charge and crash on the extra step. |
| In Sync | **Echo step**. “I've got it.” One player releases and the other keeps the last agreed direction. | Use it to bridge one neutral stick for a straight step on the way to an apple. | Spend it too far from the apple and still need agreement on the next tick. A conflicting direction keeps the charge. |
| In Sync | **Unison**. “Tap together.” Both tap and aim the same way for one extra step. | Take the apple on the extra step while the other team is a cell behind. | Spend early on a straight lane with no gain. A single tap, repeated held press or mismatched sticks keeps the charge. |
| Checkpoint Chase | **Tag from here**. “Both aim at this marker.” Both aim at the adjacent active checkpoint and claim it in place. | Claim from beside the marker while staying in position for the next turn. | Spend on a marker along a clear straight route where stopping loses a tick. A future marker never counts. |
| Checkpoint Chase | **Corner cut**. “You hold entry, I call exit.” One holds entry and the other points to the perpendicular exit. | Enter the current checkpoint and take the clear exit in the same tick. | Choose a blocked exit and lose the move. Early input away from the active checkpoint cannot trigger it. |
| Hot Apple | **Steady grip**. “Together through this gap.” Both aim for a safe step to add one hold tick. | At two ticks short of scoring, move safely and bank the point. | Spend too early, then crash and lose the stored progress. Conflicting sticks cannot add a tick. |
| Hot Apple | **Rattle**. “Cut them off here.” Both steer to finish next to the carrier and take away a hold tick. | Get edge-adjacent just before the carrier would score and force one more safe tick. | Spend on an early adjacent pass when the carrier has little progress. Landing a cell too far away leaves the charge ready. |
| Closing Walls | **Tuck tail**. “Both inward.” Both aim inside the boundary to trim one tail cell before moving. | Turn inward through an opening freed by the trim. | Trim while the inward lane is already open and lose a segment that could decide a length tie. Check minimum length and wrong-way input. |
| Closing Walls | **Hold wall**. “Tap on the last count.” Both tap on the final warning tick. | Buy an escape move, or see both teams spend for one shared delay. | Trigger when only the opponent needs time and spend your charge to help them. A tap outside the final tick does not count. |
| Switcheroo | **Steady stick**. “Same way, left or right.” Both aim the same physical horizontal direction during the flip to cancel it for one tick. | Take a tight horizontal turn with matching raw inputs. | Spend on a safe straight line and face the next corner with reversed input active again. Opposite or vertical raw sticks cannot trigger it. |
| Switcheroo | **Pass the flip**. “You take this one.” Both tap during the warning to swap the affected seat for the phase. | Move the flip to the partner who has time to adjust before the next turn. | Use it during an easy phase and have no charge left for a tight route. A late or repeated single-seat tap leaves the assignment and charge alone. |

## Paper prototypes

Budget 25 minutes for a solo walkthrough, up to 10 minutes per board and 5 minutes to compare the Orchard Sprint routes. Use a grid, paper snake segments, two sets of arrow cards, two coins for action charges and index cards for the TV labels. One person can advance the board during the walkthrough. Each pair gets the same start state during the player session.

### Hot Apple

Use a clear board with a carrier at (6, 6), a rival at (8, 7) and a hold count of 3 out of 5. The carrier's body trails left and the rival's body trails down. Assign heading right to the carrier and up to the rival.

| Setup and calls | Paper result |
| --- | --- |
| Carrier moves right with Steady grip. Rival stays at (8, 7). | Carrier lands at (7, 6) and reaches 5 out of 5 after one normal and one extra tick. The score rises once. |
| Same start. Carrier calls Steady grip and rival calls Rattle and moves up. | Safe heads land at (7, 6) and (8, 6). Rattle cancels the bonus before scoring. The carrier keeps possession at 4 out of 5. |
| Start at 4 out of 5. Both use the same safe moves and calls. | In this proposal, cap the carrier's normal and bonus progress at 5, then subtract 1 for Rattle before checking the score. Both charges are spent and the carrier stays at 4 out of 5. |
| Same start. Carrier aims into its own neck with Steady grip. | The crash clears the hold count and drops the apple on an open cell. The score stays the same. The facilitator should show the drop before moving the rival again. |

Use the same board with the rival one cell farther away to check a missed Rattle. Start the pair with only the carrier label and the count. Ask who is about to score and what changed after Rattle. Use the answer to decide whether the count also needs a short “Rattle” label next to it.

### Switcheroo

Use a clear board with a head at (6, 6) facing up and a neck at (6, 7). Set the TV and affected phone card to “Seat 2 flips left/right”. The displayed stick chevrons show the directions applied to the board.

| Setup and calls | Paper result |
| --- | --- |
| Both point physically right during the flip. | The board sees right and left. The snake stays at (6, 6). |
| Seat 1 points right and seat 2 points left during the flip. | The board sees right and right. The snake moves to (7, 6). |
| Reset. Both point physically right and use Steady stick, then keep holding right. | The snake moves right once. On the next tick the arrows oppose again and the snake holds at (7, 6). |
| Reset to the warning. Both seats tap Pass the flip. Repeat with only seat 1 tapping. | The first run labels seat 1 on the TV and phones for this phase only. The second keeps the planned seat and preserves the charge. Cover and uncover one phone card to check that the current assignment is enough to resume. |

The paper walkthrough exercises the input and scoring order. A pair still needs to try the cards to see whether the labels explain what happened.

## Orchard Sprint crate comparison

Use one fixed placement order for all three variants. This paper fixture stands in for a seed until the [#83](https://github.com/abdurryy/pushpull/issues/83) pilot can replay it. Start after the opening interval with score 4 to 4, Team A at (6, 6) facing right with Sprint spent and Reel apple ready, and Team B at (14, 6) facing left. Both bodies trail behind their heads. The deciding apple is at (10, 6). Place the crate at (8, 5) when enabled. B waits two ticks and then steers left at normal speed, reaching the apple on tick 6 if there is no collision.

The direct line for A is four steps right. The common detour is right, up, right to reach (8, 5) on tick 3, then down and right toward the apple. Replay the same turns and change only whether A can take an extra step. The extra steps still check both cells.

| Variant | Paper outcome | What to watch with players |
| --- | --- | --- |
| No crate | A takes the direct line in 4 ticks. On the detour without an extra step, A and B attempt the apple on tick 6 and crash there before either scores. | How soon does the pair see that a direct line is best on an open board? |
| Refill Sprint | A takes the crate on tick 3, moves down on tick 4 and spends Sprint from (8, 6) on tick 5 to reach the apple. The detour is still one tick slower than direct play. | Can both players say which familiar slot returned? On a second pass, let the rival block the direct route and ask whether saving the restored charge is worth a later opportunity. |
| Replace Sprint with Quick turn | A takes the crate on tick 3, announces the changed slot, then uses Quick turn on tick 4. Both point down, and the snake lands down then right, at (9, 6). A takes the apple on tick 5. | The finish is as fast as with refill in this fixture and the pair must learn a new move mid-round. Can both explain the new button before anyone presses it? |

**Start with Orchard Sprint's action crate off by default.** Keep refill as the first opt-in candidate. Here, either reward can decide a contested final apple even though the direct route is faster. A single fixture cannot show how often the crate will swing a real match or whether a pair will save a charge after the detour. In the pilot, retest a non-final apple, swap team sides, and include a blocked direct route, a ready team, and a contested crate. Revisit refill or replacement in [#106](https://github.com/abdurryy/pushpull/issues/106) after two pairs can explain the detour and reward. The existing Lucky Boxes are part of Double Snake.

### Checks for the pilot

| Setup | Expected result |
| --- | --- |
| Set Team A at (7, 5) and Team B at (9, 5). Both steer into the crate at (8, 5) in the same tick, with Sprint already spent on both teams. | Neither team receives a charge or scores a point. Both resolve their crashes under Orchard Sprint's respawn rule. |
| Use the original detour, first with Team A's two slots ready and then with both slots spent. | Crossing the crate with both slots ready leaves it in place. With both slots spent, the crate restores only Sprint, the first visible slot. No apple is added to the score. |
| Place an apple at (10, 6) and the two heads at (8, 6) and (12, 6). Both teams call Reel apple and aim toward the same apple in one tick. | The apple stays at (10, 6) and both teams keep their Reel charges. The snakes still make their normal moves. |

The [shared action model](../src/model/roundActions.js) currently checks and spends each team's request separately before either snake moves. The Reel test needs both requests to be checked together before spending either charge. Hot Apple's Rattle needs to check where both snakes finish before spending or showing a success cue. These are checks for the mode implementations in [#83](https://github.com/abdurryy/pushpull/issues/83) and [#87](https://github.com/abdurryy/pushpull/issues/87).

## Player session and team decision

Run a 30-minute paper session with two pairs from the target group, including first-time players. One person presents the cues and moves the board, and one records observations. Use letters for participants. Ask permission to take notes before starting.

| Minutes | Tasks |
| --- | --- |
| 0 to 4 | Explain the session, set up the cards and ask each pair what they control and how they would win from the one-line rule. |
| 4 to 14 | Give each pair a Hot Apple and Switcheroo board. Ask them to protect a lead, then recover after their first plan fails. |
| 14 to 23 | Let pairs use the two actions on each remaining mode's short setup from the table. Use two stations and swap caller roles. Finish unfinished action trials in a follow-up before sign-off. |
| 23 to 28 | Replay the Orchard variants from the same start and swap sides. Ask which route they would take and what they would save for later. Repeat on the pilot once available. |
| 28 to 30 | Ask what each team saw when a move counted or failed and which mode they would replay. |

Questions to ask as the board changes:

- What did you think both teammates controlled when the round started?
- How did you tell whether your call worked?
- What happened when you and your teammate tried different moves?
- When would you save that charge?
- What would make you take the detour?
- Which round would you play again, and why?

Record mode, setup, time, caller, charge before and after, what each player did, any help they received, and the words they used to explain the result. Add actual session notes under [user testing](user-testing/README.md) once the session happens. Check the shortlist with the team, record the agreed order or replacements, and update the affected candidate briefs. Confirm the proposed scoring, recovery and wall details.

The paper comparison gives the team a starting point for approving the roster. The playable pilot in [#83](https://github.com/abdurryy/pushpull/issues/83) is blocked by [#81](https://github.com/abdurryy/pushpull/issues/81). Agree where to record the playable comparison when signing off on the roster. The crate stays optional until the team records its release decision in [#106](https://github.com/abdurryy/pushpull/issues/106).
