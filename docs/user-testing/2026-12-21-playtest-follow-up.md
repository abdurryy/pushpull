# Follow-up to the 21 December playtest

This is the follow-up for [#108](https://github.com/abdurryy/pushpull/issues/108). The [50-minute formative session](2026-12-21-formative-evaluation.md) recorded that all four players disliked the wait after voting. The notes describe the other findings for the group and do not give individual counts. We ranked a stopped match first, then the wait that all four mentioned, then problems that made a round or rematch harder to understand.

## Findings and changes

| Rank | What happened in the original session | Change and current state |
| --- | --- | --- |
| 1 | A 2-2 vote stopped the match. Impact 3. Individual count unknown. | The host now refreshes its server clock before advancing a vote when its estimate is stale. [#531](https://github.com/abdurryy/pushpull/issues/531), [merged PR #574](https://github.com/abdurryy/pushpull/pull/574). The hosted reproduction remains open. |
| 2 | All four disliked the wait after voting. Impact 2. The group did not time it. | The ballot now shows a short rule and a gameplay preview before players choose. [#539](https://github.com/abdurryy/pushpull/issues/539), [merged PR #586](https://github.com/abdurryy/pushpull/pull/586). The mode intro still lasts 25 seconds. The Ready change in [PR #573](https://github.com/abdurryy/pushpull/pull/573) is tracked separately in [#536](https://github.com/abdurryy/pushpull/issues/536). |
| 3 | A rematch appeared to resume an old round. Impact 2. Individual count unknown. | The host starts the same mode as a new match with the same seats, round one and a fresh score. [#535](https://github.com/abdurryy/pushpull/issues/535), [merged PR #576](https://github.com/abdurryy/pushpull/pull/576). |
| 4 | The phone said an action was unavailable without telling teammates when they could use it. Impact 2. Individual count unknown. | Phones explain what to do and give the pair about two seconds to agree on most calls. A waiting state tells the first player that the game is still listening for their teammate. [#537](https://github.com/abdurryy/pushpull/issues/537), [merged PR #584](https://github.com/abdurryy/pushpull/pull/584). |
| 5 | The group suggested longer reach and clearer movement for Reel apple. The notes give no count or impact rating. | Reel apple reaches five cells and shows the apple moving to the snake. This gives both teammates feedback on the item they pulled. [#554](https://github.com/abdurryy/pushpull/issues/554), [merged PR #556](https://github.com/abdurryy/pushpull/pull/556). |

## Repeat the original tasks

Use one screen and four phones. Record the deployed build, browser versions, start and end times, and anonymised notes for each player. If possible invite the same players. Ask them to start a match and play together without prompting them through the screens.

| Task | What to record |
| --- | --- |
| Agree on what to play, then try a vote split evenly between the two choices. | Whether the winner, intro, countdown and first playable frame all appear. Measure the wait from the final vote and note when each player says they are ready and can explain the goal. |
| Finish the match and play it again with the same teams. | Whether anyone expects the previous round or score to carry over. Check that the TV and phones show round one at 0 to 0. |
| Try a team action when it is available and when a partner has yet to confirm. | What each teammate expects to happen, what they do after the first press and whether they can say why a call succeeded or missed. In Orchard Sprint, ask them to point to the apple they tried to pull. |

Ask what each player noticed while they waited and what they would change. Record what they did along with what they said. For the timing, compare the observed wait with the time they needed to understand the rules. The original session has no timing measurement to compare against.

## Technical retest, 21 December

We retested [`fc73ca9`](https://github.com/abdurryy/pushpull/commit/fc73ca9d0e5fa48453753b94db458edf4c5a2f04) with Chromium and local Firebase emulators. The test used four simulated phones where the task needed a room.

| Check | What happened |
| --- | --- |
| Split ballot with a stale TV clock | The TV and phones showed the saved winning mode. The intro, countdown and round all ran. Reproduce with `npm run test:room -- --tied-vote`. |
| Rematch | The room rules test kept the same mode and seats, reset the score and rejected stale steering input. It also checked a missing seat and allowed the rematch after the player returned. |
| Team action feedback | The four-controller browser test saw a missed and a successful Double Snake call, then opened Orchard Sprint through its vote. Reproduce with `npm run test:room -- --action-feedback`. |
| Reel apple | The targeted action tests confirmed a pull at five cells, rejected a blocked pull and kept both charges when both teams pulled the same apple. |

The 298 unit tests, production build and room rules integration suite passed. A repeat session with players on production is pending. We still need to learn how much intro time people need and whether they can follow an action and explain why it counted or missed. Keep this follow-up open until those observations are recorded.
