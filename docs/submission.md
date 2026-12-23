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
- [ ] Play a round on the verified production build with four phones using separate Google accounts. Record the TV and phone browsers, join, steering, weather and match history. Check the browser console for network or CORS errors along this path.
- [ ] Confirm the group names and Canvas IDs with the team. Enter the IDs in Canvas only.
- [ ] Submit the links and feedback write-ups together in Canvas.

For the four-phone check, open [TV lobby](https://pushpull.live/tv) and start a room. Join with the QR code or from [Join a room](https://pushpull.live/play/join). Try opposing directions on one team and finish the round. Open [Profile](https://pushpull.live/profile) on two phones to check that each account shows its own result and preferences. Include the build in the notes. The [release mode matrix](user-testing/mode-matrix.md#hosted-session) records an earlier physical-phone run. Its report did not include a build identifier.

## What graders can try

- Open [Keyboard practice](https://pushpull.live/demo), choose a mode and start a round. Use the on-screen key guide to try both sticks for one snake.
- In **Weather settings**, search for a city and use that forecast in a new round.
- Open [TV lobby](https://pushpull.live/tv) to see the room and QR flow. After a hosted round, open [Profile](https://pushpull.live/profile) for personal history and preferences.

## Per-user persistence

In Firebase, `users/{uid}/profile` contains that player's name and controller preferences. `users/{uid}/matchHistory` contains their recorded rounds. The database rules restrict both to the signed-in owner. See the [data map](firebase-data.md#private-profile-and-history) and the [emulator regression](../test/profileSync.emulator.mjs) for saving, reloading and switching accounts on one device.

On the tested local source revision, 298 unit tests, the production build and the public route checks passed. The Firebase emulator suite also passed the room rules and profile checks, including saved preferences and history after reload, account switches and owner-only access. The emulator results complement the production checks above.
