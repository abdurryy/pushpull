# Visual direction for the full-screen revamp

**Status: proposed in #133, waiting for team sign-off.** Part of the polish plan in #118.

Four reference screens show how Push/Pull should look on the TV, a laptop and a phone before anyone rebuilds a screen: the **TV lobby**, the **TV mode intro**, the **TV scoreboard between modes** and the **phone join**. They are built from the real shared components and tokens, so a View that copies them will look the same.

This builds on [design.md](../design.md) and changes none of its rules or tokens. design.md says *what* the parts look like. This page says how a whole screen is put together.

## Open the references

1. Run `npm run dev`.
2. Open <http://localhost:8080/docs/visual-direction/>. The comparison sheet shows every reference at quarter-size TV (the sofa test) and at real phone size, side by side.
3. Click a name to open one reference on its own, with the numbers used on this page. Each one also works without numbers, for example `#/lobby/ready`.

The page is a design reference, not part of the app: `vite build` doesn't include it. The code is in [references.jsx](references.jsx) and [references.css](references.css). Every rule in the CSS uses tokens, so a View can copy any of it.

| Reference | States | Address |
|---|---|---|
| TV lobby | 3 of 4 players, everyone in (first draft, replaced by #632: see [TV lobby](#1-tv-lobby)) | `#/lobby/waiting`, `#/lobby/ready` |
| TV mode intro | rules card, countdown | `#/intro/rules`, `#/intro/countdown` |
| TV scoreboard between modes | match point, deciding round | `#/scoreboard/match-point`, `#/scoreboard/deciding` |
| Phone join | room code, pick a side | `#/join/code`, `#/join/team` |

## The direction in eight rules

1. **The same frame on every TV screen.** A quiet **rail** on top (logo, where we are in the match, sound), one **stage** in the middle, and a **next step** row at the bottom (status in words on the left, the one primary button on the right). The game itself is the exception: there the score bar is the rail and the board is the stage.
2. **One loudest thing per screen,** clearly bigger than everything else: the room code in the lobby, the mode name on the intro, the race to the trophy on the scoreboard, the board during play, and the room code boxes on the phone.
3. **Team A is always on the left and Team B on the right,** on every TV screen: rosters, scores, the score bar. On the phone, Team A comes first.
4. **Read it from the sofa.** Anything a player *must* read from 2–3 m (their own name, the status next to the primary action, the score, what's next) is `--tv-title` or bigger. `--tv-text` is only for supporting details. Check by shrinking the 1080p screenshot to a quarter, as on the comparison sheet.
5. **The next step always sits in the same place:** bottom right on the TV, at the end of the column on the phone. When it can't be pressed yet, the status line next to it says why ("Waiting for 1 more player on Team B…").
6. **States are words, not only colour or motion.** "Match point: Team A needs one more win", "Team B won", "Up next". Team colours always come with the team name.
7. **Flat Toy box surfaces, as design.md says.** The page is `--color-bg`, a stage card is `--color-surface`, team areas use the team's soft colour, and inputs and codes use `--color-sunken`. Never a card inside a card.
8. **Remove before you add.** Three to five things per TV screen. The lobby lost Mode format, Edit modes, Browse modes and Practice steering (#632): weather sits in the top row and Best of in the bottom row.

## Type, spacing and artwork scale

**TV type.** Each screen uses at most three of these sizes:

| Level | Size | Font | Used for |
|---|---|---|---|
| Supporting | `--tv-text` | Text | Rail, rules list, round strip, sentences under a heading |
| Must-read | `--tv-title` | Text bold, or display for headings | Headings, lobby rosters, the next-step row, the mode goal, the match-point line |
| Big number or name | `--tv-score` | Display 800 | Mode name, score bar scores |
| Hero | `calc(var(--tv-score) * 2)` | Display 800 | The series score (only one per screen). Countdown already uses this size. |
| Room code | `calc(var(--tv-score) * 1.5)` | Numbers | The lobby room code |

**Phone type:** `--text-body` for sentences, `--text-hero` in the display font for the screen title, and the room code input's own size. A small bold muted line above the title says the step ("Step 1 of 2").

**Spacing** follows the ladder in the ui-design skill. On the TV the frame's rows are `--space-6` apart, panels have `--space-5` to `--space-7` padding, and lists use `--space-3`. The safe area is `--tv-safe` at the sides and `min(var(--tv-safe), 5svh)` at the top and bottom, the same as `demoView.css`. That leaves room for a 1280 × 720 laptop.

**Artwork scale.** Mode art (issue #146) is a board still in the board's own shape (24 × 12 cells). The frame, palette and export rules are in [mode-kit.md](mode-kit.md).

| Where | Size |
|---|---|
| Mode intro | The left 55% of the stage, next to the text, never behind it |
| Mode picker (#136, #540) | A list of thumbnails four TV text sizes wide, with the name next to each as live text. The picked mode's clip takes 55% of the zone beside the list, with its name and rule next to it |
| During play | The board fills all the height under the score bar |
| Lobby, scoreboard, phone | No art. These screens are about people and numbers. |

The QR code in the lobby is `min(20vw, 35svh)` wide: 378px at 1080p and 165px in a 1366 × 635 laptop window, so a phone can scan it from the sofa. `JoinQrCode` draws it with `react-qrcode-logo` in the rounded "fluid" style, in `--color-ink` on `--color-surface`.

## Motion limits

- **Screens switch with a cut.** The one exception is the mode-to-mode transition in #124.
- **One thing moves at a time on the TV,** and only when something changes. Use `--duration-fast` for presses, `--duration` for panels, and `--duration-effect` for pops and bursts. Round-level moments (intro, countdown, winner banner, the #124 transition) can take longer, but they never delay when phones can steer.
- **Only `transform` and `opacity` animate.** Nothing loops except loading indicators, the board and the mode picker's gameplay clip (its still replaces it with reduced motion).
- **Reduced motion:** every reference you see here is the reduced-motion frame. Durations become 0, the intro's clash is skipped, numbers swap without a pop, and the meaning is still in the words on screen.

| Reference | With motion | With reduced motion |
|---|---|---|
| Lobby | A name pops into its half of the team snake once (`TeamSnake`) with the `join` sound. | The name simply appears, with the same words and sound. |
| Mode intro | The board stays alive (gliding snakes, bobbing apples). Then the existing round intro clash plays and the countdown starts. | The board is still. Numbers change without the intro. |
| Scoreboard | The round winner's snake slides one step forward and its score pops (`--pop-scale`), once. | Both are in place at once. The heading says what changed. |
| Match end | The winner's snake, a new name and a new check pop once. | No pop. The names, the checks and the status say the same. |
| Phone join | Presses show instantly (shared buttons). The status mark animates while waiting. | Same, with a still mark. |

## The references

### 1. TV lobby

#632 rebuilt the lobby around the QR code. The pictures are the real `/tv` screen at 1920 × 1080, not the reference page, which still shows the first draft.

![TV lobby, waiting for one more player on Team B](images/lobby-waiting.png)

**Loudest:** the QR code and room code. **Primary action:** Start match, disabled until each team has two players.

1. **Top row:** the logo on the left. On the right, the weather button ("Märsta: dry night"), the sound button and Close room. The weather button opens a panel to choose a city.
2. **Join card** in the middle: "Join on your phone", the QR code (`JoinQrCode`), the address in one line and the room code at `calc(var(--tv-score) * 1.5)`. It is the only surface card.
3. **A snake for each team** (`TeamSnake`): Team A on the left, Team B on the right, mirrored so both heads face the card. The head is the first player and the tail the second. A taken half has the team colour, the name at `--tv-title` (two lines at most) and a round × to remove the player. An open half has the soft team colour and "Open seat".
4. **Bottom row:** Best of on the left. In the middle, who is still picking a side and the status in words, with the reason Start match is disabled. Start match on the right. When everyone's in, the status turns to success:

![TV lobby, everyone in](images/lobby-ready.png)

Before there is a room, the join card is a setup card with three numbered steps: sign in, create a room, everyone joins on their phone. The snakes are already there, empty:

![TV lobby, signed out](images/lobby-setup.png)

The weather panel opens under the top row and dims the rest of the screen. Done or Escape closes it:

![TV lobby, weather panel open](images/lobby-weather.png)

### 2. TV mode intro

![TV mode intro, rules card](images/intro-rules.png)

**Loudest:** the mode name. **Primary action:** none, because the countdown starts by itself when the phones are ready.

1. **Rail:** "Round 1 of 3".
2. **Mode art slot:** a board still, the left 55% of the stage (see Artwork scale).
3. **Mode card:** "Next mode" label, the name at `--tv-score`, the goal as one sentence at `--tv-title`, then at most two rules with icons at `--tv-text` (the rule text comes from #81 and #104).
4. **Who plays:** one chip per team with both player names. Long names stay inside the chip.
5. **Next step:** a waiting status. No button.

When the countdown starts, the board becomes the stage:

![TV countdown over the board](images/intro-countdown.png)

6. **Score bar plus the goal in one line,** so the objective stays visible during play (#104, #137).
7. **The board fills the height that is left.** The countdown sits on top of it.

### 3. TV scoreboard between modes

#633 replaced the scorecard with a snake race to the trophy, so the sofa sees who won, who is ahead and what the TV waits for without reading a table. The picture is the real screen at 1920 × 1080.

![TV between rounds: Team A's snake is one win from the trophy](images/between-rounds-race.png)

**Loudest:** the heading and the race. **Primary action:** none on the TV. The vote opens when the last phone presses Ready.

1. **Top row:** Back to lobby and the sound button.
2. **Heading:** who won the round, and one sentence on how close the match is ("One more win takes the match."). After a trivia tie-break, the answer goes under it. On the right, "2 of 4 ready" and who we wait for. A missing player or a lost connection replaces the count, and an error shows its message with Try again.
3. **Board:** each win moves a team's snake one step towards the trophy. A dashed box marks each win still to get.
4. **Bottom row:** each team's wins, its chip and its players, green with a check when ready. "First to 2 wins" sits in the middle.

`/components` shows the screen in every state under **Between rounds**, and the race alone for first to 1, 2, 3 and 4 wins under **Snake race**. The older reference prototype is still at the routes in the table above.

### TV match end

#640 rebuilt the end of a match with the lobby's snakes. The picture is the real screen at 1920 × 1080.

![TV match end while the phones vote](images/match-end-voting.png)

**Loudest:** who won and the score. **Primary action:** none on the TV, because the phones vote and the winning choice starts by itself. Only the keyboard version has a button.

1. **Top row:** the logo, the sound button and Back to lobby, which ends the vote and keeps the teams.
2. **A snake for each team:** the winner is bigger and has a trophy. The other one looks at the ground. A mark on each player's half goes from three dots to a green check when they have voted.
3. **Card:** the result, the score in the team colours, and one row for each choice with the names of those who picked it.
4. **Bottom row:** who we wait for in words, and a ring with the seconds left. With an open seat it shows the room code instead, and after an error it has Try again.

### 4. Phone join

<img src="images/join-code.png" alt="Phone join, typing the room code" width="390"> <img src="images/join-team.png" alt="Phone join, picking a side" width="390">

**Loudest:** the room code boxes, then the team choice. **Primary action:** Join room, then I'm ready.

1. **Header:** the logo and the signed-in name, which ends in "…" when it's long. It's the same row as on the homepage.
2. **Step line and title:** "Step 1 of 2" in small bold muted text, then the title in the display font.
3. **Room code:** the shared `RoomCodeInput` with its visible label, then a full-width Join room button with the focus ring.
4. **Pick a side:** the picture is the first draft. #641 made it the first screen of the [phone controller](#6-phone-controller), with a snake for each team.
5. **Status and I'm ready:** the status says what we wait for, and the primary button is the last thing in the column, within thumb reach.

### 5. TV trivia tie-break

#634 turned the tie-break into four lanes, one per answer. The pictures are the **Trivia tie-break** samples on `/components` at 1920 × 1080.

![Trivia tie-break: Team A is one apple from answering Mercury, and Team B is split between Earth and Venus](images/trivia-tie-break.png)

**Loudest:** the question. **Primary action:** both teammates hold their sticks toward the same answer.

1. **Top row:** the logo, then Team A's chip and score, "Round 1" and Team B's, then Sound and Back to lobby. It replaces the white score bar on this screen.
2. **Question:** "Trivia tie-break" is the only h1, small, in the display font. The question under it is the h2 at `calc(var(--tv-score) * 0.9)`, or `--tv-title` when it is longer than 60 characters.
3. **Team row:** each team's chip with what it should do now in words ("Keep holding…", "Split! Pick the same answer.", "Casper, hold the same way."). A wrong answer turns the words red.
4. **Lanes** (`TriviaLane`): up, left, right and down, each with its arrow and answer in a white middle and board-dotted sides. Each player is half of their team's snake and slides into the lane they hold from their team's edge. When both teammates hold the same lane, the snake joins (head is the first player) and has up to three apples left to eat before the answer goes through. A teammate who isn't there yet is a dashed box with their name and a question mark.
5. **Bottom row:** "Hold your stick toward an answer. Join your teammate and eat three apples to answer." The keyboard demo lists each player's keys instead.

A wrong answer crosses the lane out, and that team's snake waits there until both let go:

![Trivia tie-break: Venus is crossed out and Team B's snake waits in its lane](images/trivia-wrong-answer.png)

While the question loads, the lanes stay in place with pale arrows, and the words go where the question will be. An error uses the same place in red, with Try again and Continue with a draw in the team row:

![Trivia tie-break while the question loads](images/trivia-loading.png)

A 1280 × 720 laptop window gets the same layout with closer rows:

![Trivia tie-break at 1280 × 720](images/trivia-laptop.png)

### 6. Phone controller

#641 rebuilt every phone screen around one idea: during a round, the left part of the phone is your snake's head. The pictures are the real Views with sample data. The [rules](../design.md#controller-phone-landscape) are in design.md.

![The phone during a round. The left part is the head of an orange snake with a stick held to the right and two big eyes that look right. On the right are two white cards, Dash and Hook](images/phone-play.png)

**Loudest:** the head during a round, then the cards. **Primary action:** steering during a round, and one tap on a card before and after it.

1. **Head:** the stick sits in it and the eyes look where you steer. "Drag to steer" shows until you touch the stick.
2. **Actions:** one whole card each. The card itself says if the press waits for the teammate, counted, missed or has to rest.

![Four phones: nobody touching the stick, steering up as Team B, steering left and steering down](images/phone-steering.png)

![Six phones: a pressed action, waiting for the teammate, counted with a green ring, missed with a red ring, cooling down beside no charges left, and Go!](images/phone-actions.png)

![Eight phones: the countdown, waiting for the actions, two Switcheroo messages, direction buttons with and without a message, left-handed, and left-handed with direction buttons](images/phone-play-other.png)

![The play screen at 667 by 375, 640 by 320, 640 by 320 with direction buttons and 932 by 430](images/phone-play-sizes.png)

Everything around the round is something to choose or something to read:

![Four upright phones: picking a side, on a team, everyone in, and a long name](images/phone-pick-a-side.png)

![Four upright phones: before your vote, after your vote as Team A and as Team B, and a vote with one mode](images/phone-vote.png)

![Four upright phones: the next mode with a ring at 12 seconds, a request to turn the phone, the big I'm ready button, and the same button in green after the tap](images/phone-around-a-round.png)

![Three upright phones: You won 3–1 before your vote and after it, and You lost 3–1 with a vote that wasn't saved](images/phone-play-again.png)

![Eight upright phones: paused, TV disconnected, joined mid-round, room closed, seat not restored, restoring the seat, the controller preview and fullscreen on iPhone](images/phone-messages.png)

The same screens sideways:

![Eight phones sideways: pick a side, on a team, vote, after a round, play again, next mode, paused and the controller preview](images/phone-sideways.png)

## Token changes

**None.** Everything uses tokens that already exist. Two derived sizes are used: `calc(var(--tv-score) * 2)` for the hero number (already in `countdown.css`) and `calc(var(--tv-score) * 1.5)` for the lobby room code. If a third View needs either one, add it as a token (`--tv-hero`, `--tv-code`) in its own small PR first. The first View to adopt it owns that PR.

## Shared changes and who owns them

Each shared piece is built **once**, by the issue below, and the others reuse it. Ask the owner before you change one.

| Shared piece | Set by reference | Built in | Owner | Reused by |
|---|---|---|---|---|
| TV frame: rail, stage, next-step row | Lobby, intro, scoreboard | #135 (lobby revamp), as a shared View component | CasperWaller | #121, #123, #124, #127, #136, #138, #145 |
| Score tally, round strip and match-point words | Scoreboard | #126 (score components) | CasperWaller | #123, #127, #137 |
| Mode card (name, goal, two rules, art slot) | Intro | #104 (mode text), with the art slot from #146 | CasperWaller | #124, #136 |
| Goal line under the score bar | Intro, countdown | #104 | CasperWaller | #137 |
| Phone step line, title and team toggles | Join | #140 (phone join revamp) | abdurryy | #125, #139, #142 |
| Mode art | Intro | #146 | CasperWaller | #136, #124 |
| Any new token | — | Its own small PR, before the View that needs it | Owner of the first View that adopts it | — |

Existing shared components (`TeamRoster`, `TeamChip`, `RoomCode`, `RoomCodeInput`, `ScoreBar`, `Countdown`, `GameBoard`, `StatusMessage`, `SoundToggle`) are used unchanged. A View that needs one to change does that in its own small PR, as design.md says.

## Checked so far

- Every reference at 1920 × 1080 and 1280 × 720: no scrolling, nothing inside the safe area, no text under `--tv-text`.
- The phone references at 390 × 844 and 360 × 640: no sideways scrolling, and both steps fit on one screen.
- The comparison sheet at quarter-size TV: the code, scores, names, headlines and next steps are readable. The supporting `--tv-text` lines are not, which is the intended split (rule 4).
- The score pop with normal motion: only the changed score animates.

**Still to do before sign-off:**
- Have a teammate look at each reference and explain the first action.
- Look at the TV references on a real TV from the sofa.
- Look at the phone references on a real phone.

## Open questions for the team

- **Lobby rosters at `--tv-title`:** this makes names readable from the sofa, but the rosters get big. Are we happy with that?
- **Team toggles on the phone:** the shared toggle underlines the selected text, including the team chip. Keep that for consistency, or drop the underline for this toggle?
- **Mode art** for the intro and picker: #146 chose still SVG boards, one per mode ([mode-kit.md](mode-kit.md)). The live board can still take over at the countdown.
