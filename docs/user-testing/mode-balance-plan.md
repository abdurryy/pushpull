# Mode balance playtest and score sheet

Issue [#106](https://github.com/abdurryy/pushpull/issues/106). Use two pairs, one shared screen and four phones. Set aside about 30 minutes per block. Continue in a second block if needed to cover every released action. Assign one facilitator and one note-taker.

Record the date, build or URL, devices, pairs and actual duration. Use pair labels A and B. Use the same build and the same starting opportunity for both pairs, and swap sides before comparing the results.

## Play the modes

1. Ask each pair to make progress while guiding the snake together. Then ask them to try disagreeing on purpose. Record how long it takes to make a useful move, how close the result is, any confusing loss, and whether either pair asks to play again.
2. For each action, try a coordinated use at a good moment, an early use that spends the charge, and a call when teammates disagree. When it matters, also try repeated presses and one person making every call. Give both pairs the same opportunities and swap who calls.
3. Ask the players what happened and when they would save the charge. Record what you saw before explaining the action. If a pair wins more often, note whether timing, the side, or something else explains the difference. Retest any proposed change with both pairs.

## Score sheet

| Mode | First useful move and result by side | Confusing loss or rematch request | Keep or change, with priority |
| --- | --- | --- | --- |
| Double Snake | | | |
| Orchard Sprint | | | |
| Wraparound | | | |
| In Sync | | | |
| Checkpoint Chase | | | |
| Hot Apple | | | |
| Closing Walls | | | |
| Switcheroo | | | |

Fill in one line per action, even when two actions are grouped below. Use the labels shown in the tested build and mark an action as pending if it was skipped.

| Mode | Actions to cover |
| --- | --- |
| Double Snake | Dash, Ping, Shed, Hold up |
| Orchard Sprint | Sprint, Reel apple |
| Wraparound | Edge hook, Slipstream |
| In Sync | Echo step, Unison |
| Checkpoint Chase | Tag from here, Corner cut |
| Hot Apple | Steady grip, Rattle |
| Closing Walls | Tuck tail, Hold wall |
| Switcheroo | Steady stick, Pass the flip |

| Action and pair | When cooperation helped | What early use cost | Conflicting input, repeated calls or one caller | Keep or change |
| --- | --- | --- | --- | --- |
| | | | | |

## Compare Orchard Sprint crate variants

Use the same seed for the no-crate and refill runs. Give both pairs a clear trip to the next apple and a longer route to the crate. Ask them to choose a route with one spent action, then switch sides and repeat. Record each route, apple totals or finish times, and whether the crate decided the result. The ordinary room vote uses the no-crate version. The local demo routes are `/demo?mode=orchard-sprint` and `/demo?mode=orchard-sprint-crates`. Record the seed used by the local test setup. If you cannot repeat the layout, mark the same-seed comparison as pending.

For the **paper Quick turn comparison**, reuse the same crate position and detour. Show each pair two slots before pickup. Sprint is spent and Reel apple is ready. After pickup, show one of these two versions of the same slots. Try both versions with each pair and vary which one they see first.

| Before pickup | After refill | After replacement |
| --- | --- | --- |
| Slot 1 is Sprint, spent. | Slot 1 is Sprint, ready. | Slot 1 is Quick turn, ready. |
| Slot 2 is Reel apple, ready. | Slot 2 is Reel apple, ready. | Slot 2 is Reel apple, ready. |

Ask what changed and when they would use it **before** showing the move. Then use the board below. The head faces right. For Quick turn, agree on up. The head goes up to the empty cell and then right onto the apple in the same tick. The wall in front of the head makes the direct path unsafe. Use the same board to compare the refill choice and ask which route the pair would take.

```text
. . . .
. . A .
. > # .
. . . .

>  snake head facing right
#  blocked cell
A  apple
```

| Pair and starting side | Variant and seed | Direct route or detour | Reward explained in their own words | Effect on outcome or predicted move |
| --- | --- | --- | --- | --- |
| | No crate | | | |
| | Refill | | | |
| | Quick turn on paper | | | |

Use the Quick turn answers to assess whether the changed slot and move make sense. Record competitive results from the played rounds. Keep the crate out of the default roster until both pairs can explain the reward and the detour and the matches stay competitive. Record a decision to keep the current version, release refill, or test Quick turn further.

## Existing observations

- The [four-phone #105 report](mode-matrix.md#results-reported-from-real-phones) confirms that the eight modes could finish and replay. It does not record early use, coordinated use or side swaps per action.
- The [formative session](2026-12-21-formative-evaluation.md#what-we-observed) found that players did not always understand why an action was unavailable. [#537](https://github.com/abdurryy/pushpull/issues/537) tracks that feedback.

## Technical check

On build `fb7d259`, both Orchard Sprint room tests passed with four simulated phones and seed 42. The no-crate race exercised a crash, both team actions, a timeout win, and a fresh round. The refill pilot restored one spent Sprint charge, showed the returned action on the TV, and started a fresh round. The pilot test positioned a snake beside the crate to check the pickup. Compare the detour and player reactions separately in the group session.

- `npm run test:room -- --mode orchard-sprint --seed 42`
- `npm run test:room -- --mode orchard-sprint-crates --seed 42`
