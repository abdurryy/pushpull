# Formative evaluation, 21 December 2026

All four players figured out how to set up a lobby, share the code and play together without our help. All four also disliked waiting for the game to start after voting. In a separate incident, a tied vote stopped the match.

## How we ran the test

- **Session** [#107](https://github.com/abdurryy/pushpull/issues/107), 50 minutes on [pushpull.live](https://pushpull.live)
- **Players** Four classmates who had never played Push/Pull
- **Setup** One laptop as the shared screen and four phones as controllers
- **Tested by** Abdurrahman Giumale, Casper Waller, Aryan Masiul and Faraz Ahmad

We designed Push/Pull for young adults who play party games with friends. Our classmates played together in one room using a shared screen and their phones, which matched the setup we designed for. Our notes do not say whether they usually play party games with friends.

We wanted to see where first-time players got stuck when setting up and playing a match. We asked them to create a lobby, share the room code and play together. From there, they explored freely. We watched how they moved between screens. They listed what they found confusing. We took no photos.

## What we observed

We recorded feedback for the group. Apart from setup and the wait after voting, we did not record individual counts. A dash means the count is unknown. We rated the impact from 3 (blocked play) to 2 (made play harder or slower) to 1 (cosmetic).

| What happened | Players | Impact | Follow-up |
| --- | --- | --- | --- |
| A tied vote froze the match. The round never started. | - | 3 | [#531](https://github.com/abdurryy/pushpull/issues/531) |
| Players disliked the wait between voting and starting the mode. We did not time it. | 4 of 4 | 2 | Revisit timing in [#108](https://github.com/abdurryy/pushpull/issues/108) |
| The match advanced even when players had not pressed Ready. | - | 2 | [#536](https://github.com/abdurryy/pushpull/issues/536) |
| A rematch appeared to start midway through a game. Players expected round one. | - | 2 | [#535](https://github.com/abdurryy/pushpull/issues/535) |
| Players could not tell whose arrow was pointing where on the board or in trivia. | - | 2 | Identify each arrow with the player's avatar [#546](https://github.com/abdurryy/pushpull/issues/546) |
| Team actions said “unavailable” without explaining when players could use them. | - | 2 | [#537](https://github.com/abdurryy/pushpull/issues/537) |
| Players saw about three modes during voting and wanted to see how each worked before choosing. | - | 2 | Check the choices [#538](https://github.com/abdurryy/pushpull/issues/538) and show a GIF and a short description [#539](https://github.com/abdurryy/pushpull/issues/539) |
| The board looked too small on the shared screen. | - | 2 | [#541](https://github.com/abdurryy/pushpull/issues/541) |
| The final results required scrolling. | - | 2 | Fit the summary on one screen and remove the Play again panel [#534](https://github.com/abdurryy/pushpull/issues/534) |
| The lobby did not show the chosen profile name. Long names spilled out of team cards. | - | 2 | Use display names [#532](https://github.com/abdurryy/pushpull/issues/532) and fit long names [#533](https://github.com/abdurryy/pushpull/issues/533) |
| In Switcheroo, reversed controls only flipped left and right. | - | 2 | Reverse up and down too [#553](https://github.com/abdurryy/pushpull/issues/553) |
| Double Snake felt too fast. Weather affected only some modes. | - | 2 | Slow Double Snake down [#547](https://github.com/abdurryy/pushpull/issues/547) and give every mode a weather effect that keeps speed steady [#548](https://github.com/abdurryy/pushpull/issues/548) |
| Checkpoint Chase repeated the same layout. | - | 2 | Add more checkpoints and vary the route [#552](https://github.com/abdurryy/pushpull/issues/552) ([PR #558](https://github.com/abdurryy/pushpull/pull/558)) |
| The lobby start message looked too large. | - | 1 | Make the message smaller and remove the preset match cards [#542](https://github.com/abdurryy/pushpull/issues/542) |

### How much time do players need after voting?

An earlier test led us to extend the instructions because players could not finish reading them [#426](https://github.com/abdurryy/pushpull/issues/426). This group wanted to start sooner. In the next test, we should check when each player feels ready and whether they can explain the goal at that point. That would help us decide whether to let the group start early while giving slower readers enough time.

## Other suggestions from the session

These were ideas for changes. We did not count votes for them.

- **Practice.** Let the host start practice for all phones from the shared screen and remove the separate controller shortcut [#543](https://github.com/abdurryy/pushpull/issues/543). Turn the keyboard demo into a practice area and hide the gallery [#545](https://github.com/abdurryy/pushpull/issues/545).
- **Navigation.** Check whether we still need `/room` [#544](https://github.com/abdurryy/pushpull/issues/544). Show a GIF for every mode on [Browse modes](https://pushpull.live/tv/modes) [#540](https://github.com/abdurryy/pushpull/issues/540). Add a global leaderboard to the profile [#555](https://github.com/abdurryy/pushpull/issues/555) ([PR #557](https://github.com/abdurryy/pushpull/pull/557)).
- **Collisions and actions.** After a wall hit, reset round progress and respawn the snake if its starting cell is free [#550](https://github.com/abdurryy/pushpull/issues/550). Remove Ping from Double Snake [#549](https://github.com/abdurryy/pushpull/issues/549).
- **Hot Apple.** Make players hold the apple longer. Over a 90-second round, count total time in possession and drop the apple if the carrier stays still too long [#551](https://github.com/abdurryy/pushpull/issues/551).

## What we changed and what we still need to check

Players wanted Reel Apple to pull an apple in from five cells away and show it moving towards the snake [#554](https://github.com/abdurryy/pushpull/issues/554). We added the longer reach and a sliding animation in [PR #556](https://github.com/abdurryy/pushpull/pull/556). We still need to check whether players can tell when the apple is in range and follow its movement.

The [playtest follow-up](2026-12-21-playtest-follow-up.md) links the highest-priority findings to shipped changes and records the technical retest. The same players came back for a [second session on 22 December](2026-12-22-formative-evaluation.md).
