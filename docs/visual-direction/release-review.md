# Release screenshot review

**Status: done (2026-12-18). Every gap is fixed or marked n/a, and every applicable score is 4 or more.** Part of #153 and the polish plan in #118.

Every shipped route, from the homepage to the last replay action, photographed at the five sizes of the ui-design skill and scored with its rubric. Anything under 4 gets a fix and a retest.

## How the pictures were taken

1. `npm run dev`
2. `npm run shots -- / /profile /demo /room /room/login /room/game /room/practice /tv /tv/modes /play/login /play/join /play/controller /play/room-controller /components /test-suite /nope --name=baseline`
3. States behind a click or a model action, with the same script:
   - a running round: `npm run shots -- /demo --click="Start round" --name=demo-playing`
   - the end of a round, which ends in a draw and opens the trivia tie-break. `demoModel` isn't on `window`, so the script imports it first: `npm run shots -- /demo --click="Start round" --js="(async()=>{const {demoModel}=await import('/src/model/DemoModel.js'); demoModel.tick(demoModel.deadline);})()" --name=demo-ended`
   - the lobby's weather search: `--js="myModel.setCityQuery('Springfield'); myModel.findPlaces()"`, with a city that doesn't exist and a 58-letter city name as the other two.

Sizes: small phone 360×640, phone 390×844, phone sideways 844×390, laptop 1280×720 and TV 1920×1080. The script turns on reduced motion, so every picture also checks that nothing is left half-animated. Each sheet below shows the five sizes side by side, in that order.

Signed-in screens (the lobby with a room, the phone join and controller in a room, the TV game and results) need a Google sign-in that the script can't do. Their parts are checked on `/components`, which shows each shared component in every state with sample data and a long name, and on `/demo`, which plays a real round with the keyboard.

## Baseline

| Route | Sheet |
|---|---|
| `/` | ![Home at five sizes](images/release-review/baseline-home.png) |
| `/profile` | ![Profile, signed out](images/release-review/baseline-profile.png) |
| `/demo` | ![Keyboard demo before the round](images/release-review/baseline-demo.png) |
| `/room` | ![Host a room, signed out](images/release-review/baseline-room.png) |
| `/room/login` | ![Sign in to host](images/release-review/baseline-room-login.png) |
| `/room/game` | ![Game without a room](images/release-review/baseline-room-game.png) |
| `/room/practice` | ![Practice without a room](images/release-review/baseline-room-practice.png) |
| `/tv` | ![TV lobby, signed out](images/release-review/baseline-tv.png) |
| `/tv/modes` | ![Mode picker](images/release-review/baseline-tv-modes.png) |
| `/play/login` | ![Sign in to play](images/release-review/baseline-play-login.png) |
| `/play/join` | ![Join a room, signed out](images/release-review/baseline-play-join.png) |
| `/play/controller` | ![Controller preview](images/release-review/baseline-play-controller.png) |
| `/play/room-controller` | ![Controller without a room](images/release-review/baseline-play-room-controller.png) |
| `/components` | ![Gallery, top of the page](images/release-review/baseline-components.png) |
| `/test-suite` | ![Room test suite, signed out](images/release-review/baseline-test-suite.png) |
| `/nope` (any unknown address) | ![Page not found](images/release-review/baseline-nope.png) |

## Baseline scores

The rubric lines from the ui-design skill: **Fo**cus, **Rh**ythm, **Al**ignment, **Co**nsistency, **St**ates, **Fe**edback, **Wo**rds, **Fi**ts the device, **Re**straint and **Ac**cess. Sizes the screen isn't used at are marked n/a and aren't scored: design.md says the TV views need no phone layout and the controller needs no desktop layout.

