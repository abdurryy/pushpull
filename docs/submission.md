# Final submission

The group submits one text entry in Canvas by **23 December 2026 at 19:00 Stockholm time**. Use the [assignment instructions](course/deliverables/03-project-submission.md) and [grading criteria](course/project/grading-criteria.md).

## Links for the submission

| Item | Where to find it |
| --- | --- |
| Running app | [pushpull.live](https://pushpull.live) |
| Project repository | [abdurryy/pushpull](https://github.com/abdurryy/pushpull) |
| Setup and team | [README](../README.md#getting-started), [team](../README.md#team) |
| Prototype feedback | [10 December write-up](user-testing/2026-12-10-prototype-evaluation.md) |
| Formative feedback | [21 December write-up](user-testing/2026-12-21-formative-evaluation.md), [22 December write-up](user-testing/2026-12-22-formative-evaluation.md) |
| Playtest follow-up | [#108](https://github.com/abdurryy/pushpull/issues/108) |

## Release verification

We checked the Hosting deployment from [`8739c1a`](https://github.com/abdurryy/pushpull/commit/8739c1a153a20c6f03b9460882cb6c39fdb3e0c2) on 21 December. The [production workflow](https://github.com/abdurryy/pushpull/actions/runs/50909255459/job/157149428900) passed its no-minification check. The site served the same `index-DtkgI0Ky.js` asset listed in the job log. The repository opens while signed out.

- [x] Open the home page and the TV and phone sign-in routes in a clean browser. Open the controller preview, choose Stockholm in the city search and start a keyboard round. No page errors or CORS errors were observed on these routes.
- [x] Verify the production build matches the successful Hosting job and serves non-minified JavaScript.
- [x] Check [README setup](../README.md#getting-started), the [mode guide](round-modes.md) and the [user-visible QR component](../README.md#third-party-components).
- [x] Include both user-test write-ups and links to the follow-up.
- [x] Play on the live site with four phones using separate Google accounts. See [Four phones](#four-phones-23-december).
- [x] Enter the group names and Canvas IDs in Canvas only.
- [x] Submit the links and feedback write-ups together in Canvas. Sent in on 23 December, before the deadline.

### Live site, 23 December

We checked [pushpull.live](https://pushpull.live) again, signed out in Chromium, on [`45afcdf`](https://github.com/abdurryy/pushpull/commit/45afcdf12147b9274721632936574b80fc03acc5). Changes merged after that commit are not part of this check.

- [CI](https://github.com/abdurryy/pushpull/actions/runs/51387740473) and the [Hosting deployment](https://github.com/abdurryy/pushpull/actions/runs/51387740454) passed, including the no-minification check. The site served the `index-Buhoae6c.js` asset from that deployment, and its code is readable.
- Home, the TV lobby, Browse modes, the join screen, the profile and keyboard practice opened.
- The city search found Stockholm, and a keyboard round started with its weather. There were no page errors or CORS errors in that round.
- The repository opens while signed out.

### Four phones, 23 December

The four of us in the project group played on the live site with four real phones, both iPhone and Android. We played before 17:28, on an earlier version than the check above. The exact version, the phone models and the browsers are not recorded.

- Each phone was signed in with its own Google account, and at least one joined with the QR code.
- The host picked a city, and the round used its weather.
- One phone lost its internet for about 10 seconds, got its seat back and could steer again.
- After the match, a rematch opened a new vote at 0-0. At least two players found their own result in their profile.

This test does not cover network or CORS errors in the browser console during the match. The [22 December write-up](user-testing/2026-12-22-formative-evaluation.md#retest-with-four-phones-23-december-2026) has the whole retest.

## What graders can try

- Open [Keyboard practice](https://pushpull.live/demo), choose a mode and start a round. Use the on-screen key guide to try both sticks for one snake.
- In **Weather settings**, search for a city and use that forecast in a new round.
- Open [TV lobby](https://pushpull.live/tv) to see the room and QR flow. After a hosted round, open [Profile](https://pushpull.live/profile) for personal history and preferences.

## Per-user persistence

In Firebase, `users/{uid}/profile` contains that player's name and controller preferences. `users/{uid}/matchHistory` contains their recorded rounds. The database rules restrict both to the signed-in owner. The leaderboard is shared on purpose: everyone can read `leaderboard/{uid}`, but only the owner can write that row. See the [data map](firebase-data.md#private-profile-and-history) and the [emulator regression](../test/profileSync.emulator.mjs) for saving, reloading and switching accounts on one device.

On the source revision we tested on 21 December, 298 unit tests, the production build and the public route checks passed. The Firebase emulator suite also passed the room rules and profile checks, including saved preferences and history after reload, account switches and owner-only access. The emulator results complement the production checks above.
