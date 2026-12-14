# Accessibility audit

We checked build `a541733` on 14 December 2026 using Chromium, a Firebase emulator room with one TV and four phone sessions, and the keyboard demo. We used Tab, Enter, and Space for setup and recovery. We checked phones at 360 × 640 and the landscape controller at 844 × 390. We captured the 1920 × 1080 TV at 480 × 270 for a quarter-size check.

We checked team and outcome text in grayscale with the game muted. We enabled Chromium's reduced-motion preference and inspected the controller press and denial states. For contrast, we compared text and control boundaries against the project design guide and the WCAG guidance on use of colour and control contrast. [Design guide](design.md) · [Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color) · [Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast)

## Route checks

| Route | What we observed | View files |
|---|---|---|
| `/` | Tab reached Keyboard demo and Enter opened it. The device choices and their labels fit at 360 px. | `homeView.jsx`, `homeView.css` |
| `/tv` | We created a room and started a match from the keyboard. In the grayscale TV capture, the room code, both named rosters, and Start match stayed visible. | `lobbyView.jsx`, `lobbyView.css` |
| `/play/login`, `/play/join` | Enter opened sign-in and submitted a typed room code. An unknown code showed an error and a focusable Try again. The same flow let us enter a valid code and continue. | `loginView.jsx`, `joinView.jsx`, `roomCodeInput.jsx` |
| `/play/room-controller` | We selected a team and voted with the keyboard. The full team was disabled and labelled Team full. The saved vote showed a written confirmation and a You avatar. The game action had a visible focus ring, but the denial ring covered part of it. | `controllerView.jsx`, `controllerView.css`, `voteOptions.jsx` |
| `/profile` | Tab reached Display name and both settings. Space changed left-handed layout. The unfocused Display name field surface was only 1.20:1 against the white card, and the field had no border. | `profileView.jsx`, `profileView.css` |
| `/demo` | Enter started the round and focus moved to the board. The keyboard could steer, the winner heading received focus, and Enter started another round. Team B's win and Team A's collision were readable while muted and in grayscale. | `demoView.jsx`, `resultsView.jsx` |
| `/room/game` | The mode, countdown, team names and score stayed visible at quarter size. The result screen focused the Trivia tie-break heading and stated why the round was tied. The two snakes had no matching visible team cue on the board. | `tvGameView.jsx`, `boardPainter.js`, `resultsView.jsx` |

## Reduced motion

The TV countdown number remained visible with reduced motion. The controller displayed Unavailable for a declined action, but the held control still scaled to 92%. The denial selector also retained its animation name at zero duration because it overrode the reduced-motion rule for the animation name.

## Fixes and recheck

- The controller's focus ring is now outside its action feedback ring. We could see both outlines and read Unavailable when a keyboard action was declined.
- The Display name field now has a border. It measures 4.72:1 against the field and 5.67:1 against the card. We checked the unfocused field and both settings at 360 px.
- With reduced motion on, pressing a controller action, a controller setup button or a profile button keeps its size. We held Dash and Save name with the keyboard. Dash kept its pressed colours, and Unavailable stayed visible without an animation. With reduced motion off, Dash still shrank while pressed.
- In the second muted room run, the TV scorecard focused the Team B wins round 1 heading. We read that result and both named scores in the grayscale quarter-size capture.

## Open finding

The snakes use their fill to show which team controls them. The two fills measure 1.66:1 against each other. In the quarter-size night-board capture, we could see both snakes, but the board gave no letter or pattern to match either one to its team after it moved across the board. We filed [#444](https://github.com/abdurryy/pushpull/issues/444) for the shared board.

## Limits

This was a browser audit without participants. We checked the recorded sizes and states, with no screen reader, physical TV or real phone.