| Route | Used at | Fo | Rh | Al | Co | St | Fe | Wo | Fi | Re | Ac | Gaps |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` | all five | 5 | 4 | 5 | 5 | 4 | 4 | 5 | 4 | 4 | 5 | |
| `/profile` | phones, laptop | 5 | 4 | 4 | 5 | 4 | 4 | 5 | 4 | 5 | 5 | |
| `/demo` | laptop, TV | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | |
| `/room` | phones, laptop, TV | 4 | 4 | 4 | **3** | **3** | 4 | **3** | 4 | 4 | 4 | G2, G3 |
| `/room/login` | laptop, TV | 5 | 4 | 4 | 5 | 4 | 4 | 5 | 4 | 5 | 5 | |
| `/room/game`, `/room/practice` | laptop, TV | 5 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 5 | 4 | |
| `/tv` | laptop, TV | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | G4 (n/a) |
| `/tv/modes` | laptop, TV; phones open it from a link | 4 | 4 | 4 | 4 | 4 | 4 | **2** | **2** | 4 | 4 | G1 |
| `/play/login` | phones | 5 | 4 | 5 | 5 | 4 | 4 | 5 | 5 | 5 | 5 | |
| `/play/join` | phones | 5 | 4 | 5 | **3** | 4 | 4 | 4 | 5 | 5 | 4 | G2 |
| `/play/controller`, `/play/room-controller` | phone sideways | 5 | 4 | 4 | 4 | 4 | 4 | 5 | 5 | 5 | 4 | |
| `/components` | all five | 4 | 4 | 4 | 4 | 5 | 4 | 4 | 4 | 4 | 4 | |
| `/test-suite` | laptop | 4 | 4 | 4 | **3** | 4 | 4 | 4 | 4 | 4 | 4 | G2 |
| `/nope` | all five | 5 | 4 | 5 | 5 | 4 | 4 | 5 | 4 | 5 | 4 | |

What the eye hits first matched each screen's loudest thing everywhere except on the phone-sized mode picker. There, the broken tile names pull the eye before the picked mode does.

## Gaps

| Gap | Where | What's wrong | Fix |
|---|---|---|---|
| G1 | `/tv/modes`, phone and small phone | Four tiles a row leave each tile about 80 px wide, so names break mid-word ("Dou / ble / Sna / ke", "Closin / g Walls"). Held sideways, the page is locked to the window height and cuts off the picked mode's rule. | Two tiles a row below the phone breakpoint, and let the page scroll on phones, in `modePickerView.css`. |
| G2 | `/room`, `/play/join`, `/test-suite` | The link to the sign-in page says "Sign in with Google" without the sign-in icon. Every other sign-in action (home, profile, the TV lobby and both login pages) shows the icon, so the same action looks different on three screens. | Give the three links the same icon. |
| G3 | `/room`, signed out | A heading and a lone button. Every other signed-out screen says in one sentence why the player has to sign in. | Add the sentence from `/room/login`, "Sign in to create a room for your players.", above the link. |
| G4 | `/tv`, phone sizes | The lobby scrolls sideways on a phone. Not fixed: design.md says the TV views need no phone layout, and nobody runs the lobby on a phone. | None (n/a). |

Long names and error states held up. On `/components`, "Maximiliana Oxenstierna" ends in "…" in the ready row on the TV and gets its own full row on the phone. The weather search shows "No city found" in words for an unknown city, keeps a 58-letter city name inside its field, and offers a list for "Springfield". The demo's tie-break shows "Loading a trivia question…" and, when trivia is busy, a reason, a countdown and "Continue with a draw".

## Release

Retaken after the fixes with the same command (`--name=release`). A pixel comparison against the baseline found changes only on the four routes below. The other routes differed only by font smoothing and, on `/components`, by the sample board's random apples.

| Gap | Fix | Commit | Retest |
|---|---|---|---|
| G1 | Two tiles a row below 37.5rem wide, four across the full width on a short phone held sideways, and the page scrolls on both (`modePickerView.css`). Laptop and TV are unchanged. | "Keep mode names whole on phones and let the picker scroll there" | Every name stays whole on both phones. Held sideways, the picked mode's name and rule are reachable by scrolling. |
| G2 | The sign-in icon on the links on `/room`, `/play/join` and `/test-suite`. | "Explain why /room needs sign-in and give every sign-in link the same icon" | All six sign-in actions show the same icon at all five sizes. |
| G3 | "Sign in to create a room for your players." above the link on `/room`, as a `StatusMessage`, like the sentence on `/test-suite`. | same commit | The sentence sits between the heading and the button at all five sizes. |
| G4 | n/a | | |

| Route | Sheet |
|---|---|
| `/tv/modes` | ![Mode picker after the fix](images/release-review/release-tv-modes.png) |
| `/room` | ![Host a room, signed out, after the fix](images/release-review/release-room.png) |
| `/play/join` | ![Join a room, signed out, after the fix](images/release-review/release-play-join.png) |
| `/test-suite` | ![Room test suite, signed out, after the fix](images/release-review/release-test-suite.png) |

Scores after the fixes. Only the changed lines are shown; every other route keeps its baseline score.

| Route | Fo | Rh | Al | Co | St | Fe | Wo | Fi | Re | Ac |
|---|---|---|---|---|---|---|---|---|---|---|
| `/room` | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| `/tv/modes` | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| `/play/join` | 5 | 4 | 5 | 4 | 4 | 4 | 4 | 5 | 5 | 4 |
| `/test-suite` | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |

## Not checked here

- The signed-in screens on their own routes. A Google sign-in can't be scripted, so their parts were checked on `/components` and `/demo` instead.
- A whole match with sound off on real devices, and a real TV from the sofa. The TV pictures were judged at quarter size on a monitor.
- The lobby on a phone (G4), which design.md leaves out on purpose.

