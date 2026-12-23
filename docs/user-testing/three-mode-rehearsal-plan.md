# Three-mode match rehearsal

[Issue #132](https://github.com/abdurryy/pushpull/issues/132) · Simulated phones 20 December 2026 · Players 21 December 2026 · [Result](#result)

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

First-time players played on the live site the day after. The [result](#result) compares the two runs.

## Ask after the match

1. How did you know how many rounds your team needed to win?
2. What told you a round was over and what to do next?
3. How did you know which mode had won the vote?
4. What happened when the phone returned to the match?
5. With sound and motion reduced, what told you it was time to steer?
6. What did you expect to happen when you chose to play again?

## Result

Four classmates who had never played Push/Pull tested it on [pushpull.live](https://pushpull.live) on 21 December for 50 minutes. They used one laptop as the shared screen and four phones. We ran it as our [formative evaluation](2026-12-21-formative-evaluation.md) and let the players explore freely, so they did not follow the tasks above step by step.

| What we wanted to check | Simulated phones, 20 December | First-time players, 21 December |
|---|---|---|
| Start a match without help | Not part of this run | Yes. All four worked out how to set up a lobby, share the code and play together. |
| Explain Best of 5 and the phases of a match | Players needed | Not written down |
| Play three different modes in one match | Yes. Double Snake, Closing Walls and Switcheroo, and the score carried over. | They gave feedback on several modes. We did not write down the match length, the order or the scores. |
| Reload a phone and get the same seat back | Yes | Not written down |
| Follow a handoff with sound off and reduced motion | The match moved on as it should. A simulated phone cannot tell us if it was easy to follow. | Not written down |
| Finish a match and start a rematch | Yes. Same room and seats, score 0-0. | They reached the final results and started a rematch, but it seemed to begin in the middle of a game. |

### Problems that stopped or confused the match

| What happened | Severity | Follow-up |
|---|---|---|
| A tied vote froze the match and the round never started. | 3 | [#531](https://github.com/abdurryy/pushpull/issues/531), changed in [PR #574](https://github.com/abdurryy/pushpull/pull/574). A tied vote then worked with simulated phones. We have no notes from a retest on the live site. |
| The match moved on before everyone had pressed Ready. | 2 | [#536](https://github.com/abdurryy/pushpull/issues/536), and since [PR #665](https://github.com/abdurryy/pushpull/pull/665) the next vote waits for all four |
| A rematch seemed to start in the middle of a game. | 2 | [#535](https://github.com/abdurryy/pushpull/issues/535), fixed in [PR #576](https://github.com/abdurryy/pushpull/pull/576). Since [PR #658](https://github.com/abdurryy/pushpull/pull/658) a rematch starts with a new vote. |

Severity 1 is cosmetic, 2 slows progress, and 3 stops the task. The tied vote was the only problem we rated 3. The formative evaluation lists everything else the players said.

### What we still do not know

- If the four classmates usually play party games with friends, which is the group we made the game for.
- If first-time players can explain how many rounds they need to win, and what happens between rounds. Our notes do not have answers to the questions above.
- If players can follow the change to a new mode with sound off and reduced motion.
- How a real phone handles a reload between rounds. We only have notes from simulated phones.
