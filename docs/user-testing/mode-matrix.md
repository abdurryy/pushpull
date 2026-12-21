# Release test matrix for the eight modes

Track keyboard play and a hosted TV room with four phones for [#105](https://github.com/abdurryy/pushpull/issues/105). Use the released roster from [#81](https://github.com/abdurryy/pushpull/issues/81). Orchard Sprint is the released version without a refill crate.

## Checks for each mode

1. Start a round. Check that opposite inputs cancel and that the correct pair of inputs moves the snake. In Switcheroo, repeat after the flip using the new directions.
2. Follow the goal in the table. Check the visible result and score. Replay and check that the score carries over, both teams' actions are ready and the mode-specific board state resets.
3. Check a timeout and a tie. Confirm that a draw leaves the score unchanged. Record the tie-break or draw fallback used.

| Mode | Goal or cue to verify | Keyboard | TV and four simulated phones |
| --- | --- | --- | --- |
| Double Snake | Collect an apple, then win by length at timeout. | Pass. Team A grew by one and won at timeout. | Pass. Expired and used Dash, used the other three calls, and checked the scorecard and fresh controls at Go. |
| Orchard Sprint | Pick up an apple and win on apple count at timeout. | Pass. Team A led 1 to 0 in apples and won at timeout. | Pass. A crash gave no point. Apples decided the timeout and both calls reset on replay. |
| Wraparound | Cross a seam and confirm the snake appears at the opposite edge. | Pass. Team A crossed the top seam, collected an apple and won at timeout. | Pass. Crossed the seam, used both calls, and replayed after a timeout win. |
| In Sync | Try one stick alone, then move with matching sticks. | Pass. One stick left the snake still. The pair collected an apple and won at timeout. | Pass. Conflicting sticks held the team still. The same four seats and score carried into Double Snake. |
| Checkpoint Chase | Clear the checkpoints in order and see the next marker change. | Pass. The next markers were A1, A2 and A3. The last marker won the round. | Pass. Cleared all checkpoints and reset the markers. A tied timeout left the score unchanged. |
| Hot Apple | Pick up the hot apple and hold it until the meter fills. | Pass. Team A won after holding the apple for 16 ticks. | Pass. A contested hold awarded one point. Both calls reset on replay. |
| Closing Walls | See the warning and smaller safe area. Cross the new boundary to end the round. | Pass. The wall moved in by one cell. Team B crossed it and Team A won. | Pass. Showed the warning and reached the new boundary. Replay restored the full board and action charges. |
| Switcheroo | See the warning and move with opposite physical horizontal inputs during the flip. | Pass. During the flip, A1 pressed left and A2 pressed right to move the snake right. Team A won when Team B hit a wall. | Pass. TV and phones showed the flip. Replay restored both calls and the vote to Double Snake kept the 1 to 1 score. |

## Keyboard results, 2026-12-16

Tested `main` at `5cfbb60c99ed30d7dc1ce904037fcea23bc3c972` in local Chromium. Open `/demo?mode=<mode-id>` through Vite. Browser tests pressed the normal controls, used seed `27000` for pickups and advanced the browser clock for the timeouts. Team A used `W A S D` and `T F G H`, and Team B used `I J K L` and the arrow keys.

All eight modes started at 0 to 0. Opposite directions canceled before both players agreed on a move. Each win showed a score of 1 to 0. On replay, the snakes, round timer, sticks and action charges reset. The checkpoint order, apple count or holder, walls and Switcheroo phase also reset in the modes that use them.

In each second round, both teams stayed idle until the timer reached zero. The trivia request was blocked in the browser to exercise the draw fallback. **Continue with a draw** kept the score at 1 to 0 in every mode. Each third round started and was playable. The Switcheroo run used the cue already on `main`. The [hosted session notes](#hosted-session) cover the later test of the board cue from [PR #489](https://github.com/abdurryy/pushpull/pull/489).

## Local TV and controller results, 2026-12-17

The keyboard suite and the hosted room suite passed all eight modes against `1bfe64530abb910fa60dcab4d44bd5188370eae1` from [PR #489](https://github.com/abdurryy/pushpull/pull/489). Each local room used a TV browser and four simulated controllers with the Firebase Auth and Realtime Database emulators. The Switcheroo run checked the warning and active phase, reconnected a phone with its charge still spent, and returned to Double Snake with normal steering and new action charges.

With the emulators running, use `npm run test:room -- --mode all --seed 42` to repeat the run. The room note in each row lists the checks made in that mode. The tie at timeout and draw fallback were also exercised across all eight modes in the keyboard suite.

## Hosted session

Record the build or URL, date, TV/browser, four phone/browser combinations and the result of each check. For a failure, add the affected mode, what each player did, what the TV and phones showed, and a link to the bug. Record any untested check as pending.

After a Switcheroo round, vote for Double Snake in the same room. Check that the four seats and match score carry over, both teams steer normally, the flip cues clear and Double Snake starts with fresh action charges. Record the result here after the hosted session.

### Results reported from real phones

| Mode | Verified with real phones | Still to record |
| --- | --- | --- |
| Double Snake | Pending | Complete the mode checks above. |
| Orchard Sprint | Pending | Complete the mode checks on the build with the five-cell Reel apple change. |
| Wraparound | Pending | Complete the mode checks above. |
| In Sync | Pending | Complete the mode checks above. |
| Checkpoint Chase | Pending | Complete the mode checks on the build with generated five-checkpoint courses. |
| Hot Apple | Pending | Complete the mode checks above. |
| Closing Walls | Pending | Complete the mode checks above. |
| Switcheroo | Up and down worked normally. Left and right flipped for the affected player. The group confirmed that the cue identified the affected player and that teammates could plan a turn without help. The change felt fast. | Record the result and score, timeout and draw, replay reset, and the same-room handoff to Double Snake. Recheck steering on any build that includes #553. |

The Switcheroo observations come from [the #89 group test](https://github.com/abdurryy/pushpull/issues/89#issuecomment-7911723624). The notes do not identify the build or the phone models. Add those details if available.

The [21 December formative evaluation](2026-12-21-formative-evaluation.md) recorded that a tied **mode vote** prevented the next round from starting ([#531](https://github.com/abdurryy/pushpull/issues/531)) and that a rematch appeared to resume an old round ([#535](https://github.com/abdurryy/pushpull/issues/535)). Recheck both on the build used for this matrix. A tied mode vote is separate from an in-game draw.
