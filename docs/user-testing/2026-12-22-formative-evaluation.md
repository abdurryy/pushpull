# Second formative evaluation, 22 December 2026

The four classmates from [Monday's session](2026-12-21-formative-evaluation.md) came back and played again. They finished a match and pressed Rematch. Most of their feedback was about what happens between rounds: the vote, the wait and who decides what comes next.

## How we ran the test

- **Length** 30 minutes
- **Players** The same four classmates as on 21 December, two on each team
- **Setup** One shared screen and four iPhones as controllers. All four used Chrome and had saved the game to their home screen. We had no Android phone.
- **Version** We did not write down the exact version. The feedback describes the vote screen as it looked before [PR #637](https://github.com/abdurryy/pushpull/pull/637) went live at 20:25 on 22 December, so the group played an earlier version than that.

They played a match to the end and then pressed Rematch. No phone lost its connection. We wrote down the feedback for the whole group, so we do not know how many players said each thing.

## What they said and what we changed

| Feedback | What we changed |
| --- | --- |
| **Voting** | |
| After a tie, it was not clear that the winner was picked at random. They also wanted a countdown. | The TV says "Tie vote" and "Chosen at random", and counts down to the start. [PR #637](https://github.com/abdurryy/pushpull/pull/637) |
| When a mode had won, the other one should disappear. | The TV shows only the winner. [PR #637](https://github.com/abdurryy/pushpull/pull/637). The phones still list all the modes, which is part of [#641](https://github.com/abdurryy/pushpull/issues/641). |
| The wait after the vote should be 15 seconds instead of 30. | It went from 28 to 15 seconds. [PR #666](https://github.com/abdurryy/pushpull/pull/666) |
| The choices for the next game did not feel random. | Every vote has three random modes. Modes that have been offered least come first, and the last winner is left out. [PR #645](https://github.com/abdurryy/pushpull/pull/645) |
| A mixed playlist with three modes gave only one option in the vote. | We took the playlist setting out of the lobby, so a new match always starts with a vote. [PR #636](https://github.com/abdurryy/pushpull/pull/636) |
| **Between rounds and after the match** | |
| The next round should start when everyone is ready, not after a countdown. | The countdown is gone. The next vote opens when all four have pressed Ready. [PR #665](https://github.com/abdurryy/pushpull/pull/665) |
| The players' votes at the end did nothing. The host had to press Rematch. | The phones decide between Rematch and New teams. [PR #663](https://github.com/abdurryy/pushpull/pull/663) |
| Rematch gave the same mode again instead of a new game. | Rematch opens a new vote and starts from 0-0. [PR #658](https://github.com/abdurryy/pushpull/pull/658) |
| The score was shown twice on the same screen. | The end screen shows it once. [PR #663](https://github.com/abdurryy/pushpull/pull/663). The screen between rounds still shows it twice, see [#633](https://github.com/abdurryy/pushpull/issues/633). |
| **Modes** | |
| Hot Apple: a dropped apple should land behind you, or you should have to hold it in a certain zone. | The team with the apple has to carry it to a marked quarter of the board and stay there. If they miss it or leave, the apple lands far away. [PR #670](https://github.com/abdurryy/pushpull/pull/670) |
| Remove In Sync. | Removed. Seven modes are left. [PR #674](https://github.com/abdurryy/pushpull/pull/674) |
| **Lobby and profile** | |
| Remove the practice steering button from the lobby. | Removed. [PR #636](https://github.com/abdurryy/pushpull/pull/636) |
| The profile page flickered when it saved. | We had changed this the evening before in [PR #593](https://github.com/abdurryy/pushpull/pull/593). On 23 December we checked a slow save again, and the settings stayed in place. |

## What we chose to skip

- **A practice mode for phones.** It would have made things too complicated for us.
- **Two initials everywhere.** The new design solves this in the game, where a small badge with both initials follows each player's arrow ([PR #628](https://github.com/abdurryy/pushpull/pull/628)). A few other places, like the profile, still show one letter.

## What we learned from testing twice

- **Rematch.** On Monday a rematch seemed to continue an old game, so we made it start over at round one in the same mode ([PR #576](https://github.com/abdurryy/pushpull/pull/576)). On Tuesday we saw that this was only half of the problem. The players wanted to choose again, so now they vote.
- **The wait after voting.** On Monday all four disliked it. We first added a preview and a short rule to the vote ([PR #586](https://github.com/abdurryy/pushpull/pull/586)) and kept the time. They brought it up again on Tuesday, so we cut the time too.
- **Practice.** We put a practice button in the lobby after Monday's session ([PR #565](https://github.com/abdurryy/pushpull/pull/565)). On Tuesday they wanted it gone.
- **Hot Apple.** They gave us two ideas and we built on both. The marked quarter also gives teammates a place they have to agree on and steer to together, and that is what the game is about.

## Retest with four phones, 23 December 2026

We first tested the changes above with simulated phones. On 23 December the four of us in the project group played on [pushpull.live](https://pushpull.live) with four real phones, both iPhone and Android. This shows that the changes work on real phones. It does not show whether a new player understands them, because we already know the game.

We did not write down the exact version, the phone models or the browsers. We played before 17:28, so the scoring change in [PR #709](https://github.com/abdurryy/pushpull/pull/709) and everything after it was not part of this test.

| What we did | What we looked for | Result |
| --- | --- | --- |
| Joined with four phones. | Everyone gets a seat. | Worked. Each phone used its own Google account, and at least one joined with the QR code. |
| Split the vote. | It is clear why that mode won. | Worked for us. We did not test if 15 seconds is enough for a new player to understand the rules. |
| Turned off the internet on one phone for about 10 seconds during a round. | The player gets the same seat back and can steer again. | Worked. |
| Voted for Rematch on all four phones. | A new vote opens without the host pressing anything, and the score is 0-0. | Worked. |
| Let three players press Ready before the fourth. | The next vote opens only after the fourth press. | Not tested on real phones. |
