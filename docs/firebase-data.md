# Firebase data map for profiles and rounds

Use this map to find the path, writer and lifetime for a field. It covers the room paths, the profile persistence from [#22](https://github.com/abdurryy/pushpull/issues/22) and the proposed contract for [#30](https://github.com/abdurryy/pushpull/issues/30), [#103](https://github.com/abdurryy/pushpull/issues/103), [#122](https://github.com/abdurryy/pushpull/issues/122) and [#130](https://github.com/abdurryy/pushpull/issues/130).

## Current room paths

Any authenticated user who knows a code can read `rooms/{code}` and its children. The room list at `rooms` is denied. Join currently reads metadata and then reads the whole room to check existing membership and free seats. Shared phases, round results and ballots are planned. [Current rules](../database.rules.json) · [Room service](../src/persistence/roomSync.js)

| Path under `rooms/{code}` | Fields, defaults and validation | Writer and lifetime |
| --- | --- | --- |
| `meta` | `hostUid` is the creator's UID. `expiresAt` is Unix milliseconds, in the future and at most 24 hours from the rule's server time. The client reserves a four-character code and uses roughly a day. | The host reserves once with `createRoom`. A host can delete the whole room. After expiry any signed-in user can delete it under the current rules. Expiry blocks new activity and does not itself schedule deletion. |
| `hostOnline` | A boolean, absent until the host registers. Only `true` signals presence. | The host sets it on connect and registers `false` for disconnect. It ends with the room. |
| `practiceHostEpoch` | Starts absent. Matches the current `hostInputEpoch` during TV-led steering practice. Seated phones show the controller while this value matches in the lobby and the host is online. | Only the host can set or clear it. Ending practice clears it. Reconnecting with a new host input epoch invalidates an older practice session. |
| `seats/{seat}` | `s1` through `s4` map to UIDs. The map starts absent. A claim must match the player's seat in the same write. | Each player claims an unoccupied seat and can release their own along with their player record. |
| `players/{uid}` | `name` is 1–12 characters (the rules accept 80), set from the profile display name when claiming the seat, or from the Auth name if the profile is unavailable. An empty name falls back to `Player`. `side` starts at `center` and can be `a` or `b`, at most two on each team. `seat` must match the reserved seat and stays fixed. | Each signed-in player writes their own record. Joining and leaving update the seat and player together. |
| `inputs/{uid}` | `stick` is `idle` or a cardinal direction. Optional `button` is `dash`, `hook` or `reach`. Optional `buttonAt` is a timestamp at or before server time. Optional `heldAt` is the server time of the last signal that a direction is still held, sent every second. An absent record is neutral. | Only the player can publish their input. The client clears it on disconnect, reconnect and leave. Closing the room removes all input records. |
| `roundResults/{roundId}` | `outcome` is `a`, `b` or `tie`. `finishedAt` is the server time. `teams.a` and `teams.b` hold nonnegative integer `apples` and `cancellations`. `players/{uid}` holds what each player did ([#680](https://github.com/abdurryy/pushpull/issues/680)), as ten whole numbers from 0 to 1000: `pulls`, `fixes`, `scored`, `teamScores`, `landed`, `wasted`, `crashes`, `lateScores`, `turns` and `followed`. `teammateStats.js` says when each one goes up. Absent for an interrupted round. | The host creates it once when the round ends, and nobody can change it. It ends with the room. It has its own path so that a TV running against older rules can still finish the round. |

The current game board, clock and score are local to the TV's game model. The room model and persistence code are coordinated by Abdurrahman, with Faraz proposed for room sync and Firebase. Aryan owns the game model. [Room model](../src/model/RoomModel.js) · [Game model](../src/model/DemoModel.js) · [Team ownership](../README.md#team)

## Proposed access and rollout

- **Match history.** The owner can create individual `matchHistory` entries and never change or delete them. Profile writes have their own policy. Keep Auth credentials and private preferences out of rooms.
- **Room data.** Grant a whole-room read only to the host and current members. A member has a player record and the matching seat claim. Before joining, a signed-in user with the code can read `meta` and their own `players/{uid}` record. They can use the existing atomic seat and player claim without reading other guests' records. The host and current members can read the room's ballot choices, cast votes and shared results.
- **Change join before tightening reads.** Replace the pre-join whole-room reads in `roomSync.joinRoom` first. Check metadata and the caller's own record, then try the four seat claims against the existing occupancy rules. Recheck metadata and own membership after a rejected claim to distinguish an expired room or a duplicate join from a full room. Ship the compatible client under the existing rules first, and verify join and reconnect under the narrower rules in [#101](https://github.com/abdurryy/pushpull/issues/101). Tighten the parent read before storing vote data. A child denial cannot undo a broad parent read. [Firebase rule inheritance](https://firebase.google.com/docs/database/security/core-syntax)

## Private profile and history

Only the account owner can read `users/{uid}` and write `users/{uid}/profile`. The persistence side effect loads the profile on sign-in. If the read confirms there is no record, the model uses defaults from Firebase Auth until the first edit. Edits are merged with the saved profile so different devices can change different fields. On account change, the model clears the old profile, stops saving edits from the old session and ignores its late callbacks. [Profile persistence](../src/persistence/firebaseModel.js) · [Phone profile #30](https://github.com/abdurryy/pushpull/issues/30)

| Path under `users/{uid}` | Fields, defaults and validation | Write owner and lifetime |
| --- | --- | --- |
| `profile` | `displayName` is a trimmed string. The app keeps it to 12 characters (`playerName.js`, #695), and the rules accept 80 for names saved before that. It is initially the Auth name or `Player`. `avatar` is an optional HTTPS image URL up to 512 characters, initially the Auth photo or absent. `leftHanded` and `vibration` are booleans, default `false` and `true`. `snake` is an optional text up to 120 characters, absent until the player has made one: hat, eyes, mouth, skin and extra with commas between, each as `part`, `part.colour` or `part.colour.pattern`, such as `plain`, `normal.ink` or `propeller.red.stripes` ([#679](https://github.com/abdurryy/pushpull/issues/679)). It is copied to `leaderboard/{uid}/snake`, which everyone can read. | The signed-in owner updates their profile through model actions and the persistence reaction in #22. Values survive sign-out and other devices. |
| `matchHistory/{roundId}` | Starts absent. A completed round records `modeId`, `team` (`a` or `b`), `outcome` (`a`, `b` or `tie`), `finishedAt` (Unix ms), and nonnegative integer `teamApples` and `teamCancellations`. Since #680 it also has the player's own `counts`, copied from `roundResults/{roundId}/players/{uid}`, and the UID of their `teammate`. A round without them has no points. Count a cancellation once when the team's two sticks first oppose each other. Derive wins and totals from these records. | The signed-in player's phone creates its own entry from `roundResults` if its UID was in the round. A stable round key makes a repeated delivery a no-op. Entries survive the room. The TV writes the shared result and each phone saves its own private history. |

Example value at `users/player-ada` after a completed round

```json
{
  "profile": {
    "displayName": "Ada",
    "avatar": "https://example.test/ada.png",
    "leftHanded": false,
    "vibration": true,
    "snake": "propeller.red.stripes,normal.ink,tongue.red,spots.red,bowtie.yellow.dots"
  },
  "matchHistory": {
    "-OktB73GeK9TvQYFH2st": {
      "modeId": "double-snake",
      "team": "a",
      "outcome": "a",
      "finishedAt": 1795800075000,
      "teamApples": 3,
      "teamCancellations": 2,
      "teammate": "player-max",
      "counts": { "pulls": 1, "fixes": 4, "scored": 3, "teamScores": 4, "landed": 2, "wasted": 1, "crashes": 0, "lateScores": 1, "turns": 9, "followed": 6 }
    }
  }
}
```

### Leaderboard

Everyone can read `leaderboard/{uid}`, and only the signed-in player can write their own row. It has no private data.

| Field | Meaning and validation |
| --- | --- |
| `displayName`, `snake` | Copied from the profile. |
| `wins` | Whole number from 0, counted from all saved rounds. |
| `score` | The average points of the player's last 50 rounds ([#680](https://github.com/abdurryy/pushpull/issues/680)). Whole number from 0 to 1000. Absent before ten rounds. The app reads the ten highest, so a row without it is left out. |
| `titleNumbers` | The seven numbers behind the titles, from the same rounds: `fixed`, `landed`, `crashes`, `scored`, `followed`, `late` and `teammates`. Numbers from 0. Absent exactly when `score` is. |

The phone works these out from its own saved rounds, so the rules can only check that the numbers are possible.

## Account switch check

Checked on 15 December 2026 for [#100](https://github.com/abdurryy/pushpull/issues/100) with two test accounts, Ada and Bo, in one browser on the local Auth and Realtime Database emulators.

| Case | Result |
| --- | --- |
| Ada signs out and Bo signs in for the first time | Bo gets the default settings and an empty history. Nothing is written to Bo's account until Bo changes something. |
| Ada's first read is delayed and Bo signs in before it answers | Only Bo's data appears. Both accounts keep their saved data. |
| Bo edits and finishes a round without a connection, then Ada signs in | Nothing from Bo reaches Ada's account. Bo's unsent edit and round are lost. |
| Ada signs in again or reloads the page | Ada's name, settings and history come back. |
| Ada changes the name and signs out at once | This failed: the new name was lost, because Firebase refuses the write after sign-out. Sign-out now waits up to 3 seconds for the save. |

Repeat it with `node test/profileSync.emulator.mjs`, and in Chromium with slowed database answers using `node scripts/profilePlaytest.mjs`. [How to start the emulators](../README.md)

## Shared rounds and votes

The TV remains authoritative for the clock's decisions, game ticks, board positions, weather effects and game results. Store only the phase, deadlines, vote and completed summary for the phones. Use Firebase push IDs for globally distinct round IDs. These IDs also key private history, so a retry reuses the same key and a fresh round always has a new one.

| Path under `rooms/{code}` | Fields, defaults and validation | Write owner and lifetime |
| --- | --- | --- |
| `match` | `phase` is `lobby`, `voting`, `resolving`, `modeIntro`, `countdown`, `playing` or `results`. Absent match data means lobby. `activeRoundId` is absent before the first vote and otherwise references an existing round. After interruption, lobby may retain that round ID for the reason. | The host advances phase in a transaction on `match` that checks the prior phase and active ID. #103 owns entry into voting. #122 owns the handoff and later transitions. Retain the current series until rematch or room removal. |
| `match/rounds/{roundId}` | `number` is a positive integer. `choices.first` is required. `choices.second` and `choices.third` are optional and distinct. The choices use implemented, approved mode IDs from #81/#82. `eligible` maps the four seats to `{ uid, team }` from the ready roster. `voteClosesAt` is a future server-relative deadline within room expiry. Three-choice ballots save a shuffled `tieBreakOrder` before voting opens. One- and two-choice ballots keep `tieBreakChoice`. A rematch adds `rematchOf`, the ID of the finished round it follows. | The host creates the round and freezes its ballot configuration when entering voting in #103/#130. Only the host appends the outcome fields below. Old IDs cannot reopen. |
| `ballots/{roundId}/{uid}` | A single field `choice` is `first`, `second` or `third` and the slot must exist. A missing ballot means abstention. For creation the UID must match the authenticated caller, their snapshotted seat and their current seat, and the shared phase and active ID must still be open with server `now < voteClosesAt`. | The voter creates their own entry once in #130. Updates, client deletes during the vote and writes by another UID are denied. Retain accepted ballots through the series for reconciliation and remove them when a new series starts or the room closes. |
| `match/rounds/{roundId}/voteResult` | Optional until resolved. `modeId` is the selected mode ID used by all clients. `votesFirst`, `votesSecond` and, on three-choice ballots, `votesThird` are counts from accepted ballots. The largest count wins. Tied leaders use the saved priority order or the legacy `tieBreakChoice`. A single-slot ballot always resolves to the first choice. Every new result needs four votes, also for a rematch. | The host writes it once in #130, after closing the ballot. #103 and #122 read this same mode ID for the intro and round. |
| `match/rounds/{roundId}/awaitingReady` | On a scored round that leaves the match open, this flag requires all four current seats to acknowledge Ready for the finished round and the current TV connection. There is no Ready deadline. Older saved rounds with `readyClosesAt` follow the same rule and keep the original field. | Only the host sets the flag on entering results. Each phone writes its own Ready. The host can open the next ballot once all four match. The ballot stores `readyAfter` so cancelling it returns to the same Ready check. |
| `match/rounds/{roundId}/countdownEndsAt` and `playEndsAt` | Optional Unix ms deadlines set on phase entry. Use server-relative time, enforce each deadline within room expiry, and enforce countdown completion before play. The mode model supplies the play duration. | The host writes each once. #103 owns the countdown gate and #122 owns the handoff to play, using the clock work in [#93](https://github.com/abdurryy/pushpull/issues/93). |
| `match/rounds/{roundId}/endReason` | The completed result is in `roundResults`, described above. An abandoned round instead stores `endReason` (`host-disconnected`, `mode-unavailable` or `roster-changed`). It contributes no point or history entry. | The host publishes a result once with the `playing → results` transition. #122 owns shared publication and [#120](https://github.com/abdurryy/pushpull/issues/120) counts completed outcomes once per ID. #122 handles unavailable modes and changed rosters, and uses [#92](https://github.com/abdurryy/pushpull/issues/92) for host loss. |
| `inputs/{uid}/roundId` | Proposed addition to the existing input record. Active input writes carry the round ID that was current when the action occurred. The rule checks current membership, host presence, active ID and `playing`. Input is neutral before play and when the record is absent or belongs to another round. Own-record deletion remains available for cleanup. | #122 stamps the existing player-owned input writes and clears held inputs during transitions. The TV applies only input for the active round. Remove the record on leave or disconnect. |

A rematch (#648) is a normal vote with `number` 1 and `rematchOf`. The rules accept `rematchOf` only while that round is on the results screen with `matchComplete`. The link never picks a mode by itself. It is there so a rematch vote that can't finish, for example when a player leaves, moves `match` back to `results` with the finished round active. The cancelled round keeps its ID, so its votes can't be used again, and the next try gets a new ID. An open vote survives a TV reload, also for a rematch.

After a match, each seated phone saves its choice in `rematchChoices/{roundId}/{uid}` as `{ choice }`, with `rematch` or `shuffle` (#640). The rules still accept `leave` from an older phone, but it doesn't count. The 15 second clock lives only on the TV, so a reload starts it again when there are votes. The finished match and its votes survive a TV reload or a short outage, because the TV moves a match with `matchComplete` to its new `hostInputEpoch`. The TV may move `match` from `results` to `lobby` only when the active round has `matchComplete`: when New teams wins, or when the host presses Back to lobby. The active round ID stays the same, and the next vote gets `number` 1. A phone that sees that change while New teams has the most votes moves its player back to picking a side.

Keep the host's `match` write grant separate from the player-owned `ballots` branch. Check prior phase, active ID and immutable field changes on writes. Put create-only and delete restrictions in the write rules because Firebase skips validation on deletions. Whole-room deletion still follows the existing host and expiry policy. [Firebase rule conditions](https://firebase.google.com/docs/database/security/rules-conditions)

The host first commits `voting → resolving` after all eligible ballots arrive or the server deadline passes. That transition closes the ballot to later writes. The host then reads the accepted ballots and commits counts, winner and `modeIntro` together. At that first result write, validate the counts against the four snapshotted voter UIDs and enforce the documented winner. The host rechecks the roster and winning mode before starting the countdown. If either changed, return to lobby with a reason and allocate a fresh vote. [Firebase transactions and atomic updates](https://firebase.google.com/docs/database/web/read-and-write)

Example value at `rooms/K7M4` with the first round completed and a vote open for round two. The sample second mode illustrates the schema after approval and implementation. Empty optional fields are omitted.

```json
{
  "meta": { "hostUid": "tv-host", "expiresAt": 1795886400000 },
  "hostOnline": true,
  "seats": { "s1": "player-ada", "s2": "player-max", "s3": "player-bo", "s4": "player-kim" },
  "players": {
    "player-ada": { "name": "Ada", "side": "a", "seat": "s1" },
    "player-max": { "name": "Max", "side": "a", "seat": "s2" },
    "player-bo": { "name": "Bo", "side": "b", "seat": "s3" },
    "player-kim": { "name": "Kim", "side": "b", "seat": "s4" }
  },
  "match": {
    "phase": "voting",
    "activeRoundId": "-OktC86Hd3KPeRTG8gxy",
    "rounds": {
      "-OktB73GeK9TvQYFH2st": {
        "number": 1,
        "choices": { "first": "double-snake", "second": "wraparound" },
        "eligible": {
          "s1": { "uid": "player-ada", "team": "a" },
          "s2": { "uid": "player-max", "team": "a" },
          "s3": { "uid": "player-bo", "team": "b" },
          "s4": { "uid": "player-kim", "team": "b" }
        },
        "voteClosesAt": 1795800015000,
        "tieBreakChoice": "second",
        "voteResult": { "modeId": "double-snake", "votesFirst": 2, "votesSecond": 1 },
        "countdownEndsAt": 1795800018000,
        "playEndsAt": 1795800078000
      },
      "-OktC86Hd3KPeRTG8gxy": {
        "number": 2,
        "choices": { "first": "wraparound", "second": "double-snake" },
        "eligible": {
          "s1": { "uid": "player-ada", "team": "a" },
          "s2": { "uid": "player-max", "team": "a" },
          "s3": { "uid": "player-bo", "team": "b" },
          "s4": { "uid": "player-kim", "team": "b" }
        },
        "voteClosesAt": 1795800100000,
        "tieBreakChoice": "first"
      }
    }
  },
  "roundResults": {
    "-OktB73GeK9TvQYFH2st": {
      "outcome": "a",
      "finishedAt": 1795800075000,
      "teams": {
        "a": { "apples": 3, "cancellations": 2 },
        "b": { "apples": 1, "cancellations": 0 }
      },
      "players": {
        "player-ada": { "pulls": 1, "fixes": 4, "scored": 3, "teamScores": 4, "landed": 2, "wasted": 1, "crashes": 0, "lateScores": 1, "turns": 9, "followed": 6 }
      }
    }
  },
  "ballots": {
    "-OktB73GeK9TvQYFH2st": {
      "player-ada": { "choice": "first" },
      "player-max": { "choice": "first" },
      "player-bo": { "choice": "second" }
    },
    "-OktC86Hd3KPeRTG8gxy": { "player-ada": { "choice": "first" } }
  }
}
```

## Walkthrough and emulator cases

Sign in as Ada and load her profile. An atomic claim puts her in `s1`, with her room display name copied into the player record. After round one, the eligible phone saves its own completed history row. Round two opens a new ballot for the same seats. After a reconnect, Ada reads the active ID, phase, deadlines and her existing `first` ballot from the room, and restores the current screen from that snapshot. The phone starts with idle input and uses a fresh physical press for the active round. Sign-out ends the profile and room subscriptions. Any unfinished round, inactive ballot and input event is scoped to its original ID.

Use the existing room sync check for the current rules and add these cases through the owning feature and [#101](https://github.com/abdurryy/pushpull/issues/101) as paths land. [Existing emulator check](../test/roomSync.emulator.mjs)

| Case | Allow | Deny or ignore |
| --- | --- | --- |
| Private profile and history | Owner reads and saves an existing profile on a second device, and creates one history entry for a completed round. | Another UID reads or writes the profile or history. A second result delivery overwrites the entry. First-load defaults overwrite saved data. |
| Room discovery and admission | Signed-in user checks metadata, claims a free seat, then reads the room. An existing member reconnects to the same seat. | Unauthenticated discovery, a nonmember reading the room or ballots, a fifth seat claim, or another player's input write. |
| Vote eligibility | Snapshotted seated members cast their own ballot. Their valid ballot remains counted if they leave. | Lobby guests without a team, outsiders, a replacement UID in a snapshotted seat, or anyone writing for another UID. |
| Duplicate, late and stale votes | Reconnect reads the already cast ballot. Freeze succeeds at the deadline or once all snapshotted voters have voted. | Replacing or deleting a live ballot, a vote after freeze or deadline, or writing to the previous round ID. |
| Host phase and result | Host opens a fresh vote, checks its counts and starts countdown once. Tie, empty and one-choice ballots resolve by the stored rule. | Guest phase or result writes, skipping the vote, a wrong tally or winner, a second result, or a second start from a repeated Continue. |
| Input and reconnect | The active seated player can steer with the current round ID after Go. On host loss phones return to idle and read the new phase on reconnect. | Input from an older ID, before Go or while the host is away. An interrupted round adds a point or a private history row. |

For implementation, Abdurrahman owns the voting and round-handoff model changes in #103, #122 and #130. Coordinate join access, user paths and rules with Faraz, the proposed room-sync owner, and use Aryan's mode and result contract from #82 for game summaries. [Team ownership](../README.md#team)
