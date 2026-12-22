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

## Every note from the session and its state on main

After the session the group handed in two lists of notes. Both came from the 21 December session. Neither is a retest after the fixes. The second list repeats six points from the first: Switcheroo up and down, whose aim is whose, the board size, the Play again panel, the large lobby message and practice on the controller. We checked each note against the issues, the merged pull requests and the code on main at [`d8eeecf`](https://github.com/abdurryy/pushpull/commit/d8eeecf7b359d169fd70c34aac91bdb6f9484bf6) on 22 December. "Merged" means the change is on main and nobody has checked it with players yet.

| Note from the session | Issue | State on main |
| --- | --- | --- |
| A tied mode vote froze the match | [#531](https://github.com/abdurryy/pushpull/issues/531) | Merged in [PR #574](https://github.com/abdurryy/pushpull/pull/574). The issue stays open until four real phones split a vote 2-2 on production. |
| The Ready buttons did not matter, the match went on anyway | [#536](https://github.com/abdurryy/pushpull/issues/536) | Not merged. [PR #573](https://github.com/abdurryy/pushpull/pull/573) is open. |
| A rematch started in the middle of a game | [#535](https://github.com/abdurryy/pushpull/issues/535) | Merged in [PR #576](https://github.com/abdurryy/pushpull/pull/576) |
| Abilities only said "unavailable" | [#537](https://github.com/abdurryy/pushpull/issues/537), [#562](https://github.com/abdurryy/pushpull/issues/562) | Reasons merged in [PR #584](https://github.com/abdurryy/pushpull/pull/584). Visible misses and retries merged in [PR #598](https://github.com/abdurryy/pushpull/pull/598). #562 stays open until it is checked on real phones. |
| Only about three modes showed up in the vote | [#538](https://github.com/abdurryy/pushpull/issues/538) | [PR #585](https://github.com/abdurryy/pushpull/pull/585) checks that the TV and phones show the same two choices. The issue is still open. |
| Show a GIF and a short description for each mode in the vote | [#539](https://github.com/abdurryy/pushpull/issues/539) | Merged in [PR #586](https://github.com/abdurryy/pushpull/pull/586) |
| Browse modes needed a remake, with a GIF for every mode | [#540](https://github.com/abdurryy/pushpull/issues/540) | Merged in [PR #566](https://github.com/abdurryy/pushpull/pull/566). A follow-up for short screens is open in [#569](https://github.com/abdurryy/pushpull/issues/569). |
| The board was too small during play (both lists) | [#541](https://github.com/abdurryy/pushpull/issues/541) | Merged in [PR #580](https://github.com/abdurryy/pushpull/pull/580) |
| The end of the match needed scrolling. Remove the Play again card (both lists). | [#534](https://github.com/abdurryy/pushpull/issues/534) | Merged in [PR #577](https://github.com/abdurryy/pushpull/pull/577). The TV no longer shows the panel. Phones still ask "Play again?", because that is how players choose a rematch. |
| The lobby showed the Google name, not the profile display name | [#532](https://github.com/abdurryy/pushpull/issues/532) | Merged in [PR #581](https://github.com/abdurryy/pushpull/pull/581) |
| Long names spilled out of the team cards | [#533](https://github.com/abdurryy/pushpull/issues/533) | Merged in [PR #582](https://github.com/abdurryy/pushpull/pull/582) |
| "Everyone's in. Start when you're ready." was too big. Remove the preset match cards. (both lists) | [#542](https://github.com/abdurryy/pushpull/issues/542) | Merged in [PR #571](https://github.com/abdurryy/pushpull/pull/571). The message now uses the TV body text size. |
| Practice steering on the TV should send every phone to it. Remove it from the controller. (both lists) | [#543](https://github.com/abdurryy/pushpull/issues/543) | Merged in [PR #565](https://github.com/abdurryy/pushpull/pull/565). Only the TV starts practice. The phone shows "Practice steering" as a status while it runs. |
| Remove the gallery and turn the demo into a practice area | [#545](https://github.com/abdurryy/pushpull/issues/545) | Merged in [PR #587](https://github.com/abdurryy/pushpull/pull/587) |
| What is `/room`, do we need it? | [#544](https://github.com/abdurryy/pushpull/issues/544) | Merged in [PR #599](https://github.com/abdurryy/pushpull/pull/599). Hosting and recovery moved to the TV lobby. |
| Add a global leaderboard to the profile | [#555](https://github.com/abdurryy/pushpull/issues/555) | Merged in [PR #557](https://github.com/abdurryy/pushpull/pull/557) |
| Players could not tell whose arrow was whose, on the board and in trivia (both lists) | [#546](https://github.com/abdurryy/pushpull/issues/546) | Not merged. [PR #601](https://github.com/abdurryy/pushpull/pull/601) is open and shows initials, not the avatar the players asked for. |
| In Switcheroo only left and right were reversed (both lists) | [#553](https://github.com/abdurryy/pushpull/issues/553) | Merged in [PR #588](https://github.com/abdurryy/pushpull/pull/588). All four directions reverse. |
| Double Snake was too fast, and weather changed the snake's speed | [#547](https://github.com/abdurryy/pushpull/issues/547) | Merged in [PR #602](https://github.com/abdurryy/pushpull/pull/602): a 450 ms tick and one cell per tick in any weather. The issue is still open. |
| Only some modes had weather | [#548](https://github.com/abdurryy/pushpull/issues/548) | Only a plan so far, in [PR #603](https://github.com/abdurryy/pushpull/pull/603). |
| A wall hit should reset the round progress and respawn the snake | [#550](https://github.com/abdurryy/pushpull/issues/550) | Only a plan so far, in [PR #604](https://github.com/abdurryy/pushpull/pull/604). |
| Checkpoint Chase had the same layout every time. Add more checkpoints. | [#552](https://github.com/abdurryy/pushpull/issues/552) | Merged in [PR #558](https://github.com/abdurryy/pushpull/pull/558) |
| Reel apple should reach five cells and pull the apple in | [#554](https://github.com/abdurryy/pushpull/issues/554) | Merged in [PR #556](https://github.com/abdurryy/pushpull/pull/556) |
| Hot Apple: hold longer to win, drop the apple when still, total time wins, 90-second rounds | [#551](https://github.com/abdurryy/pushpull/issues/551) | Merged in [PR #563](https://github.com/abdurryy/pushpull/pull/563) |
| Remove Ping | [#549](https://github.com/abdurryy/pushpull/issues/549) | Merged in [PR #589](https://github.com/abdurryy/pushpull/pull/589) |

Every note has an issue. Nobody has seen any of these changes with players yet.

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
