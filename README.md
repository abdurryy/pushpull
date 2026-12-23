# Push/Pull

A party game for four friends, two teams and one shared screen. Group project for DH2642/ID2216 *Developing Mobile Applications*, KTH HT26.

## Try the deployed app

- [Live app](https://pushpull.live) and [source code on GitHub](https://github.com/abdurryy/pushpull)
- [Keyboard practice](https://pushpull.live/demo) for four players sharing one keyboard. Choose a mode, select **Start round**, and use the key guide to steer.
- [TV lobby](https://pushpull.live/tv) for hosting a room. Sign in with Google and ask players to open [Join a room](https://pushpull.live/play/join) on their phones.
- [Phone controller preview](https://pushpull.live/play/controller) for trying the controls locally. Select **Open the controller** and turn the phone sideways.

### Try live weather without signing in

1. Open the keyboard demo and expand **Weather settings**.
2. Enter **Stockholm** and select **Check weather**. If several cities match, choose by region or country. Wait for the message that the weather is ready.
3. Select **Start round**. The weather summary below the board shows the city and current conditions used for that round.

If the lookup is unavailable, the demo shows a status message and you can still start a round.

## Course submission

See the [submission checklist](docs/submission.md), the [prototype evaluation](docs/user-testing/2026-12-10-prototype-evaluation.md), the [formative evaluation](docs/user-testing/2026-12-21-formative-evaluation.md) and the [second formative evaluation](docs/user-testing/2026-12-22-formative-evaluation.md). The [mode guide](docs/round-modes.md) lists the seven released modes and their controls.

## About

Push/Pull turns a large screen into a game board and phones into controllers. Four players split into two teams. **Both players in a team steer the same snake with their own joystick.** Pushing the same way moves the snake, opposite directions cancel, and an idle stick lets the partner steer.

There are seven game modes. In a room the phones vote on one before each round. In the keyboard demo you pick one yourself.

| Mode | What it's about |
|---|---|
| **Double Snake** | Eat apples to grow and don't hit a snake. The longer snake wins when time runs out |
| **Orchard Sprint** | Be first to five apples. A crash takes you back to zero |
| **Closing Walls** | The board shrinks. Keep your whole snake inside the dashed line |
| **Switcheroo** | Now and then all four directions reverse for one teammate |
| **Checkpoint Chase** | Clear your five checkpoints in order before the other team does |
| **Hot Apple** | Carry the apple to the marked quarter of the board and keep moving inside it. The longest total hold wins |
| **Wraparound** | Leave the board at one edge and come back on the opposite side |

Each team has two abilities in a round: **Dash**, and **Hook** or, in Checkpoint Chase, **Reach**. The [mode guide](docs/round-modes.md) has the full rules.

- **Who it's for:** friends and students who meet at home with one TV or laptop and no spare game controllers. Everyone already has a phone, so a game starts in about a minute.
- **APIs:** [Open-Meteo](https://open-meteo.com/) provides weather for the selected city. The TV lobby can look up the host's approximate city with [GeoJS](https://www.geojs.io/). [Open Trivia DB](https://opentdb.com/) provides the tie-break questions. The weather changes something small in each mode: wind moves the apples in Double Snake and Hot Apple, rain decides where the apples appear in Orchard Sprint, and at night the next checkpoint lights up in Checkpoint Chase. See [weather in each mode](docs/round-modes.md#weather-compatibility).
- **Saved per user:** display name, own snake, steering style, handedness, vibration settings and match history in Firebase after sign-in.
- **Built with:** React + Vite, MobX, Firebase Authentication and Realtime Database.

## Team

| Name | GitHub | Project email | Owns |
|---|---|---|---|
| Abdurrahman Giumale | [@abdurryy](https://github.com/abdurryy) | [abdurrahman@pushpull.live](mailto:abdurrahman@pushpull.live) | **Lead & review** · Set up the project, CI, deployment, design system and agent guides, and built the first sign-in, join, phone controller, room sync and sound. Now reviews pull requests and coordinates the plan. |
| Casper Waller | [@CasperWaller](https://github.com/CasperWaller) | [casper@pushpull.live](mailto:casper@pushpull.live) | **TV, game art & sound** · Home, lobby and QR code, board, scores, mode picker and vote display, countdown, rematch, pause and resume, art, effects, TV audio cues and handoffs, gallery, and user tests.<br>**Mode:** Orchard Sprint |
| Aryan Masiul | [@aryanmasiul007](https://github.com/aryanmasiul007) | [aryan@pushpull.live](mailto:aryan@pushpull.live) | **Game rules & APIs** · Double Snake, shared mode interface, keyboard demo, weather, trivia, best-of match rules, the mode vote and round handoff, playlists, round results, and the regression suite for every mode.<br>**Modes:** Wraparound, Closing Walls, Switcheroo |
| Faraz Ahmad | [@faraz539](https://github.com/faraz539) | [faraz@pushpull.live](mailto:faraz@pushpull.live) | **Profiles, Firebase & phone flow** · Player settings, data design and rules, room and vote sync, input lag and countdown sync, phone ready screens and controller feedback, and the final submission.<br>**Modes:** Checkpoint Chase, Hot Apple |

Screen owners maintain both the Presenter and the View. Aryan coordinates the game model, Faraz the shared app model, the room model and persistence, and Casper the routes and the room Presenter. Abdurrahman reviews changes across all of them. See [the contribution guide](CONTRIBUTING.md#who-owns-what).

## Getting started

Needs Node.js 22.12 or newer (Vite 8 requires it).

For the issue, branch and pull request workflow, see [CONTRIBUTING.md](CONTRIBUTING.md).

Copy `.env.example` to `.env.local` and fill in the Firebase web config (Firebase console > Project settings > Your apps, or ask the team). `.env.local` is git-ignored; never commit the real values.

Without Firebase config, the home screen and the TV weather search still work and sign-in shows a setup message. Rooms also need `VITE_FIREBASE_DATABASE_URL`. Sign in from the home page and choose your name to see your account at `/profile`. The first time you make your own snake.

```sh
npm ci
npm run dev      # http://localhost:8080
npm run build    # production build in dist/ (not minified, a course rule)
```

Open http://localhost:8080 and pick **Host on TV**, or go straight to http://localhost:8080/tv. Sign in on that screen with **Continue with Google**, press **Create room**, and join on phones with the room code or QR code. The lobby shows the live weather near you as soon as it opens (from Open-Meteo, with the city found by GeoJS). To use another city, select the weather button, type the city and press **Check weather**.

Tip: in the browser console, `myModel` shows the current application state.

Building a screen? Open http://localhost:8080/components first: it shows every shared component (status lines, team chips and seats, room code boxes, score bar, countdown and the game board with its effects) in every state.

### Room playtest

Open [the TV lobby](https://pushpull.live/tv), sign in with Google and create a room. Join on four phones with separate Google accounts, using the QR code or the room code. Put two players on each team. Select **Start match** on the TV and have everyone vote for a mode. Hold opposite directions on one team to stop its snake. When the round ends, choose your name on the home page to check your history.

For a local run, start the Firebase Auth and Realtime Database emulators with `npx firebase-tools emulators:start --project demo-pushpull --only auth,database`. Set `VITE_USE_FIREBASE_EMULATORS=true` in your shell before starting Vite. Open the app in separate browser profiles or contexts and use the emulator's mock Google accounts. The emulator flag applies only to the dev server and uses the local demo project.

With the emulators running, use `node test/profileSync.emulator.mjs` to check profile persistence, account switches and owner-only access. Run `node scripts/profilePlaytest.mjs` after installing Playwright's Chromium to check profile editing, recovery and both controller routes in separate browser sessions. The browser check prints the path to its phone screenshots. The live app needs the matching Realtime Database rules published to Firebase.

When a phone drops offline, its last direction becomes idle once Firebase detects the disconnect. A player can leave the room to free their seat. To end the session, choose **Close room** in the host lobby and confirm. Phones return to room-code entry or show a **Join another room** link from the controller.

If the TV loses its connection during a round, phones clear their controls and show a recovery message. When that TV reconnects, it returns to the lobby with the score from completed rounds. Players can also go back to room setup and leave if the TV stays offline.

The [production workflow](.github/workflows/firebase-hosting.yml) publishes the Realtime Database rules before the Hosting build. Use the [deployment runbook](docs/deployment-recovery.md) to identify the release being served.

A deploy reaches everyone on their next page load. The `headers` in `firebase.json` set this: the page and the manifest are `no-cache`, so the browser asks for them every time and Hosting sends them, about 400 bytes compressed for the page. The files in `/assets/` are cached for a year instead, because Vite puts the content's hash in their names, and they answer `304 Not Modified` when a browser checks. Without these headers, Hosting's default of one hour meant a fix could take an hour to reach a phone or a teammate who had opened the site already.

### Tests and other commands

| Command | What it does |
|---|---|
| `npm test` | Runs all unit tests with Node alone. For one file, use `node --test test/doubleSnakeRules.test.mjs` |
| `npm run test:routes` | Opens the public pages in a browser and plays a keyboard round |
| `npm run test:room` | Plays a room round with one TV and four phones in a browser. Needs the emulators. Add `-- --list-modes` to see the modes or `-- --mode all` to play them all |
| `npm run test:room:rules` | Checks who can read and write room data. Needs the database emulator |
| `npm run serve` | Serves the production build from `dist/` on your computer |
| `npm run art` | Draws the still picture of each mode |
| `npm run gifs` | Records the gameplay clip of each mode. Needs `npm run dev` running |
| `npm run perf` | Measures how smoothly the board draws |

The browser commands need Chromium, installed once with `npx playwright install chromium`. [CONTRIBUTING.md](CONTRIBUTING.md#one-time-setup-for-the-agent-check-scripts) has the full instructions and the commands for screenshots and sound files.

## Project structure

```
├── index.html                    # page shell: loads the fonts and icons, mounts src/index.jsx
├── vite.config.js                # build config: port 8080, minify off (course rule)
├── package.json                  # dependencies and npm scripts
├── package-lock.json             # exact installed versions, so everyone gets the same packages
├── .env.example                  # names of the Firebase config values (real ones go in .env.local)
├── firebase.json                 # Firebase Hosting: serves dist/, sends every path to index.html, sets cache headers
├── database.rules.json           # Realtime Database rules: who can read and write each profile and room path
├── public/
│   ├── manifest.webmanifest      # app name, colours and icons for adding Push/Pull to a home screen
│   ├── modes/                    # a still picture (.svg) and a gameplay clip (.gif) for each mode
│   └── pushpull-favicon.svg, pushpull-icon-180/192/512.png  # browser tab and home screen icons
├── src/
│   ├── index.jsx                 # bootstrapping: makes the model reactive (MobX), mounts the root
│   ├── reactRoot.jsx             # navigation: maps each route (/, /tv) to its presenter
│   ├── model/
│   │   ├── PushPullModel.js      # application state and one action per user action
│   │   ├── notificationTimer.js  # hides the notification pill after three seconds
│   │   ├── resolvePromise.js     # keeps a promise's data/error in the model (lab pattern)
│   │   ├── RoomModel.js          # the active room: create, join, teams, Start round, synced through persistence
│   │   ├── ControllerModel.js    # phone input feedback, forwarded to the room when there is one
│   │   ├── DemoModel.js          # a round in any mode: board, timer and score, for the keyboard demo and room games
│   │   ├── PracticeModel.js      # the host's short steering lessons with the live phone sticks
│   │   ├── TestSuiteModel.js     # reserves a room test run and follows its progress
│   │   ├── playerName.js         # shortens a name so it fits on every screen
│   │   ├── snakeParts.js         # the parts a player's snake is made of, and the short text it is saved as
│   │   ├── doubleSnakeRules.js   # Double Snake rules: each tick returns a new board from both teams' inputs
│   │   ├── <mode>Rules.js          # the same for checkpointChase, closingWalls, hotApple, orchardSprint, switcheroo and wraparound
│   │   ├── teamAbilities.js      # Dash, Hook and Reach: when each goes through and why it missed
│   │   ├── hotAppleTargets.js    # game rules: picks where a Hot Apple has to be carried
│   │   ├── boardGrid.js          # board size, directions and the two mirrored starting snakes
│   │   ├── safeSpawn.js, wallRespawn.js  # game rules: put a crashed snake back on a free part of the board
│   │   ├── crashEvents.js, scoreEvents.js, teamworkEvents.js  # events the board draws and the TV plays: crashes, scoring and teamwork
│   │   ├── actionEvents.js       # sample ability events for the component preview
│   │   ├── missedAction.js       # describes an ability that missed, for the board and the phone
│   │   ├── roundActions.js       # validates team requests and tracks charges and cooldowns
│   │   ├── teammateStats.js      # counts what each player does in a round: pulls, fixes, scores and more
│   │   ├── playerScore.js        # points for a round and the average that is your score
│   │   ├── playerTitles.js       # who in the top three gets which title
│   │   ├── roundModes.js         # lists every mode and gives them all the same interface
│   │   ├── luckyBoxRules.js      # game rules: places Lucky Boxes and applies their outcomes
│   │   ├── demoWeather.js        # game rules: filters round weather and drifts apples
│   │   ├── modeWeatherCues.js    # weather highlights on the board that don't change the rules
│   │   ├── ballot.js, roomVoting.js  # the phones' vote: picks the choices, counts votes and starts the round
│   │   ├── playlist.js           # makes a repeatable order of modes for a match
│   │   ├── matchRules.js, roundResults.js  # best-of matches: round wins and what each team did in a round
│   │   ├── triviaTieBreak.js     # tie-break rules: teammates hold the same answer to submit it
│   │   ├── matchHistory.js       # turns finished rounds into the player's own match history
│   │   └── roomTestScenario.js   # data for the room test: four seats, their inputs and the expected board
│   ├── api/
│   │   ├── weatherSource.js      # Open-Meteo: find a city, get its wind, rain and day/night
│   │   ├── locationSource.js     # GeoJS: the host's approximate city from the IP address
│   │   └── triviaSource.js       # Open Trivia DB: tie-break questions
│   ├── presenters/               # one per screen: model ↔ view, one model method per event
│   │   ├── homePresenter.jsx     # start screen
│   │   ├── loginPresenter.jsx    # phone login; only talks to the auth service
│   │   ├── profilePresenter.jsx  # account profile, through the shared login presenter
│   │   ├── snakeMakerPresenter.jsx  # making or changing your own snake
│   │   ├── lobbyPresenter.jsx    # TV lobby: room, teams, weather, match settings and Start match
│   │   ├── modePickerPresenter.jsx  # TV: browse the modes and pick one to see how it works
│   │   ├── roomPresenter.jsx     # the room's game board on the TV, or a recovery screen while the room reopens
│   │   ├── joinPresenter.jsx     # phone join: room code
│   │   ├── controllerPresenter.jsx  # phone controller: team choice, votes, steering and abilities, as a preview or in a room
│   │   ├── demoPresenter.jsx     # the game board for the keyboard demo and room rounds, in any mode
│   │   ├── resultsPresenter.jsx  # results after a round or match, and the trivia tie-break
│   │   ├── practicePresenter.jsx # steering practice board and lesson on the TV
│   │   ├── testSuitePresenter.jsx  # /test-suite: start and follow a four-player room test
│   │   ├── notificationPresenter.jsx  # the notification pill on top of every screen except a round
│   │   ├── scoreProps.js         # what the profile and the phone after a round pass on about the score
│   │   └── galleryPresenter.jsx  # dev page with every shared component
│   ├── views/                    # UI only: render props, fire onXxx events, all JSX and CSS
│   │   ├── homeView.jsx/.css     # start screen: pick this device's role and look through the modes
│   │   ├── homeScenes.js, homeBoard.js, homeModeArt.jsx  # the moving snakes, mode previews and mode pictures on the start screen
│   │   ├── loginView.jsx/.css    # sign-in screen for joining a room and the profile: ready, signing in and error
│   │   ├── signInBoard.jsx       # the two snakes circling the sign-in screen's board
│   │   ├── profileView.jsx/.css  # profile: the leaderboard snake, your place, games, controller settings, sign out
│   │   ├── snakeLeaderboard.jsx/.css  # the ten best players as one long snake
│   │   ├── snakeMakerView.jsx/.css  # make your own snake: name, parts, colours and patterns
│   │   ├── welcomeBackView.jsx/.css  # asks a returning player to make a snake
│   │   ├── snakePortrait.jsx/.css  # draws a player's snake from its parts
│   │   ├── snakeArt.jsx          # the drawn hats, eyes, mouths, skins and extras
│   │   ├── boardBackdrop.css     # the board's grid and dots behind the profile and the snake maker
│   │   ├── faceButton.jsx/.css   # a player's face and name as the way into the profile
│   │   ├── rankCopy.js           # words about the player's place on the leaderboard
│   │   ├── pointsCopy.js, titleCopy.js  # words about points, and the seven titles
│   │   ├── pointsList.jsx, points.css   # the four parts of the points as bars, and as a small chart
│   │   ├── roundPoints.jsx       # modal: the points for a round and why
│   │   ├── roundPointsCard.jsx   # the points on the phone right after a round
│   │   ├── scoreHelp.jsx         # modal: how the score and the titles work
│   │   ├── scoreDialog.jsx       # the modal that both use
│   │   ├── lobbyView.jsx/.css    # TV lobby: the QR code and room code with a snake for each team
│   │   ├── lobbySetup.jsx/.css   # TV lobby: the steps for signing in and creating a room
│   │   ├── joinQrCode.jsx        # the QR code that opens the join page on a phone
│   │   ├── lobbyWeather.jsx/.css # TV lobby: the weather button and its city search
│   │   ├── weatherPlaceResults.jsx/.css  # cities that match a search, to pick the right one
│   │   ├── teamSnake.jsx/.css    # one team drawn as a snake, with a half for each player
│   │   ├── removePlayerButton.jsx/.css  # host-only × that removes a player, with a confirmation dialog
│   │   ├── matchSettingsView.jsx/.css  # TV lobby: Best of 1, 3, 5 or 7 and the wins it takes
│   │   ├── roomView.jsx/.css     # TV: shown when a room's board is still opening or unavailable
│   │   ├── joinView.jsx/.css     # phone: room code entry
│   │   ├── controllerView.jsx/.css  # phone: picks which controller screen to show, and handles touches and keys
│   │   ├── controllerChoice.jsx/.css  # phone: a screen with a few large cards to choose from
│   │   ├── controllerSeatSnake.jsx/.css  # phone: a team's two seats drawn as a snake
│   │   ├── controllerMessage.jsx/.css  # phone: a screen to read, with one icon, a heading and a short text
│   │   ├── controllerHead.jsx/.css  # phone: the snake's head with the stick or the direction buttons in it
│   │   ├── controllerActions.jsx/.css  # phone: the action cards and the countdown beside the head
│   │   ├── modePickerView.jsx/.css  # TV: every mode in a list, with the picked one explained
│   │   ├── modeAbilityPlaylist.jsx/.css  # the clips of a mode and its two abilities, on Browse modes and the start screen
│   │   ├── tvBallotView.jsx/.css # TV: the mode vote, then the winning mode and the time to the start
│   │   ├── tvVoteView.jsx/.css   # TV: the open vote with a preview and the voters for each mode
│   │   ├── voteProgressRing.jsx  # the progress ring for the vote and the countdown
│   │   ├── modeIntro.jsx/.css    # TV: the mode's goal, rule and abilities before a round
│   │   ├── modeTransition.jsx/.css  # TV: shows the next mode when the mode changes
│   │   ├── modePreviewBoard.jsx  # plays a short scene of a mode on the game board
│   │   ├── modeCopy.js, modeArt.js  # each mode's name, picture and gameplay clip
│   │   ├── demoView.jsx/.css     # keyboard board (/demo): the board in the chosen mode, keyboard controls and round results
│   │   ├── tvGameView.jsx/.css   # room board on the TV: the fullscreen board with the floating scoreboard, event pill and controls
│   │   ├── resultsView.jsx       # picks the result screen: trivia, keyboard round, between rounds or match end
│   │   ├── betweenRoundsView.jsx/.css  # TV: who won the round, the race to the trophy and who is ready
│   │   ├── seriesRace.jsx/.css   # the match drawn as a snake race, one step closer to the trophy per win
│   │   ├── matchSummaryView.jsx/.css  # the end of a match: the score and what to play next
│   │   ├── roundWinnerView.jsx/.css  # keyboard play: who won the round and why, with a countdown to the next
│   │   ├── winnerLanes.jsx       # both snakes side by side on the winner screen
│   │   ├── winnerCopy.js         # words and numbers for the winner screen
│   │   ├── triviaView.jsx/.css   # TV trivia tie-break: the question, each team's status and four answer lanes
│   │   ├── triviaLane.jsx/.css   # one trivia answer with each player's snake half and the apples left
│   │   ├── roundCopy.js          # shared words about a running round (outcome, board label, weather, walls)
│   │   ├── practiceView.jsx/.css # practice board, current steering lesson and next step
│   │   ├── testSuiteView.jsx/.css  # room test: code entry, run controls and results
│   │   ├── notFoundView.jsx/.css # unknown address, with a way back home
│   │   ├── galleryView.jsx/.css  # /components: every shared component in every state
│   │   ├── gallerySnakes.jsx, galleryPoints.jsx  # /components: every snake part, and sample points
│   │   ├── galleryController.jsx  # /components: the phone controller's head, cards, message and vote
│   │   ├── galleryCrashSamples.jsx, galleryScoreSamples.jsx  # /components: small boards for each kind of crash and scoring effect
│   │   ├── accountSignIn.jsx     # shared Google sign-in button and its feedback
│   │   ├── accountAvatar.jsx     # a player's snake face (or initials), for the votes and the lobby
│   │   ├── closeRoomButton.jsx/.css  # host-only Close room with a confirmation dialog
│   │   ├── recoveryMessage.jsx/.css  # explains a recovery state and its next action
│   │   ├── luckyBoxNotice.jsx/.css   # shows a Lucky Box pickup and its outcome
│   │   ├── pushMark.jsx/.css     # Push/Pull brand mark and round-start animation
│   │   ├── imageSkeleton.jsx/.css  # keeps space for an image while it loads, with a fallback
│   │   ├── boardPainter.js       # draws the board on a canvas, one frame at a time (used by gameBoard)
│   │   ├── boxResults.js         # draws what came out of a crate, who it touched and what changed
│   │   ├── scoringEffects.js     # draws the coin, the burning ring and the count to five when a team scores
│   │   ├── boardShapes.js        # small shapes and curves shared by the three files above
│   │   ├── pickupArt.js          # drawn shapes for pickups and results, shared by the canvas, notices, menus and stills
│   │   ├── steeringMarks.js, playerInitials.js  # each player's initials and steering arrow beside the snake
│   │   ├── statusMessage.jsx/.css  # live status text with an optional retry
│   │   ├── notificationView.jsx/.css  # pill that confirms a one-off action, such as a saved profile
│   │   ├── slowSaveStatus.jsx    # says "Saving…" when a profile save takes long
│   │   ├── teamChip.jsx/.css     # a team's colour with its name, so colour is never the only cue
│   │   ├── teamRoster.jsx/.css   # one team's seats, with player names or "Open seat"
│   │   ├── roomCode.jsx/.css     # shows a room code as four boxes
│   │   ├── roomCodeInput.jsx/.css  # four boxes for typing or pasting a room code
│   │   ├── scoreBar.jsx/.css     # score bar on /demo: scores pop on change, the timer warns at 10 seconds
│   │   ├── scoreCell.jsx/.css    # one team's score, shared by the score displays
│   │   ├── tvScoreboard.jsx/.css # the room game's floating scoreboard: abilities, scores, round and timer
│   │   ├── eventPill.jsx/.css    # the newest round event as one short sentence on the TV
│   │   ├── roundEventCopy.js     # the event pill's icons and sentences
│   │   ├── overlayPlace.js       # moves a floating TV control away from snakes and pickups
│   │   ├── countdown.jsx/.css    # shared countdown for the TV board and phone controller
│   │   ├── countdownRing.jsx/.css  # seconds left inside a ring that empties
│   │   ├── gameBoard.jsx/.css    # the game board on a canvas, snakes glide between ticks
│   │   ├── soundToggle.jsx/.css  # TV sound on/off button with an icon and a label
│   │   ├── soundCues.jsx         # plays each new game event's sound once, renders nothing
│   │   └── musicTrack.jsx        # plays a music track while on screen, renders nothing
│   ├── styles/
│   │   ├── tokens.css            # design tokens (colours, fonts, sizes) used by every View
│   │   ├── buttons.css           # shared button and link styles
│   │   └── startup.css           # shows the brand while the app starts
│   ├── sound/                    # synthesized sound, played by Views (docs/design.md, Sound)
│   │   ├── soundPlayer.js        # plays effects and music on the TV and respects the sound setting
│   │   ├── instruments.js        # the instruments every sound is built from (Web Audio API)
│   │   ├── effects.js            # one sound effect per game event
│   │   ├── actionEffects.js      # one TV cue per ability
│   │   ├── luckyBoxEffects.js    # sounds for the Lucky Box outcomes
│   │   └── music.js              # music for the lobby, round, trivia and results
│   ├── auth/authService.js       # Google sign-in and sign-out requests
│   └── persistence/
│       ├── firebaseAuth.js       # onAuthStateChanged -> model.setUser
│       ├── firebaseConfig.js     # starts Firebase with the config from .env.local
│       ├── firebaseModel.js      # loads and saves each account's private profile and match history
│       └── roomSync.js           # reads and writes live room data
├── test/                         # npm test runs the .test.mjs files, the .emulator.mjs files need the Firebase emulator
│   ├── <mode>Rules.test.mjs     # every mode's rules on fixed boards
│   ├── teamAbilities, abilityModes, checkpointAbilities, doubleSnakeActions.test.mjs  # Dash, Hook and Reach in the modes
│   ├── hotAppleTargets.test.mjs  # where a Hot Apple has to be carried
│   ├── roundActions.test.mjs    # charges, cooldowns and teammates confirming an ability together
│   ├── actionEvents, crashEvents, scoreEvents, teamworkEvents.test.mjs  # the events the board draws and the TV plays
│   ├── safeSpawn, wallRespawn.test.mjs  # a crashed snake comes back on a free part of the board
│   ├── luckyBox.test.mjs         # Lucky Box rolls on normal and wet ticks
│   ├── ballot, roomVoting, playlist, modeCatalogue.test.mjs  # mode choices, votes and the list of modes
│   ├── matchRules, roundResults, profileStats.test.mjs  # match wins, round results and the profile's history
│   ├── triviaSource, triviaTieBreak.test.mjs  # trivia questions and the tie-break
│   ├── localWeather, modeWeatherCues.test.mjs  # finding the host's weather and showing it on the board
│   ├── demoModel.test.mjs        # an interrupted room round keeps its score
│   ├── controllerModel.test.mjs  # direction buttons and the stick give the same input
│   ├── roomModel.test.mjs        # lobby teams and Start round rules, with a fake room service
│   ├── snakeParts, snakeProfile.test.mjs  # a player's snake as saved text, and the snake maker
│   ├── teammateStats, playerScore, playerTitles, ownRank, pointsCopy.test.mjs  # what each player did, the points, titles and places
│   ├── profileName.test.mjs      # shortening a profile name keeps whole characters
│   ├── notification.test.mjs     # one notification at a time, for three seconds
│   ├── roundCopy, winnerCopy, tvOverlay, steeringMarks, homeScenes.test.mjs  # words and positions the Views use
│   ├── fixtures/roundMode.js     # a tiny mode used by the tests
│   ├── profileSync.emulator.mjs  # profile saving, account switches and access rules on the emulators
│   ├── roomSync.emulator.mjs     # room reads and writes on the database emulator
│   └── roomTestSuite.emulator.mjs  # test-run permissions and cleanup on the database emulator
├── scripts/
│   ├── publicRouteCheck.mjs      # browser check: follows the homepage links and starts a demo round
│   ├── roomPlaytest.mjs          # browser check: a TV and four phones play a room round
│   ├── modeScenarios/            # the steps roomPlaytest.mjs plays in each mode
│   ├── roomInputTrace.mjs        # times a phone press until the TV draws it
│   ├── profilePlaytest.mjs       # browser check: profile saving, account switches and both controllers
│   ├── drawModeArt.mjs           # draws the still picture of each mode
│   ├── captureModeGifs.mjs, modeClips.mjs  # record each mode's gameplay clip from scripted moves
│   └── measureBoardFrames.mjs    # measures how smoothly the board draws
├── docs/
│   ├── INDEX.md          # map of all docs, start here
│   ├── design.md         # design system: look, components, controller rules
│   ├── proposal.md       # idea brainstorm + our project proposal
│   ├── submission.md     # checklist and links for the final submission
│   ├── round-modes.md    # rules and controls of each mode
│   ├── firebase-data.md  # where each profile and room field lives in Firebase, and who writes it
│   ├── deployment-recovery.md  # what to do when a preview or the live site breaks
│   ├── accessibility-audit.md, input-lag.md  # our accessibility checks and the measured phone-to-TV delay
│   ├── visual-direction/ # reference screens and images for the full-screen revamp
│   ├── user-testing/     # one file per user test (required for submission)
│   └── course/           # course material from Canvas (reference, read-only)
├── .github/
│   ├── workflows/        # CI on pull requests, Firebase Hosting deploys and previews, project board fields
│   ├── scripts/fillProjectFields.mjs  # copies an issue's planning fields to the project board
│   ├── ISSUE_TEMPLATE/task.md, pull_request_template.md  # templates for issues and PRs
│   └── rulesets/         # branch protection for main (imported in repo settings)
├── cubic.yaml           # automated code review rules
├── .editorconfig, .gitattributes  # 2-space indent and LF line endings
├── .gitignore            # keeps node_modules, dist and .env files out of git
├── .mailmap              # joins each person's git names, so commit counts are right
├── AGENTS.md             # instructions for AI coding agents
├── .agents/skills/       # agent skills (ui-design, game-feel, game-audio, mvp-feature, user-testing), see AGENTS.md
├── .claude/, .codex/     # coding agent settings; .claude/skills points to .agents/skills
├── README.md             # this file
└── CONTRIBUTING.md       # how we work: git, PRs, reviews, code rules
```

## Status

_What works in the released app._

- Team room testing at `/test-suite`: authorized hosts can use a room code to run four scripted Double Snake players and verify the TV result and score.

**Done**
- Documented the design system and shared CSS tokens, including reduced motion
- Picked the idea and wrote the project proposal
- Set up the repo: automated code reviews, a protected `main` branch and CI that builds every pull request
- Design system: [docs/design.md](docs/design.md) and the CSS tokens
- React and Vite frontend with MobX state, browser routes and a working Open-Meteo integration
- First API data on screen: the TV shows the live weather for a city, with loading, empty and error states
- Homepage: choose **Host on TV** or **Join on phone**, sign in, or open **How to play**. **Explore 7 game modes** plays each mode and its two abilities on the game board, as short clips or as stills when reduced motion is on.
- Own snake: every player picks a hat, eyes, a mouth, a skin and an extra, with colours and patterns, the first time they open the profile or join a room. **Change your snake** on the profile changes it and the display name later.
- Account profile (`/profile`): choose drag or four direction buttons, set handedness and vibration, and sign out. Preferences apply in the preview and in rooms.
- Local Double Snake demo: shared keyboard, two teams, apples, eight Lucky Box outcomes, crashes, timer and replay. Open it directly at `/demo`.
- Two team abilities in every mode, in the keyboard demo and hosted game: Dash, plus Hook (apple modes) or Reach (Checkpoint Chase), each with its own hit, miss and cooldown picture on the TV
- Wraparound on the keyboard and hosted boards: cross all four edges, with Dash and Hook. [Mode guide](docs/round-modes.md#wraparound)
- Firebase project and Google sign-in: one screen with one button for signed-out players, on `/play/join` and `/profile`. Signing in opens the join form (with the scanned room code filled in) or the profile on the same address, and signed-in players skip the screen.
- Global leaderboard on the profile: the ten highest scores as one long snake with everyone's own face, titles for the top three, and your place with the distance to the next player. The score is the average points per round over the last 50 rounds, from 10 rounds on, so playing more doesn't raise it. The join screen shows your place too, or how many points you are from the top ten.
- Points for every round: 0 to 1000 for reading your teammate, winning, scoring and abilities. The phone shows them right after the round, the profile keeps them, and both open a modal with the reasons. **How the score works** has your own average for each part.
- Per-account profile persistence for display name, own snake, steering style, handedness and vibration in Firebase
- Match history on the profile: every finished room round is saved to each player's account, with wins, apples and cancels counted from it, the latest result first on the page and the four games before it listed
- Phone room join by typing or pasting a code or opening an invite link, with live team selection and open seats. The room uses the profile display name saved when the player joins.
- Every screen flows into the next one, on the TV and the phones: what you just looked at grows, shrinks or slides into its place, and the rest fades. Nothing waits for it, and with reduced motion the new screen is there at once. [Between screens](docs/design.md#between-screens)
- Room-code playtest with four signed-in phone controllers and the shared Double Snake board
- **Browse modes** on the TV (`/tv/modes`): every mode in a list with its picture, and the picked mode's name and rule next to a short scene on the live game board, or a still board with reduced motion. Previous, Next and the left and right arrow keys step through the modes. For each playable mode, a playlist beside the board plays the usual scene and then a short example of each of its two abilities (Dash, then Hook or Reach), with replay, pause and one still picture per example under reduced motion. The **Game modes** dialog on the home page plays the same examples.
- The TV mode vote previews all three choices on the live game board, or as still boards with reduced motion. The TV and phones show each mode's short rule.
- Host room-closure confirmation with a clear rejoin path for connected players
- Host disconnect recovery that clears steering and keeps the score from completed rounds
- Game feel and sound designed in design.md: the picture, sound and phone buzz for every game event
- TV game screen for sofa distance: during a round a 16 × 9 board fills the whole screen, with a floating scoreboard (scores, abilities, round and timer), one event message at a time and Pause. They move aside when a snake or pickup needs their place
- The TV host can pause and resume the same round. The clock stops and phones return to neutral steering.
- Shared View components for the next screens (status lines, team seats, room code boxes, score bar, countdown, game board), shown in every state on `/components`
- Sound effects for every game event and music for the lobby, round, trivia and results, made in code with the Web Audio API
- A TV sound cue for each ability, pitched by team. It plays when the ability happens in a round, and `/components` has a preview of each one
- Agent skills in `.agents/skills/` so everyone's coding agent follows design.md, the MVP rules and the user-testing rules
- A living game board drawn on a canvas: snakes glide and look where their team steers, both teammates' directions show at the head, rain, wind and night are visible, and the keyboard demo has effects, sound and music
- Visual direction for the full-screen revamp: four annotated reference screens (TV lobby, mode intro, scoreboard, phone join) in [docs/visual-direction](docs/visual-direction/README.md)
- Mode art: an original still board picture for each of the seven modes, drawn in the token colours by `npm run art` and shown on `/components` ([mode-kit.md](docs/visual-direction/mode-kit.md))
- TV lobby (`/tv`), rebuilt around the QR code: a setup card walks the host through signing in and creating a room, then a join card shows the rounded QR code and the room code. Each team is a snake that fills in live, head then tail, with a round × to remove a player. The weather button opens a city search, and Start match stays disabled (and says why) until each team has two players. Nothing scrolls at 1920 × 1080, 1536 × 864, 1366 × 635 or 1280 × 720.
- Match settings in the TV lobby: the host chooses Best of 1, 3, 5 or 7, and the phones vote on each mode. Joined phones show the chosen length on the waiting screen (such as "Best of 5 · First to 3") and during the vote. The length stays locked until a team wins.
- Closing Walls rules and direct keyboard/room boards: a shrinking safe area, a warning timer, Dash and Hook. [Mode guide](docs/round-modes.md#closing-walls)
- The TV lobby can use weather near the host. A manual search in the lobby's weather panel or the keyboard demo lets players choose between cities with the same name by region or country.
- Player initials show whose stick is aiming where on the TV board
- What comes out of a Lucky Box or an action crate shows on the board: the crate opens, a badge with the result pops up and a small number shows the change at the snake it happened to. Pickups, the Hot Apple flame and the checkpoint coins share one set of drawings with the menus, previews and stills
- In keyboard play, a screen after each round shows who won and why with both snakes side by side, and a ring counts down to the next round, which starts by itself. A level round goes to an Open Trivia DB tie-break played with both teammates' sticks
- The trivia tie-break shows the four answers as lanes. Each player is half of their team's snake in the lane they hold, so everyone sees who votes for what. The snake joins when both teammates hold the same answer and eats three apples before the answer goes through. A wrong answer stays crossed out until that team picks another answer, which it can do once both teammates have let go. It works in a room and in the keyboard demo, and the lanes stay in place while a question loads or fails
- Phones open the live controller as soon as the room confirms the join. Players choose their team there and advance from the vote to play on the same screen. Reloading that tab returns a signed-in player to their existing seat.
- The phone during a round is your own snake's head: the stick or the direction buttons sit in it and its eyes look where you steer. Each action is one large card that says if the press counted. Every other phone screen is either a few large cards to choose from or one short message, upright and sideways ([pictures](docs/visual-direction/README.md#6-phone-controller)).
- A mode vote stays open until all four seated players have chosen. The TV and phones show who voted for each mode and who is still voting. A tie uses the random choice drawn when voting opens.
- After the vote the TV shows only the chosen mode: the vote count or "Tie vote", how to play, a live preview, the mode's abilities and a circular countdown. Play starts 15 seconds after the vote is decided
- The TV and phones show the same countdown. After the vote, the TV previews the round and shows Dash followed by Hook or Reach while the matching card lights up. With reduced motion, it shows the same sequence as three still pictures. Before each round, phones show the next mode, its rule and the seconds to the start. Steering starts at Go and requires a fresh press. The TV first shows who won the round and why for five seconds, then the match as a snake race to the trophy. The race counts who is ready and names who still needs to press Ready. The next vote opens once all four have pressed Ready.
- A rematch keeps the room, teams and match length, starts at 0–0 and opens a new vote between three modes, without the one just played. The TV and phones show which team is short a player if a seat opens.
- When a match ends, the phones vote on **Rematch** or **New teams**. The TV shows the two team snakes, the score and who picked what. The first vote starts a 15 second clock, and the winning choice starts by itself: a rematch at 0–0 with a new mode vote, or the lobby where everyone picks a side again. With an open seat the TV shows the room code and the rematch starts when the seat is filled.
- All seven modes can be played in a hosted room and in the keyboard demo. Pick the mode under **Game mode** on `/demo`.

**Release checks**
- The [mode test matrix](docs/user-testing/mode-matrix.md) records keyboard, simulated room and real-phone checks for the released modes.
- The [formative evaluation](docs/user-testing/2026-12-21-formative-evaluation.md) records the first-time setup and match test. The [follow-up](docs/user-testing/2026-12-21-playtest-follow-up.md) lists what we changed because of it.
- The [second formative evaluation](docs/user-testing/2026-12-22-formative-evaluation.md) records the same players' second session, what we changed and the retest with four real phones on 23 December.
- The [three-mode rehearsal](docs/user-testing/three-mode-rehearsal-plan.md) describes the longer scoring, mode change and rematch scenario.

## Third-party components

_Required in the final submission: user-visible components written by others for the framework we use. Grades B and A need at least one (router and suspense don't count)._

Used:
- [react-qrcode-logo](https://www.npmjs.com/package/react-qrcode-logo) (MIT): the rounded QR code on the TV lobby that players scan to join a room (`src/views/joinQrCode.jsx`)

Fonts and icons (Google Fonts):
- [Unbounded](https://fonts.google.com/specimen/Unbounded) and [Atkinson Hyperlegible Next](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next)
- [Material Symbols Rounded](https://fonts.google.com/icons): every icon in the app

## Credits

Code reused from the course lab is marked with a comment in the file where it is used.
