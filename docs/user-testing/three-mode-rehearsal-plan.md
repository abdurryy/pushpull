# Three-mode match rehearsal plan

[Issue #132](https://github.com/abdurryy/pushpull/issues/132) · Target 22 December 2026 · Session held 22 December 2026 (see [Group session](#group-session-22-december-2026))

## Goal

Can a new host and four first-time players follow a Best of 5 match through three different modes, recover a phone that returns between rounds, and start a rematch? This is the live release rehearsal. The separate formative evaluation is tracked in [#107](https://github.com/abdurryy/pushpull/issues/107).

## Set up the session

- Invite four first-time players from the target group, such as students or friends who play party games together. Use a first-time host if available. A facilitator reads the tasks and a note-taker records what happens. Use labels such as Player A1 in the notes.
- Use a 1080p TV and four physical phones, including an iPhone and an Android. Use a laptop for the host screen if available and record which display the players watched.
- Choose one hosted build with three released modes that can win the normal room ballot. Record the URL, commit, browsers, and device models before starting. If the build offers fewer than three, record the missing mode as a blocker and book the full run once a suitable build is ready.
- Start at `/tv`. Follow the invite on each phone and let the match open `/room/game` through the usual flow. Before the session, identify how to turn off game sound and enable the device's reduced motion setting for the display showing the board.
- Ask if taking anonymous notes is OK. Explain that we are testing the game. Ask players to think aloud and record when they need help.

## Run the match

Allow about 30 minutes. Use the first 5 minutes for the introduction and joining, about 20 minutes for the match and rematch, and the final 5 minutes for questions. Record the actual time.

| Task to give the group | What to watch for |
|---|---|
| 1. Get everyone into two teams and start a match where the first team to win three rounds wins. | The host selects Best of 5. Players explain the win condition in their own words. |
| 2. Play the first round. When it ends, tell us who is ahead and work out how to play something different next. | The score changes once, players find the next vote, and the mode that wins the vote starts on the TV. |
| 3. Between rounds, have one player reload their phone page and find their way back into the match. | The phone shows the current phase and returns to the same team and seat. The match advances once, with the score intact and no movement from a held direction. |
| 4. Finish the match with three distinct modes played. Repeat one handoff with game sound off and reduced motion enabled on the display. | Players can still tell when voting ends, which mode won, and when they can steer. Track mode and score after each round. If the normal ballots or match length prevent three different modes, record the gap and repeat on the same hosted build. |
| 5. Play again with the same teams. | The host finds Rematch. The room and seats carry over, everyone votes for a new mode and the score resets to 0-0. |

## Technical rehearsal, 20 December 2026

We ran a Best of 5 on local build `b08c7b3` in Chromium 159, with Firebase Auth and Realtime Database emulators. The TV browser was 1920 × 1080. Four separate phone browser sessions joined through the room invite at 390 × 844 and switched to 844 × 390 to steer. The host started at `/tv`, the board opened at `/room/game` and the phones used `/play/room-controller`.

We fixed the ballot draw to offer the intended modes and used a clear-weather response for a repeatable run. The four phones cast the votes and steered through the regular controls. TV sound was off and reduced motion was enabled from the lobby onward.

| Round | Mode voted in and played | Score after the round (A-B) |
| --- | --- | --- |
| 1 | Double Snake | 0-1 |
| 2 | Closing Walls | 0-2 |
| 3 | Switcheroo | 0-3 |

A phone reloaded after Round 1 and returned to the same room, team and seat. Closing Walls started in Round 2 with the score still at 0-1 and all four sticks neutral. Switcheroo started at 0-2. The match ended when Team B reached three wins. The TV summary named the winner and listed all three rounds in order.

The host chose Rematch. Switcheroo started again at 0-0 with the same room and four seats. The run produced one rematch.

The group session took place on 22 December 2026. The result is under [Group session](#group-session-22-december-2026).

## Ask after the match

1. How did you know how many rounds your team needed to win?
2. What told you a round was over and what to do next?
3. How did you know which mode had won the vote?
4. What happened when the phone returned to the match?
5. With sound and motion reduced, what told you it was time to steer?
6. What did you expect to happen when you chose to play again?

## Group session, 22 December 2026

We did not hold a separate rehearsal. The second formative evaluation on 22 December covered the same flow: four players finished a match and pressed Rematch. Its full write-up is in [2026-12-22-formative-evaluation.md](2026-12-22-formative-evaluation.md). Here we check that session against the plan above.

- **Date and length:** 22 December 2026, 30 minutes
- **Version:** not written down. The players saw the vote screen as it was before [PR #637](https://github.com/abdurryy/pushpull/pull/637) went live at 20:25 that evening.
- **Devices:** one shared screen and four iPhones in Chrome, each with the game saved to the home screen. No Android phone.
- **Players:** the same four classmates as on 21 December, two on each team. They were not first-time players.
- **Notes:** we wrote down the feedback for the whole group, not per player, and did not note the time of each comment. We do not have a round-by-round record of modes and scores.

### What we saw, task by task

| Task | What happened | Follow-up |
|---|---|---|
| 1. Get into two teams and start a match | All four joined and played a full match. We did not note which match length the host picked. | none |
| 2. Find the next vote after a round | Players found the vote, but after a tie they could not tell that the winner was picked at random, and they wanted a countdown. They also wanted the losing mode to disappear, and they found the wait after the vote too long. | [PR #637](https://github.com/abdurryy/pushpull/pull/637), [PR #666](https://github.com/abdurryy/pushpull/pull/666). The phones still list all modes: [#641](https://github.com/abdurryy/pushpull/issues/641) |
| 2. Move on to the next round | Players wanted the next round to start when everyone was ready, not after a countdown. | [PR #665](https://github.com/abdurryy/pushpull/pull/665) |
| 3. A phone returns between rounds | Not tested. No phone lost its connection, and we did not ask anyone to reload. | Retest on 23 December |
| 4. Three different modes | Not recorded. The feedback is about Hot Apple and In Sync, so at least those were played. A three-mode playlist gave only one choice in the vote. | [PR #636](https://github.com/abdurryy/pushpull/pull/636), [PR #670](https://github.com/abdurryy/pushpull/pull/670), [PR #674](https://github.com/abdurryy/pushpull/pull/674) |
| 4. A handoff with sound off and reduced motion | Not tested. | Retest on 23 December |
| 5. Play again with the same teams | The players' end-of-match votes did nothing, and the host had to press Rematch. Rematch then gave the same mode again instead of a new vote. The score was shown twice on the end screen. | [PR #663](https://github.com/abdurryy/pushpull/pull/663), [PR #658](https://github.com/abdurryy/pushpull/pull/658). The score still shows twice between rounds: [#633](https://github.com/abdurryy/pushpull/issues/633) |

No problem stopped the match. Every follow-up above is merged or has an open issue, so we found no new release blocker.

## Completion checklist

- [ ] The host and players explained Best of 5 and identified voting, the mode reveal, live play and results. *They identified voting, live play and results. We did not ask them to explain the match length.*
- [ ] Three distinct modes started and finished in a hosted match. Scores carried over between rounds. *Not recorded.*
- [ ] The returning phone recovered its team and seat. The match advanced once. *Not tested on 22 December. Covered by the technical rehearsal on 20 December, and planned for the 23 December retest.*
- [ ] One handoff was readable with game sound off and reduced motion enabled. *Not tested with players. Covered by the technical rehearsal on 20 December.*
- [ ] The same room and teams started a rematch at 0-0. *They started a rematch, but it kept the same mode, and we did not note the score. Rematch now opens a new vote and starts at 0-0 ([PR #658](https://github.com/abdurryy/pushpull/pull/658)).*
- [ ] The write-up records the tested build, routes, actual outcomes and links to any blockers. The PR links to that write-up. *Outcomes and follow-ups are recorded. The build was not written down.*

## What this session could not show

- **First-time players.** These four had played the day before, so they already knew how to join and steer.
- **Android.** All four phones were iPhones.
- **A returning phone and reduced motion.** We did not try either with players.

The retest planned for 23 December in the [formative evaluation](2026-12-22-formative-evaluation.md#retest-with-four-phones) covers the returning phone and the new Ready, vote and Rematch flow. It does not cover Android or reduced motion yet.
