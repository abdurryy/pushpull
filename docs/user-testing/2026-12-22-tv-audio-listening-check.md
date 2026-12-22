# TV audio listening check, 2026-12-22

- **Issue:** #110 (follows #67, #98 and the mode cues from #286)
- **Devices:** the TV speakers and the laptop speakers
- **Build:** the deployed app on 2026-12-22 (commit not recorded)
- **Listener:** Casper Waller (one listener, not a group of players)
- **Rounds played:** 5
- **Not a user test:** this is a listening check by a team member. It does not count as a documented user session.

## What we checked

| Check | Result |
|---|---|
| Listened to the last ten seconds layer and the results music | Done, sounded fine |
| Could tell a score, a crash and a round start apart without looking at the board | Yes |
| Mode cues are easy to tell apart (Sprint and Dash, Edge hook and Slipstream), Echo step does not sound like `eat`, Team A and Team B differ | Yes |
| Any cue got annoying after many plays, or overlapping cues blurred together | No |
| With sound off, the same events are still visible on screen | Yes |

## Findings

- No cue was confused or missed, on either the TV or the laptop speakers.
- No cue became annoying over 5 rounds.
- We found nothing to change, so we made no audio changes. The issue says not to change audio without evidence.

## What this check does not cover

- Only one listener, who knows the game. We did not ask players who have never heard the cues to name them.
- 5 rounds is a short run. We did not play 20 rounds in a row.
- We did not record exact levels in this check. The render script and the Sound tests page on `/components` hold the level numbers.

## Follow-up

No follow-up issues. If players in the formative session (see the 2026-12-22 formative evaluation) mix up a cue, open an issue for that cue then.
