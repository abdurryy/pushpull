# Release test matrix for the eight modes

Track keyboard play and a hosted TV room with four phones for [#105](https://github.com/abdurryy/pushpull/issues/105). Use the released roster from [#81](https://github.com/abdurryy/pushpull/issues/81). Orchard Sprint is the released version without a refill crate.

## Checks for each mode

1. Start a round. Check that opposite inputs cancel and that the correct pair of inputs moves the snake. In Switcheroo, repeat after the flip using the new directions.
2. Follow the goal in the table. Check the visible result and score. Replay and check that the score carries over, both teams' actions are ready and the mode-specific board state resets.
3. Check a timeout and a tie. Confirm that a draw leaves the score unchanged. Record the tie-break or draw fallback used.

| Mode | Goal or cue to verify | Keyboard | TV and four phones |
| --- | --- | --- | --- |
| Double Snake | Collect an apple, then win by length at timeout. | Pending | Pending device session |
| Orchard Sprint | Pick up an apple and win on apple count at timeout. | Pending | Pending device session |
| Wraparound | Cross a seam and confirm the snake appears at the opposite edge. | Pending | Pending device session |
| In Sync | Try one stick alone, then move with matching sticks. | Pending | Pending device session |
| Checkpoint Chase | Clear the checkpoints in order and see the next marker change. | Pending | Pending device session |
| Hot Apple | Pick up the hot apple and hold it until the meter fills. | Pending | Pending device session |
| Closing Walls | See the warning and smaller safe area. Cross the new boundary to end the round. | Pending | Pending device session |
| Switcheroo | See the warning and move with opposite physical horizontal inputs during the flip. | Pending | Waiting for [#89](https://github.com/abdurryy/pushpull/issues/89) and a device session |

## Hosted session

Record the build or URL, date, TV/browser, four phone/browser combinations and the result of each check. For a failure, add the affected mode, what each player did, what the TV and phones showed, and a link to the bug. Record any untested check as pending.

After a Switcheroo round, vote for Double Snake in the same room. Check that the four seats and match score carry over, both teams steer normally, the flip cues clear and Double Snake starts with fresh action charges. Record the result here after the hosted session.
