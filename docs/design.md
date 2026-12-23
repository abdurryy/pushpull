# Design guidelines

**Status: decided (2026-11-25).** The team picked every value below. The values live in [`src/styles/tokens.css`](../src/styles/tokens.css). Views use `var(--token)` and never hard-code a colour, font, size, radius or duration.

## Rules at a glance

Read this first. It sums up the rules below without changing them. For the details, open only the sections your task touches (the ui-design skill, step 1, says which).

- **Tokens only.** Every colour, font, size, space, radius, shadow and duration is a `var(--token)` from `tokens.css`. If one is missing, add it in its own small PR. ([Tokens](#tokens))
- **Toy box look:** light, flat, warm. Surfaces are separated by fill (`--color-bg` → `--color-surface` → `--color-sunken`), never by shadows or card borders. ([Spacing, shape and depth](#spacing-shape-and-depth))
- **Fonts:** Unbounded for the logo, headings and scores. Atkinson Hyperlegible Next for everything else. `--font-numbers` for codes, scores and timers. ([Typography](#typography))
- **Team colours:** orange is never a text colour (ink on orange, white on blue), and a team colour always comes with the team's name or letter. ([Colour](#colour))
- **Icons:** Material Symbols Rounded only, with the meaning in text or `aria-label`. No photos. ([Icons and images](#icons-and-images))
- **States:** every View that shows data has loading (`StatusMessage` with a sentence; the rest of the screen stays usable), empty and error (with a retry). ([Components](#components))
- **Shared components first:** check `/components` and the table in [Shared components](#shared-components) before writing your own.
- **Accessibility:** a visible label on every input, `alt` on every image, the focus ring is never removed from a control, and only the contrast pairs in the Colour table.
- **TV:** 1920×1080, nothing inside the 5% edge (`--tv-safe`) except the board and what floats on it during a round, no text smaller than `--tv-text`, nothing scrolls. ([Layout and navigation](#layout-and-navigation))
- **Controller:** landscape only. Act on `pointerdown`, an instant pressed state, a buzz where supported, confirmation from the TV, big zones, multi-touch by `pointerId`, `touch-action: none`. ([Controller](#controller-phone-landscape), rules 1–10)
- **Motion:** short (`--duration-fast`, `--duration`), only when something changes, and nothing extra with reduced motion. ([Motion](#motion))
- **Game events** answer on three channels: picture, TV sound and phone buzz. Effects are short, never cover a head or apple for more than a tick, and never flash more than three times a second. ([Game feel](#game-feel), [Sound](#sound))
- **Before the PR:** the [PR checklist for UI changes](#pr-checklist-for-ui-changes).

## Direction

Push/Pull is a party game for four friends with one TV and their own phones. It should feel **warm, playful and chunky, like a board game on the living-room table** ("Toy box"), but calm enough that the snakes and the score are always the loudest thing on screen.

- **Light everywhere:** the same light theme on the TV and the phones.
- **Flat fills:** surfaces are separated by colour, not by borders or shadows.
- **Two screens, two jobs.** The TV is read from the sofa, 2–3 m away. The phone is a controller that players use **without looking at it**.
- **Whole screens:** [visual-direction/](visual-direction/README.md) shows how a full TV or phone screen is put together (frame, hierarchy, type and art scale, motion limits), with four reference screens to copy.

## Layout and navigation

**TV (`/tv`)**, designed for 1920×1080 (16:9):
- Keep everything 5% in from each edge (TV safe area): `--tv-safe`.
- **During a round the board is the whole screen** (`tvGameView.jsx`, #616). 16 × 9 square cells reach all four edges of a 16:9 screen (120px each at 1080p, 80px at 720p), so live play is the one exception to `--tv-safe`. A window with another shape shows the whole board with plain background around it. Three things float on the board:
  - **Scoreboard** (`TvScoreboard`), one rounded bar over the first row: Team A's actions, name and score, the round over the timer, Team B's score, name and actions. A used action is crossed out and its icon fades, one that is cooling down only has a faded icon, and every action keeps its place. The middle turns `--color-error` in the last 10 seconds. What a mode counts or changes ("2 of 5 apples", "Held 12.6s", "Ada flips in 2s", "Walls close in 1.6s") hangs under that team's side.
  - **Event pill** (`EventPill`) under the clock: the newest event as one short sentence for 3.5 seconds. The next event replaces it at once. When a call and an apple land on the same tick, the call is named.
  - **Pause**, top right. The sound button joins it while the match is paused and between rounds.
- **The controls get out of the way** (`overlayPlace.js`): when a snake's head is one cell away, or a body, pickup or checkpoint lies underneath, that control moves to the same place at the bottom edge. A crash and the scoring effects count as something underneath while they play (#664, #669). If that is taken too, it stays at the top and the board shows through it. The board never changes size. No room code, rosters, navigation or long sentences during play. The keyboard demo (`/demo`) keeps its own page with the score bar.
- Flow: Lobby → Game board → Round results → next round.
- **Laptop hosts:** many hosts open the TV screens in a laptop browser window (about 1366×635 to 1440×767 of page) and sit 50 cm away. Every TV screen must fit there too, with nothing scrolling, overlapping or cut off. The `--tv-*` sizes shrink with the window's height for this (see Type scale), and a screen that is still too tall tightens its spacing in a `max-height: 48rem` rule, never on a 1080p TV. The lobby uses `max-height: 60rem`, because its spaces and buttons don't shrink and a 1536×864 window overlapped at full spacing.

**Phone (`/play`)**:
- Log in, Join a room, Welcome back, the snake maker and Profile are **portrait**, one column, at most `--phone-max-width` wide and centred. Profile is the one that also has a laptop layout, see below.
- The Controller has three kinds of screen, see [Controller](#controller-phone-landscape). **Play** is landscape and full-screen, and upright it only shows "Turn your phone sideways". **Choice** and **Message** screens work both ways.
- Flow: Join a room → Controller. A signed-out player gets the sign-in screen (`loginView.jsx`, #638) first, on the same address, and lands in the join form right after. A signed-in player never sees it. The profile (`/profile`) works the same way, and opens from the player's face on the home page and the join screen.
- **Sign-in screen:** two snakes circle a live board that fills the page, with one `--color-ink` panel at the bottom holding the heading, one hint and one button. The focus ring is `--color-surface` on the panel, because ink would not show. The snakes stop with crossed eyes when sign-in fails. A phone held sideways shows only the logo, the grid and the panel.
- **Snake maker** (`snakeMakerView.jsx`, #679): every player makes a snake before the profile or the join form opens for the first time, and can change it from the profile. A player who is already in a room isn't asked. The snake stands on a piece of board at the top, with **Shuffle** beside it, then the name, five tabs (Hat, Eyes, Mouth, Skin, Extra) and the choices, colours and patterns of the open tab. It opens with a finished random snake, so one tap is enough. The choices are two rows that swipe sideways, or one row on a phone under 46rem high, and there the button always stays on screen. Colours or patterns that change nothing are disabled. A tab where no part can have a pattern has bigger pictures instead of that row, so nothing moves between tabs. A player with a saved profile or game sees **Welcome back** (`welcomeBackView.jsx`) first.
- **Profile** (`profileView.jsx`, #679): the page is `--color-board` with the grid, and text straight on it covers the lines behind it. The ten players with the highest average points per round (#680) are the rows of one long snake in `--color-board-dot`, joined at alternating ends. Number one has the head, your own row is ink, and outside the top ten your row follows after the tail. The top three also show their title, and rows two and three are taller for it. An ink panel then says your place and how far it is to the next player, or how many of the 10 rounds for a score you have played, before your games, the controller settings and Sign out. While it loads, or with nobody on it, the snake is `--color-sunken`.
- **Points for a round** (#680): under Your games, each round has a small chart with four bars and the points. The whole row is the button for the modal with the reasons. Rounds from before the points have neither. Right after a round, the phone shows the same chart in a white card with "You got 778 points" and **See why**, above **Ready**, or above the choices when the match is over. The modal belongs to that card, so it closes by itself when the next vote or round starts.
- **How the score works** (`scoreHelp.jsx`, #680): opens from the text under the heading on the profile, and from the modal for a round. It has your average, what each part gives, and the seven titles with the face of the player who has each one. The ink row is your own title, or the one you are closest to.
- **Profile on a laptop** (from 64rem wide): two columns, at most 1152px together. The snake is on the left, and the panel, games, settings and Sign out are on the right in a 400px column. The top row and the heading go across both.
- **Join a room** ends with one ink card at the bottom of the screen that leads to the profile. The player's snake looks over its edge. It never waits for the leaderboard: until your place is known, it only shows the snake and the link.

Breakpoints: phone below 600px wide, TV at 1280px wide and above in landscape. The TV views don't need a phone layout, and the controller doesn't need a desktop layout.

## Typography

| Role | Font | Use |
|---|---|---|
| Display | **Unbounded** 500 and 800 | Logo, headings, scores, big numbers |
| Text | **Atkinson Hyperlegible Next** 400 and 700 | Everything else: buttons, labels, sentences |
| Numbers and codes | Atkinson Hyperlegible Next with `font-variant-numeric: tabular-nums` (`--font-numbers`) | Room codes, scores, timers. Equal-width digits stop numbers from jumping as they change. |

Atkinson Hyperlegible was designed by the Braille Institute for readers with low vision, so letters like `I`, `l` and `1` are easy to tell apart. That matters for room codes.

**Type scale.** On the phone, sizes are in px: 14 (small), 16 (body), 20, 24, 32. On the TV, sizes follow the screen's width or height, whichever is smaller, so they're the same on any 16:9 TV and calmer in a short laptop window: `--tv-text` (24px at 1080p, the minimum for body text on a TV; 16px at the smallest), `--tv-title` (48px at 1080p; 24px at the smallest), `--tv-score` (72px at 1080p; 32px at the smallest). No text on the TV is smaller than `--tv-text`.

Load the fonts and icons once, in `index.html`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;700&family=Unbounded:wght@500;800&display=swap">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,500,1,0&display=block">
```

## Colour

| Token | Value | Use |
|---|---|---|
| `--color-bg` | `#FFF6EA` | Page background (warm paper) |
| `--color-surface` | `#FFFFFF` | Cards, panels, the controller |
| `--color-sunken` | `#F7E8D5` | Inputs, secondary buttons, grouped areas |
| `--color-ink` | `#2A2134` | Text, primary buttons, icons |
| `--color-muted` | `#6D6377` | Secondary text |
| `--color-line` | `#EBDCC8` | Dividers only (never the only way to see an edge) |
| `--color-team-a` | `#FF5A1F` | Team A (orange) |
| `--color-team-b` | `#2D5BFF` | Team B (blue) |
| `--color-team-a-soft` / `-b-soft` | `#FFE3D6` / `#DFE6FF` | Open seats: the empty half of a lobby team snake (`TeamSnake`) |
| `--color-board` / `--color-board-dot` | `#FFFCF6` / `#E3CFB3` | Game board and its dots |
| `--color-success` / `--color-warning` / `--color-error` | `#17703D` / `#8F5400` / `#C62828` | Status messages |
| `--color-lucky` / `--color-refill` | `#F5C258` / `#93CDA9` | Pickups only: the Lucky Box and Hot Apple's flame / the action crate. Always with an ink outline and a symbol, never as text |
| `--color-pink` / `--color-yellow` / `--color-purple` | `#F48FB1` / `#F5B800` / `#7A3FB0` | A player's own snake only: hat, eyes, mouth, skin and extra (#679) |

**Contrast** (WCAG AA: 4.5:1 for text, 3:1 for large text and UI parts), checked for every pair we use:

| Pair | Ratio |
|---|---|
| Ink on bg / surface / sunken | 14.4 / 15.4 / 12.8 |
| Muted on bg / surface / sunken | 5.3 / 5.7 / 4.7 |
| Ink on Team A orange | 4.9 |
| White on Team B blue | 5.2 |
| Ink on Team A soft / Team B soft | 12.6 / 12.4 |
| Team B blue as text on bg | 4.8 |
| Orange snake on the board (graphic, needs 3:1) | 3.05 |
| Success / warning / error on bg | 5.7 / 5.7 / 5.3 |
| White on error (the last 10 seconds on the TV scoreboard) | 5.6 |
| White on success (ready seats on the TV scoreboard) | 6.1 |
| Ink on lucky / refill (the symbols on the crates) | 9.3 / 8.5 |

Rules:
- **Orange is never a text colour.** It is too light (2.9:1 on the background). Put ink text on orange, and white text on blue.
- **A player's own snake** can be red (`--color-error`), pink, yellow, green (`--color-success`), purple, brown (`--color-warning`), ink or white. Orange and blue mean teams only, so they are never a choice. On a snake they never mean a status, and pink, yellow and purple are never text. Almost every part has an ink outline, so it shows on any body.
- **Never use team colour alone.** A team is always named too ("Team A", a letter or the player names), so colour-blind players can follow. Orange and blue is the safest pair for the common types of colour blindness.

## Spacing, shape and depth

- **Spacing:** 4px steps. `--space-1` to `--space-8` = 4, 8, 12, 16, 24, 32, 48, 64. Use `gap` on flex and grid layouts, not margins between siblings.
- **Alignment:** Put the wordmark and account action in the same grid row and align their vertical centers. Give adjacent actions the same row and hit height. Let alerts wrap onto their own row so the controls stay aligned.
- **Landing page fit:** Keep the demo and gallery links with the device choices so the board cannot push them below the first screen. Check short windows at both phone and desktop widths. Reduce preview size and spacing first. Allow the page to scroll if enlarged text or an unusually short viewport needs more space.
- **Corners:** `--radius` = 10px for cards, buttons, inputs and chips. `--radius-small` = 6px inside small parts like the room code boxes. `--radius-round` only for circular things (controller buttons, avatars).
- **Depth: flat.** No shadows and no borders around cards. A card is `--color-surface` on `--color-bg`. Inside a card, use `--color-sunken`.
- **Lines:** `--hairline` (1px) for a grid, `--border` (2px) for the edge of a control and `--border-strong` (3px) for the option that is chosen.
- **Focus:** every focusable element shows `--focus-ring` (3px ink outline, 2px offset). Never remove it from anything you can press or type in. The one exception is a TV heading that gets focus from code when its screen opens, so a screen reader starts there (`.winner-title`, #635, `.trivia-title`, #634, `.summary-title`, #640, and `.between-title`, #633). Nobody can tab to it or press it, and the ring looks like a box around the words, so that heading hides it.
- **One cue per state.** Underlines mean a text link, a text button or a selected toggle, and they stay when the control has focus. Hover adds an underline for mouse users, but not while the focus ring shows, so a focused control never gets a ring and an extra underline. A card with two lines underlines only its name on hover.

## Motion

**Snappy:** short and quick. `--duration-fast` (120ms) for presses and toggles, `--duration` (180ms) for panels and score changes, easing `--ease-out`. Loading indicators use `--duration-loading` (900ms). Nothing loops except loading indicators, the game board (see Game board below), the two snakes on the sign-in screen (still in their first pose with reduced motion) and the picked mode's gameplay clip and ability examples on the TV mode picker (`/tv/modes`, see [Ability effects](#ability-effects)). The Next mode screen plays its three clips once and fades in each ability clip on the board. With reduced motion, the picker shows one still per clip and the Next mode screen advances between stills on the room clock, without a fade or press cue. Game events (eating, crashing, scoring) use the effect tokens in [Game feel](#game-feel). When the device asks for reduced motion, every duration becomes 0 (including `--duration-loading`), and the tokens file already handles this.

The image skeleton uses `--color-sunken` for the warm fill and `--color-bg` for the cream highlight. The highlight sweeps at `--duration-loading` while the image loads. Once the image is decoded, the sweep pauses and the placeholder fades over the image using `--duration-fast` (120ms) and `--ease-out`. Reduced motion reveals the image immediately.

On the TV vote screen, the last avatar in Still voting wiggles once. With reduced motion, the name and avatar stay visible and still. On the phone the card you picked takes your team's colour, and your chip says "You".

### Between screens

What you just looked at becomes part of the next screen, so nobody on the sofa loses track of what happened (#667). The big thing on the old screen grows, shrinks or slides into its place on the new one, and the rest fades. The TV and the phones change together, because both follow the same room.

| Size | Time | What moves | Examples |
|---|---|---|---|
| Big | `--duration-screen` (500ms), `--ease-screen` | One or a few things go to their new place. The rest of the old screen fades out, then the rest of the new one fades in | The winning card's small board grows until it fills the TV. On the phone, the team tag grows into the snake's head |
| Small | `--duration` (180ms), `--ease-out` | Only the part that changed. The page stays still | A vote, a filled seat, **I'm ready** |
| Outside the match | `--duration` (180ms), `--ease-out` | The whole page fades | Home or the lobby, to and from Browse modes, Profile and keyboard practice |
| None | At once | Nothing | Pause, reconnecting, lost the TV, room closed, errors, turning the phone and the browser's back button |

- **The game never waits.** The room changes first and the picture follows. Timers, votes, Ready and steering keep their own time, and a tap works at once on the new screen.
- **The countdown number is never covered.** It is on top from the first moment.
- **Changes never queue.** If the next one comes early, the first one jumps to its end.
- **A crash comes first.** Its effect plays to the end before the board leaves.
- **Reduced motion** shows the new screen at once.

To add a screen, use the three parts in `src/views/screenChange.jsx`. There is a sample on `/components`.

| Part | Use |
|---|---|
| `ScreenChange` | Around the screens a view chooses between, with a name for each. `instant` is for a pause or an error, and `outside` for a page outside the match |
| `Stays` | Around a part that moves to the part with the same name on the next screen. Only one part on a screen can have each name. `kind` says how its content changes, and `screenChange.css` explains every kind |
| `StaysFace` | Inside a button that turns into another one. The browser gives no taps to a part that moves, so the look moves and the button itself stays |

### Animated push mark

Use `PushMark` from `src/views/pushMark.jsx` in the app wordmark and at round start. The SVG is decorative, and the two arrows and round-start traces use `--color-ink`. With reduced motion, the mark stays static.

| Variant | Motion | Use |
|---|---|---|
| `static` | None | Alongside the Push/Pull wordmark |
| `entry` | Arrows glide together with a brief glint | On entering the homepage, and in `ModeTransition` on `/components` |
| `game-start` | The outlines trace before the arrows fill | When the Double Snake round starts |

Start the round and enable controls on their normal schedule, independently of the animation.

## Game feel

Every game event answers on three channels at once: something moves on the TV, the TV plays a sound, and the phones of the players involved buzz. A player looking at their phone still hears it, and a muted TV still shows it. Never use one channel alone for something that matters.

| Event | On the TV | TV sound | Phone |
|---|---|---|---|
| Apple eaten | The apple bursts into six dots in the team colour, a ring grows from its cell, and a bulge travels down the snake's body | `eat`: two quick rising wooden notes, a little higher for Team B | Short buzz for both teammates |
| Lucky Box or action crate opened | The crate opens, a badge with the result pops up beside it and a small tag shows the change where it happens (see [Crate results](#crate-results)). The event pill (on `/demo`, the notice under the scores) names the team and the outcome with the same badge, including with reduced motion. | Growth spurt springs up, Shrink zips down, Length heist rattles and flicks, Tail snip scrapes and snaps, Length swap crosses two pitches, Triple bite crunches three times, Freeze rings like ice, and Apple delivery whooshes and lands. A muted pop marks no change. | Short buzz for both teammates when played in a phone-controlled room |
| Snake crashes | Each kind of crash has its own effect (#664). **The wall:** the wall shows for a moment, cracks where the head hit and drops a few chips into the board. When a closing wall catches the body, the crack goes where the wall crosses it. **The other snake:** a comic book star in the crashed team's colour, with the word BONK beside it. After a head-on crash the star is dark and sits between the two heads. **Yourself:** a speech bubble with "?!" beside the head, on the other side near an edge. The board shakes once and the crashed snake's eyes turn to "x". The crack and the star lie under apples, checkpoints and snakes. BONK and the bubble are on top. When the round goes on, the snake is drawn where it crashed, shrinks away and pops up at its start. When a crash ends the round, the board stays still for 1.2 seconds with the last picture before the winner screen or trivia, and the scoreboard keeps clear of the crash. With reduced motion each crash shows its still picture for one tick | `crash`: a low thud that slides down | Long buzz for the team that crashed |
| Checkpoint claimed | **Coin flip** (#669). The marker flips up like a coin beside the snake, towards the team's own side wall, and bursts into eight short lines. The next checkpoint pops once. After Reach the coin flips up from the snake's body. It lies under the checkpoints and both snakes. With reduced motion the coin stands still in the air for the same time | `checkpoint`: the three notes of `point`, a little higher for Team B | None |
| Hot apple grabbed | **On fire** (#669). The apple hops to its ring by the head, and the ring burns in the team's colour. On the top row the flames point down, and on the second row they are lower. They go over the body and under the ring, never over the eyes. With reduced motion the ring burns without moving for the same time | `grab`: the two notes of `eat`, a little higher for Team B | None |
| Fifth apple or checkpoint | **Count to five** (#669). All five apples or labels pop out of the head one by one in an arc, then jump once. In the top four rows the arc hangs below the head, and near a side wall it moves inwards. It is on top of everything. The board stays up for 1.2 seconds before the winner screen or trivia, and the scoreboard keeps clear of the arc. With reduced motion all five are there at once | The `win` (or `tie`) jingle starts with the count | None of its own |
| Teammates start pulling apart (tug) | Three short ink strain lines fan out on each side of the head, across the pull, shiver once and fade. They sit where the input chevrons never are. The snake's eyes already look across while it is stuck | `tug`: two low plucks a semitone apart, like a rope creaking | None: the players are already holding the sticks that caused it |
| Teammates push the same way for four ticks (in sync) | Two team-coloured chevrons, one per teammate, slide together into one bigger chevron beyond the input chevrons, ahead of the head | `sync`: two notes in unison, then the fifth above, a fourth higher for Team B | None |
| Score changes | The score number pops once | `point`: three rising notes | None |
| Round starts | The Push/Pull arrows spark at impact and recoil before "3", "2", "1", "Go!" in the middle of the board, one per second | `roundClash`: a strike with electrical crackle. `count`: a woodblock tick on each number. `go`: rising marimba notes into a major chord | Short buzz on "Go!" |
| Last 10 seconds | The timer turns `--color-error` and pops each second | `tick` each second, and the music adds its last-10-seconds layer | None |
| Round won or tied | The winning team's chip grows into a banner with the team name | `win` (or `tie`) jingle | Long buzz for the winners |
| Vote decided, next mode shown (#622) | The whole TV changes to the chosen mode, with its name as the heading (see [Between modes](#between-modes)) | `nextMode` (#676): marimba D5, A5 and D6, with a soft chord under the last note. It starts with the mode's name and plays once per round, only on the TV. It sounds finished, because `go` comes 15 seconds later | None: each phone shows the mode's name, its rule and the same seconds as the TV |
| Player joins or leaves the lobby | The seat fills with a pop, or empties | `join` or `leave` | Short buzz on the phone that joined |
| An ability goes through (Dash, Hook, Reach) | A short effect on the team's snake (#656). Each ability has its own picture (see [Ability effects](#ability-effects)), and the TV's event pill names the ability and the team | The ability's own cue, named by its ID (see [Ability sounds](#ability-sounds)), a fourth higher for Team B | Short buzz (Controller rule 3) |
| A valid ability runs out of time | The ability's miss picture at the snake. The event pill names the attempt and team, and a badge on the snake's back shows the 1.2 second rest. See [Ability misses](#ability-misses). | One quiet falling wooden cue, a fourth higher for Team B | Both teammates get a short buzz, a reason and the same retry meter |
| A press is refused or cannot be sent | No board effect | None | Keep the local feedback from Controller rule 5 |

A short buzz is `--press-vibration-ms`. A long buzz is three times that.

Rules:

1. **The board stays readable.** Effects never cover a snake head or the apple for longer than one tick. At most eight particles per effect, small, gone within `--duration-effect`. Crate results lie under the snakes, so they never cover a head.
2. **Short.** Event effects last `--duration-effect` or less, shorter than two ticks, so they never queue up. Only round-level moments (the countdown, the winner banner) take longer. A crate's result is the one exception on the board: it moves for about 0.6 seconds and then stands still until `--result-hold` (1.4 seconds) is over, because players have to read it. The scoring effects start when the head touches the pickup, about 100 ms after the event (300 ms on the second tile of a Dash, 400 ms with Hook or Reach), and until then the pickup stays where it was. The coin then keeps to `--duration-effect`, the hot apple's flames take 540 ms, and Count to five is a round-level moment.
3. **Team colour for team events, ink for the rest.** An orange burst means Team A did it. As everywhere, the team name or letter is never far away.
4. **Bigger event, bigger effect.** Eating is small, a crash is medium, winning a round is the biggest. If everything is loud, nothing is.
5. **Safe flashing.** No full-screen flashes, and nothing flashes more than three times a second (WCAG 2.3.1).
6. **Reduced motion.** The effect tokens become 0: no particles, no shake, no pops. The board change and the sound still tell what happened. `--result-hold` keeps its length, because a crate's result is then one still picture.
7. **Shared steering moments** (#149) fire once each: a tug when a team's sticks start to cancel, and in sync on the fourth tick of a shared push. A crashed or frozen snake has neither, so they never sit on top of a crash.
8. **The model says what happened, the View shows it.** The model keeps a short list of recent events (`{ id, kind, team, x, y }`) and the View animates each new `id` once. A View never works out events by comparing the old and new board.

### Between modes

The handoff from one mode to the next is four beats (#124). Each beat is driven by the shared match phase and keyed by the round ID, never by a timer of its own, so a repeated phase update never plays a beat twice. A TV that reloads mid-beat starts that beat once more on its fresh page.

| Beat | Phase | On the TV | Motion |
|---|---|---|---|
| 1. Finish | `playing` ends | "Team A wins the round!" (or "Round tied.") over the frozen board | Win or tie banner (Round won or tied above) |
| 2. Round winner, in a match | `results`, the first five seconds | The round winner screen (`roundWinnerView.jsx`, #635, #639): "Team A wins round 1", the reason, both snakes side by side and the rounds won. No clock, ring or "Voting opens in" text, and no ready count: the heading and the reason get its space. A missing player, a lost connection or **Try again** after an error still show. If all four phones are ready sooner, the vote opens at once | Nothing pops here. The score pops on the race |
| 2. Score update, in a match | `results`, `voting`, `resolving`, after the winner screen | The snake race to the trophy (`betweenRoundsView.jsx`, #633): who won the round, one sentence on how close the match is, each team's snake one step closer per win, the wins and who has pressed Ready. The vote opens once all four phones are ready, so there is no timer and no button except **Try again** after an error. A missing player or a lost connection replaces the ready count | The round winner's snake slides one step forward and its score pops, once. A draw moves nothing. With reduced motion both are in place at once |
| 2. Match end | `results`, when the round has `matchComplete` | Both team snakes, the winner bigger and with a trophy, and a card with "Team A wins!", the score and the phones' vote on Rematch or New teams (`matchSummaryView.jsx`, #640). The first vote starts a 15 second ring. The winning choice starts by itself | The winner's snake, each new name and each new check pop once. Nothing pops with reduced motion |
| 2. Round winner, in keyboard play | No room phase: `/demo` has a result | "Team A wins round 3" with the reason under it, both snakes side by side at the lengths they were compared by, the rounds won, and a ring with the seconds to the next round (`roundWinnerView.jsx`, #635) | Only the winner's number pops once, and the ring empties. With reduced motion the number doesn't pop |
| 3. Vote result | `modeIntro`, also in a rematch | Only the chosen mode: how the vote went, the mode's name, goal and rule, the seconds until the game starts, the live round preview followed by a clip for each ability, one card per action and the sound button at the end of the top row (`tvBallotView.jsx`, #622). `nextMode` plays as it shows (#676) | The round preview plays, then Dash, then Hook or Reach. Each ability lights its own card, and the ring keeps emptying on the same schedule. With reduced motion each clip is still and the ring moves once a second |
| 4. Countdown | `countdown`, then `playing` | "3", "2", "1", "Go!" in the middle of the next mode's empty board and rules card | Each number enters once (Round starts above) |

On the round winner screen, length means the number that decided the round: tiles, apples, checkpoints or seconds held. After a crash the words say who hit what, and the crashed snake's eyes are crossed out. In keyboard play nobody has to press anything: the next round starts by itself after ten seconds. In a match the winner screen gives way to the race after five seconds, and only the last **Ready** opens the vote, on either screen. When the race appears, focus moves to its heading, so a screen reader hears the winner and the reason first, then the race. A button shows only when something went wrong (**Try again**). The round that wins the match goes straight to the match summary.

The next mode's name is the heading of the Next mode screen, and screen readers also hear it as the board's heading. Phone input opens only when the phase becomes `playing`. With reduced motion every beat shows the same words in the same order, without the motion.

### Ability effects

Every mode has two abilities (#656): **Dash** first, then **Hook** in the apple modes or **Reach** in Checkpoint Chase. Each hit plays for 420 ms on the acting team's snake, and the TV's event pill names the ability and the team, so a muted TV still says what happened. While it plays, that team's steering badges hide. With reduced motion each effect is one still picture held for one tick (400 ms).

| Ability | Icon | On the TV board |
|---|---|---|
| Dash | `rocket_launch` | Rocket tail: a rocket clips onto the tail, fires once and leaves white puffs where the snake took off |
| Hook | `phishing` | Fishing line: a hook on a wavy line flies out, catches the apple two to five tiles ahead and reels it to the tile in front of the head |
| Reach | `front_hand` | Glove: an arm with a white cartoon glove pops out sideways, grabs the next flag beside the head and pulls it in, with the checkpoint's coin (A2) in the glove |
| Both teams hook one apple | `phishing` | Clash: both hooks fly out, tug the apple sideways and let go. The apple stays and neither team loses its charge |
| Action crate (Orchard Sprint) | The returned ability's icon | The crate opens, its badge shows the icon with "+1", and the same icon pops once in the scoreboard (see [Crate results](#crate-results)) |

Both teams can act on the same tick: each effect sits at its own team's snake.

**Ability examples on Next mode** (#698). After the vote, the live board shows the round for 5.6 seconds, Dash for 2.8 seconds and Hook or Reach for 2.8 seconds, then holds the last frame until the countdown. The card for the playing ability turns dark, and its icon turns team orange on the step before the hit. The board uses the room's own players in seat order. Reduced motion keeps the same sequence of three stills, with no press cue or fade.

**Ability examples on Browse modes** (`/tv/modes`, #657, design D "Playlist"). Beside the board, a playlist of three clips: **Overview** (the mode's usual preview), **Dash**, then the mode's second ability. They play in turn and start again on Overview. Each ability clip is eight ticks at the preview's 350 ms: three to set up with both teammates steering right, the hit on tick 3 with the same effect the game draws, and four to show the result. On the tick before the hit the clip's icon turns team orange, the moment to press. Every playable mode has its own Dash clip and second clip (14 in all, `abilityBoard` in `homeScenes.js`), and the tests check each press against the game's own rules. One instruction under the board says what to do, with Pause beside it, never on the board. Picking a clip replays it from its setup, and changing mode starts again on Overview. Only hits are shown: misses and cooldowns belong to the game. With reduced motion the page opens on Overview, shows one still picture per clip (the effect held with `hold: true`), and has no bar, no Pause and no automatic next clip. Below 56rem wide, or below 37.5rem high, the clips go under the board as rows, or side by side when a phone is held sideways.

The **Game modes** dialog on Home plays the same playlist (#706), with the same component (`modeAbilityPlaylist.jsx`) and the same breakpoints. The dialog is as tall as its content, so its board is sized by width, and the dialog itself scrolls on phones. Held sideways, the board stays beside the mode's name, with the instruction and the clips under them. The left and right arrow keys change mode, and closing the dialog starts it over.

### Ability misses

A valid attempt that uses its full confirmation window keeps its charge and rests for 1.2 seconds (three ticks). A hit has no rest. The phones show the reason: "Missed. Aim together.", "Missed. Out of reach.", "Missed. Path blocked." or "Missed. No flag beside you."

| Ability | Miss effect |
| --- | --- |
| Dash | The rocket coughs once, sags and drops a black puff |
| Hook | The hook flies out to five tiles or the first thing in the way, swings round empty and comes back on a slack line |
| Reach | The glove shoots out and makes a fist round nothing |

**Cooldown: Back badge.** While a missed ability rests, a white badge with its icon and a filling ring rides on the snake's back. Two resting abilities show two badges, the first one nearer the tail. When the ability is ready again the badge pops once and is gone. With reduced motion the ring fills once per tick and nothing pops.

### Crate results

What comes out of a Lucky Box or an action crate shows on the board itself (#692), so nobody has to look away to know what happened. Every result is told in the same three beats, drawn by `src/views/boxResults.js`:

1. **The crate opens** (0 to 240 ms). It gives a little, its lid hops off and both fade.
2. **A badge pops up beside it** (from 80 ms). It is the same white badge as the cooldown and the carried apple: ink edge, ring in the colour of the team that opened the crate, one picture inside. It takes the first free spot next to the crate and stays inside the board. The players' faces and arrows move out of its way, and out of the numbers' way.
3. **A small tag shows the change where it happens** (from 260 ms), such as "+3" at the growing tail, in the colour of the team it happened to. Then everything stands still and leaves together.

| Result | Picture in the badge | What shows on the board |
|---|---|---|
| Growth spurt | Arrow up | "+3" at the team's tail |
| Shrink | Arrow down | "−2" (the real loss) at the team's tail |
| Length heist | Mask | One dot per stolen tile goes from tail to tail. "−2" at the rival's tail, then "+2" at the team's |
| Tail snip | Scissors | The scissors go to the rival's tail and shut, with "−2" |
| Length swap | One arrow per team | The arrows make a half turn. Each tail shows its own change |
| Triple bite | Apple with a crown | "+3" sits on the apple until the team eats it, then at the team's tail |
| Freeze | Snowflake | It lands on the rival's back and stays there. Its ring empties as the time runs out |
| Apple delivery | Apple with a wing | The apple slides to its new cell. A dashed ring marks the old one |
| Dash or Hook back | The ability's own icon | "+1" under the badge, and the icon pops once in the scoreboard |
| Nothing changed | The result's picture | A white "No change" tag and no numbers: minimum length, equal lengths, a waiting rival or an apple that is already close |

The numbers come from the model's event (`amount`), never from comparing two boards. With reduced motion the badge stands by the crate and the tags stand at the tails from the start, as one still picture. See every result for both teams under **Crate results** on `/components`. [Both teams on the TV](visual-direction/images/crate-results.png) · [with reduced motion](visual-direction/images/crate-results-reduced-motion.png)

### Ability sounds

The model adds an ability event only when the host confirms it, with the ability ID as its `kind`: `{ id, kind: "hook", team, x, y }`. A pending, expired, stale or refused press adds no event, so the TV stays quiet. The ID is also the sound's name in `src/sound/actionEffects.js`, so `SoundCues` needs no lookup table. Every cue can be played for both teams on `/components` (Sound tests, Mode actions).

| Ability (ID) | TV sound |
|---|---|
| Dash (`dash`) | A quick flick of air sweeping up |
| Hook (`hook`) | A pluck that drops, then pulls back up |
| Reach (`reach`) | One stamp with a ringing tail |
| Action crate refill (`orchard-crate-refill`) | A latch and one quiet chime |

## Sound

**Toy box sound:** wooden, warm and plucky, like a marimba, a kalimba, wood blocks and a soft felt drum. No harsh beeps, no realistic recordings, no voices. Sound is a reward and a signal: a group should be able to play for an hour without anyone asking to turn it off.

- **Only the TV plays sound.** Four phones beeping in four hands is noise, so the phones buzz instead (Controller rule 3).
- **Made in code.** Every sound and every track is built with the Web Audio API, the same way the graphics are drawn with CSS. No audio files, nothing to license and nothing to download.
- **One track per screen:**

| Screen | Track | Feel | Tempo | Key |
|---|---|---|---|---|
| Lobby | `lobby` | Relaxed, waiting for friends | 92 BPM | F major |
| Round | `round` | Bouncy and driving. In the last 10 seconds it adds a fast hi-hat and the melody jumps an octave | 124 BPM | A minor |
| Trivia tie-break | `trivia` | Thinking, with a ticking clock | 84 BPM | D minor |
| Round results | `results` | Warm and proud | 100 BPM | C major |

- **A live room, phase by phase (#98).** The TV (`/tv` or `/room`) plays the sound. Phones never do. One sound button and one setting (`soundOn`) cover every phase, so muting in the lobby stays muted through the round and results.

| Room phase | Music | Effects | Sound button |
|---|---|---|---|
| Lobby, before a room exists | None | None | None |
| Lobby, room open | `lobby` | `join` or `leave` when a player enters or leaves. Players already in the room when the TV opens or reloads stay quiet | Next to Close room |
| Round | `round`, with the last-10-seconds layer | The countdown, the board's events from the Game feel table, and `win` or `tie` as the round ends (after a crash when the 1.2 second pause is over, after a fifth pickup at once) | In the round header |
| Results, a team won | `results` | None | In the results header |
| Results, tied (trivia tie-break) | `trivia` | None | In the trivia screen's top row, next to Back to lobby |
| Vote | `lobby` before the match's first round, `results` after a round | None | At the end of the top row, next to the badge |
| Next mode | `lobby` before the match's first round, none after a round | `nextMode` once, as the mode's name shows | The same place as on the vote |

- **No replays.** `SoundCues` treats the event ids already in the list when it mounts as played, so a TV that reloads or resumes a room doesn't replay old sounds.

- **Melodies use the five notes of the key's pentatonic scale.** Effects use only C, D, E, G and A (and Team B's, a fourth higher, F, G, A, C and D). All four keys contain these notes, so an effect never clashes with the music.
- **Mix:** effects sit clearly above the music (music at about half their level). Every effect is about as loud as the others, and a limiter on the output stops clipping.
- **Variation:** a sound that repeats (eating, ticks) shifts its pitch slightly each time, and the same sound for the same team never starts twice within 50ms. Twenty apples shouldn't sound like a machine gun, but both teams acting on the same tick still play two cues.
- **Turning sound on and off:** browsers only allow sound after a press, so the first press on the TV ("Create room", "Start round") turns it on. Whenever the TV can play sound (an open room, a vote, a round, results), it shows a sound button with an icon and a label ("Sound on" / "Sound off"). The setup screen before a room exists plays nothing, so it has no button. Whether sound is on is application state.
- **Never sound alone.** Every sound has a picture that says the same thing (see the Game feel table), so deaf players and muted TVs miss nothing.
- **Where it lives:** `src/sound/` (`instruments.js`, `effects.js` with one function per event, `actionEffects.js` with the mode action cues, `music.js` with the tracks as note patterns, `soundPlayer.js` with the mix and the music clock). Sound is output, like a View: Views use it through `MusicTrack`, `SoundCues` and `SoundToggle` (Shared components), and the model never imports it. Try every sound on `/components`.
- **Check levels before you ship a sound:** `node .agents/skills/game-audio/scripts/render-audio.mjs` renders every effect and track to WAV files and warns about clipping and effects that are much louder or quieter than the rest.
- **The next-mode cue (#151, #676)** measured -6.5 dBFS peak and -15.9 dB loudness, close to the other effects (median about -17.5 dB). In the first vote of a match it plays over `lobby`, and it is about 7 dB louder than the music there. Nobody has listened to it on real speakers yet.

## Components

**Buttons.** Use the shared classes in `src/styles/buttons.css` on native buttons and on links styled as actions. Keep one primary action per screen and use a verb to name what each control does.

| Role | Classes and attributes | When to use it |
|---|---|---|
| Primary | `button` | The main next step, such as “Start round”. Ink fill with white text. |
| Secondary | `button button-secondary` | A supporting action, such as “Use phone” next to “Play on TV”. Sunken fill with ink text. |
| Text | `button button-text` | A quiet action, such as “Try again” below an error. Underlined ink text. |
| Toggle | `button button-secondary` with `aria-pressed={selected}` | A choice that stays set, such as a weather preview. The selected choice has an ink fill and underlined white text. |

All roles have at least `--hit-min` height (48px), a keyboard focus ring and immediate press feedback. Use native `disabled` when an action is unavailable. For a pending request, set `aria-busy` on its disabled button and show what is happening in words.

**Inputs.** A visible label above every input. Height 48px, `--color-sunken` fill, `--radius`. The room code is 4 separate boxes in `--font-numbers` that jump to the next box as you type and accept a pasted code.

**Team chips.** Team colour fill, `--radius`, text in the team's ink (`--color-team-a-ink` / `--color-team-b-ink`), always with the team name or a player name.

**Game board.** The board is where the fun is, so it is the one place that is always a little alive. `GameBoard` draws it on a canvas (`src/views/boardPainter.js`), with colours and timings read from the tokens:

- **Floor:** `--color-board` with faint seams and a dot in each cell, both using `--color-board-dot`.
- **Snakes** have continuous, rounded bodies in their team colours, 84% of a cell thick (`--tile-inset` on each side). Short, staggered rows of scales use each team's ink colour, dark on Team A and white on Team B, like the team chips. This light and dark difference tells the two snakes apart without colour, even after they cross (#444, #583). The bodies carry no letters. The scoreboard names the teams. The rows follow a rounded curve through turns and narrow at tight bends to keep the marks spaced apart. The smooth snout continues from the neck at the same width. Pupils look where the team steers, even before the body turns. When teammates pull apart the snake goes cross-eyed. A crashed snake has ink crosses on white eyes, and its crash effect never covers either head (#664).
- **Movement:** snakes glide from cell to cell over one tick. The gallery's wrapping snakes cross the rim smoothly and stay connected on both sides.
- **Apples** have a red, two-lobed body, dark outline, green leaf and a white shine. They pop in when they appear and bob gently.
- **Pickups** (`src/views/pickupArt.js`) are one family: a flat token colour, an ink outline and at most one white shine, like the apple. The canvas, the notices, the menu pictures and the exported stills all draw the same shapes.
- **Lucky Boxes** are `--color-lucky` tubs with a lid and a question mark on the front. A box appears on a free square, including under its own pool of light at night. What came out shows on the board (see [Crate results](#crate-results)).
- **Both teammates' sticks** show beside the head on the TV, in every mode. Each active stick has a badge and one outward chevron. The badge is the player's own snake face (#678): a team-coloured circle 0.58 of a cell wide, which is the snake's head, with their eyes and mouth inside and their hat up to 0.34 of a cell above it. The skin and anything worn around the neck are left out, as they are too small to read. The face always stands upright; only the chevron turns. A player without a saved snake gets their initials in the circle instead. The badge centre sits 0.57 of a cell from the chevron (0.8 when the chevron is above it, to clear the tallest hat), and matching sticks stay side by side in seat order, by default ±0.57 of a cell apart, so a lower hat never covers the face above it. When an objective is in the way, the pair spreads further apart and keeps its seat order. Every badge reserves room for a hat, and marks move aside to keep apples, checkpoints, Lucky Boxes, heads and edges clear. Boards without player names use plain chevrons. [1080p example](visual-direction/images/steering-faces-1920.png) · [720p example](visual-direction/images/steering-faces-1280.png)
- **Weather from Open-Meteo** is painted behind the snakes, pickups and gameplay markers. Rain and wind move across the floor. At night the floor dims and stays lighter around the heads and the crate. Keep targets and playable boundaries above this layer.
- **Reduced motion:** snakes jump cell to cell. Rain uses still strokes, wind uses still arrows, and night keeps the dim floor. The canvas label lists the active weather in both settings. On the TV the painted weather is the only visible sign of it.
- **Weather support belongs to the mode.** The model enables only its declared effects at round start. Double Snake supports rain, wind and night. Modes with no weather support use the clear board and ordinary movement.

- **Mode objectives** (#148) each have their own shape, so none relies on colour alone, and they look the same with reduced motion. The model passes their labels and state (`checkpoints[].label` and `.active`, `apples[].kind`, `box.kind`). The painter never works them out itself. See them all under **Mode objectives on the board** on `/components`.

| Mode | Objective | On the board |
|---|---|---|
| Checkpoint Chase | Next checkpoint | A solid coin: ink edge, a ring in the team colour and its label (`A2`) on white. Reach's glove pulls in the same coin |
| Checkpoint Chase | Later checkpoints | Smaller dashed ring in the team colour, quieter label, no ink edge |
| Closing Walls | Closed cells | Dimmed floor with dense ink hatching, inside a solid ink wall line |
| Closing Walls | Cells closing next | Sparse ink hatching leaning the other way, inside the dashed `--color-warning` line |
| Hot Apple | Loose apple | The apple in front of a `--color-lucky` flame. It keeps the flame on Hook's line and in the carrier's badge |
| Hot Apple | Carried apple | White badge with the apple by the carrier's head. A team-coloured ring is full while the carrier moves and empties while it stands still. Empty means the apple drops |
| Hot Apple | Marked zone | A rectangle of random size and place in the carrier's soft team colour, with ink hatching. The ink edge is dashed until the head is inside, then solid |
| Orchard Sprint (crates) | Action crate | The same tub in `--color-refill` with a return arrow on its front instead of the Lucky Box question mark |

**Score bar (`/demo`).** A full-width bar on top, in `--font-display` 800 for scores and `--font-numbers` for the timer.

**Status messages** use plain text for loading, waiting, searching, empty, success and error states. Write what is happening or what the player can do. Keep the rest of the screen usable while a request is pending.

- **Loading** can read “Checking the weather in Stockholm…”. A pending button can use a label such as “Signing in…”.
- **Empty** can read “No games yet. Join a room to play your first one.”
- **Error** explains what went wrong. `StatusMessage` places the optional retry button below the message and aligns it with the text. Use `--color-error` for the message.

**Notifications** confirm a one-off action that has finished, such as “Profile saved.” (#522). Call `model.showNotification(text)` once, when the action has succeeded. The pill slides up in the bottom-left corner (`--duration`), stays for three seconds and slides away. There is one pill at a time: a newer message replaces the text and starts the three seconds over. With reduced motion it appears and disappears without moving.

- The pill is the one ink-filled surface with `--radius-round` that isn't a button, so it stands out on every fill. Presses go through it to the controls below. On screens from 1280px wide it stays inside `--tv-safe`.
- Never use it for errors, for anything pending, or for something the player still needs to know in five seconds, such as their team. Those stay in place as a `StatusMessage`. Game events use the Game feel table.
- It never shows on the controller or the game board, and it disappears when the player changes screen or account.

### Shared components

Ready-made View components in `src/views/`. **Use them before writing your own**, and see every one in every state on `/components` (the props to copy are in `galleryView.jsx`). If one is missing something, extend it in its own small PR instead of copying it.

| Component | Props | For |
|---|---|---|
| `StatusMessage` | `kind` (`loading`, `waiting`, `searching`, `empty`, `success`, `error`), the sentence as children, `onRetry`, `retryLabel` | Every loading, empty and error state |
| `NotificationView` | None to pass: it is mounted once, in `reactRoot.jsx`. Call `model.showNotification(text)` | Confirming a one-off action, see Notifications above. Try **Show notification** on `/components` |
| `ImageSkeleton` | `src`, `alt`, `width` and `height` (or dimensions from `className`), optional `fallback`, `referrerPolicy`, `pending` and `stillSrc` (a still shown instead of `src` with reduced motion, such as a mode's SVG instead of its GIF) | Reserves an image's space and shows a warm shimmer until the image is ready to paint. The placeholder then fades away. Try **Replay image loading** on `/components`. Reduced motion uses a static placeholder and immediate reveal. |
| `SnakePortrait` | `snake` (from `snakeFromText`, which gives the plain one for a player without a snake), `shape` (`"full"`, `"head"`, or `"face"` for a round picture), `body` (a colour, default `--color-board-dot`), `viewBox`, `label`. Only `"full"` shows what sits around the neck. Its width follows the parent | A player's own snake (#679). See every part on `/components` |
| `PlayerAvatar` (`accountAvatar.jsx`) | `name`, `snake` (or `null`, which shows initials), `team` (left out while they pick a side). The parent sets the size, and the name is always written beside it | Voters on the TV and players picking a side in the lobby |
| `FaceButton` | `name`, `snake`, `label` (the full name and what it does), and `to` with optional `state` for a link or `onClick` for a button, `icon`, `disabled`. A long name ends with "…" | The way into the profile and the snake maker (#679) |
| `SnakeLeaderboard` | `rows` (`[{ id, displayName, snake, score, title }]`), `ownId`. `PaleSnake` shows the empty one and `SnakeFollower` your row after the tail | Profile (#679, #680) |
| `ScoreDialog` | `titleId` (the id of its heading), `onClose`, the content as children. It is open while it is rendered: from the bottom on a phone, in the middle on a laptop and a phone held sideways. The cross, Escape and a tap outside close it, and focus goes back to where it was | The modals about points (#680) |
| `PointsList` | `points` (`{ reading, winning, scoring, abilities }`, or nothing to only say how it works), `parts` (`[{ id, most }]`), `reasons` (one sentence per part). `PointsChart` shows the same points as four small bars | The round modal, How the score works and Your games (#680) |
| `RoundPointsCard` | `game` (a round with `points` and `counts`), `score` (from `scoreProps.js`) | The phone after a round (#680) |
| `ControllerChoice` | `heading`, `line`, `options` (`[{ id, label, detail, icon, voters, selected, disabled }]`, or `content` for something drawn in the card), `team` and `voterId` (your team and ID), `status`, `error`, `action` (a link beside the status), `aside` (beside the heading), `onPick` | The phone's choices (#641) |
| `ControllerMessage` | `icon`, `heading`, `text`, `note` (a bold sentence after the text), `team` (fills the screen with its colour), `button`, `link`, and more under the text as children | The phone's messages (#641) |
| `ControllerHead` | `direction` (where the eyes look), `team`, `stick` (`{ x, y, dx, dy }` while a thumb is down), `message` (takes the team name's place), `failed`, `disabled`, `buttonHandlers` (shows the direction buttons), `pointerHandlers`, `padRef`. The parent needs the class `controller-inputs` | The phone during a round (#641) |
| `ControllerActions` | `buttons` (`[{ id, label, icon, call, state, cooldownProgress, missReason }]`), `heldActions`, `feedback` (`{ confirmations, denial }`), `countdown` (`"3"`, `"2"` or `"1"`, takes the cards' place), `loading`, `practicing`, `disabled`, `links`, `handlers` | The phone during a round (#641) |
| `TeamChip` | `team` (`"a"` or `"b"`), a name as children (default "Team A") | Anywhere a team is shown |
| `TeamRoster` | `team`, `players` (`[{ id, name }]`), `seats` (default 2), `youId`, `name` | Join (#25), the keyboard demo. The TV lobby uses `TeamSnake` since #632 |
| `RoomCode` | `code` (empty shows four dots). Its size follows the parent's font size | Lobby (#24) |
| `TeamSnake` | `team`, `players` (`[{ id, name }]`, head first), `removingId`, `removeDisabled`, `onRemove(playerId)`. After a match: `votedIds` (players with a check instead of dots) and `outcome` (`"won"` adds a trophy, `"lost"` makes the snake smaller and it looks down). Its width follows the parent, its names are `--tv-title` and at most two lines | TV lobby (#632), match end (#640). See **TeamSnake** on `/components` |
| `RemovePlayerButton` | `player` (`{ id, name }`), `removing`, `disabled`, `onRemove(playerId)`. A round × the size of `--hit-min` that asks before it removes | Lobby seats and the picking-a-side row |
| `JoinQrCode` | `code`. Draws the join link in the rounded style, in `--color-ink` on `--color-surface`. Its width follows the parent | TV lobby (#632) |
| `RoomCodeInput` | `value`, `onCodeChange(code)`, `disabled`, `invalid`, `label`. Put it inside a `<form>` so Enter submits | Join (#25) |
| `ScoreBar` | `scoreA`, `scoreB`, `teamAName`, `teamBName`, `title`, `secondsLeft` | The keyboard board on `/demo` (#28) |
| `TvScoreboard` | `score` (`{ a, b }`), `slots` (`{ a, b }`, each a list of `{ id, label, icon, charges, state }`), `status` (one line per team or nothing), `refill` (the latest action crate event, whose icon pops once), `title`, `seconds`, `warning` | The room game on the TV (#616) |
| `EventPill` | `events`: the same event list as `GameBoard`, `actions`: the mode's actions, for their names and icons | The room game on the TV (#616) |
| `Countdown` | `value` (`"3"`, `"2"`, `"1"`, `"Go!"` or nothing) and optional `introKey` for a fresh round. The parent needs `position: relative` | Game board (#28) |
| `CountdownRing` | `seconds` (the number in the middle) and `share` (how much of the ring is left, 1 to 0). Put the words, such as "Next round in", beside it, and give the pair `role="timer"` and a label | TV screens that move on by themselves (#635, #640). See **Round winner** and **Match end** on `/components` |
| `WinnerLanes` | `winner` (`"a"`, `"b"` or `null` for a draw), `compared` and `beside`, both from `winnerCopy.js`. It only draws | The round winner screen (#635) |
| `TriviaLane` | `answer` (`null` while the question loads, which shows a pale arrow), `direction`, `wrong`, and `snakes`: `{ a, b }`, each `null` or `{ head, tail, state, ticks }`. `state` is `"joined"` (both teammates hold it, with `3 - ticks` apples left), `"alone"` (the tail is a dashed box asking for the teammate) or `"wrong"` (the team waits here after a wrong answer). Put it in an `<ol>` that gives it its height. It only draws | The trivia tie-break (#634). See **TriviaLane** and **Trivia tie-break** on `/components` |
| `ModeTransition` | `modeId`, and the round ID as its React `key` so it plays once per round. Pass it to `ModeIntro` as children, which places it between the rules and the actions | Only `/components` (**Reveal next mode**). In a room the Next mode screen shows the mode instead, and the countdown always has a number in this place. It has no sound |
| `GameBoard` | `columns`, `rows`, `snakes` (`[{ team, heading, body, crashed, looking, torn }]`, where `looking` is the direction the team steers and `torn` means teammates pull apart), `apples`, `box` (`{ x, y }` or `null`), `effects` (`[{ id, kind, team, x, y, outcome? }]`; the board draws apple, scoring, crash and Lucky Box effects. A crash also has `cause` (`wall`, `self`, `rival` or `headOn`), `heading`, the `body` before the crash and `endsRound`. `checkpoint` has the claimed `label`, `five` in Checkpoint Chase has all five `labels`, and `by` (`dash`, `hook` or `reach`) says which ability brought the pickup in), `inputs` (`{ a: [dir, dir], b: [dir, dir] }`), `weather` (`{ wet, wind, night }`), `tickMs`, `label`. Drawn on a canvas, see Game board above | Game board (#28) |
| `LuckyBoxNotice` | `event` (the latest box outcome, with `id`, `outcome`, `team` and `amount` where applicable, and `icon` for an action crate), `box` (the visible crate), `playing`. `LuckyBoxIcon` (`outcome` or `icon`, `team`) is only the badge | Double Snake score area and shared board preview |
| `SoundCues` | `cues`: the same event list as `GameBoard`. Plays each new `id` once. Lucky Box cues use `outcome` and `amount`. Other cues use `kind` as the sound name. | Every TV screen with events |
| `NextModeSound` (in `soundCues.jsx`) | `ballot`: the model's `voteDisplay`. Plays `nextMode` once per `roundId` when it has a `winnerMode`. Render it outside the part of the View that switches screens, or it stays quiet | The TV lobby and the room board |
| `MusicTrack` | `name` (`lobby`, `round`, `trivia`, `results` or nothing), `intensity` (1 in the last 10 seconds), `muted`. One per screen | Every TV screen |
| `SoundToggle` | `muted`, `onToggle` | Every TV screen |

Every component sizes its text from the parent's font size, so the same piece works on the phone and, inside a parent with `font-size: var(--tv-text)`, on the TV.

Replay the round intro on `/components`. The Push/Pull arrows meet with a spark and a short synthesized strike, then recoil to leave room for the first number. To use it on a TV screen, call `prepareSound()` from the start button and provide a new `introKey` during the pre-countdown phase. Keep that key through `"3"`. The animation opens the gap after `--duration-loading` (900ms) and fades out as `"3"` appears. The caller supplies each countdown value on the round's schedule. Omit the key if the screen joins a countdown in progress. Reduced motion skips the decorative intro and its impact cue.

### Controller (phone, landscape)

A player looks at the phone for a second and then back at the TV, so there are only three kinds of screen (#641):

| Kind | Component | Used for |
|---|---|---|
| **Choice** | `ControllerChoice` | Pick a side, vote for a mode, play again, "I'm ready". Whole cards to tap, and one status line under them |
| **Message** | `ControllerMessage` | Next mode, turn your phone, paused, and every room or seat problem. One icon, a heading, a short text and at most one button and one link |
| **Play** | `ControllerHead` and `ControllerActions` | The countdown and the round. The left 54% is the player's own snake, the rest is the actions |

- **The head** has the team's colour and sits flat against the edge of the screen. The pupils look the way the TV reads the stick, so a player sees that it works. They move with `--duration-fast`, and jump with reduced motion.
- **The card you picked** gets your team's colour and a check. Your own chip is first and says "You".
- **The room bar** stays on Choice and Message screens. The Play screen has no bar: **Fullscreen** and **Leave room** sit above the actions.
- **Left-handed** mirrors the whole Play screen.
- See every state in [the pictures](visual-direction/README.md#6-phone-controller) and try them on `/components`.

The "Open the controller" button uses click activation so a touch tap can grant the browser permission to enter fullscreen. During play, the actions start on pointerdown.

Players watch the TV, not their phone. In remote-control party games, on-screen buttons often feel dead: nothing moves, nothing buzzes, and you can't tell whether a press counted. These rules make every press feel like it landed:

1. **Act on press, not on release.** Start the action on `pointerdown`. A `click` only fires when the finger lifts, which feels slow.
2. **Show the press instantly.** The pressed state appears with no transition: the card darkens and what is in it shrinks to `--press-scale` (0.92). Only the release animates back (`--duration-fast`).
3. **Buzz where the phone allows it.** Call `navigator.vibrate()` with `--press-vibration-ms` (20) on each press. It works in Chrome on Android, but **Safari on iPhone has no web vibration at all**. A known workaround toggles a hidden `<input type="checkbox" switch>` to trigger the iPhone's haptic engine, but it is undocumented, only works on some iOS versions and may stop working, so we treat it as a bonus, never something we depend on.
4. **Confirm from the TV.** When the TV has handled the action, the card gets a green ring and "Counted" for a second, and the TV plays the action's sound. A miss gets a red ring and the reason. This is the "it counted" signal on iPhones that can't vibrate.
5. **Show cooldowns.** If an action can't be used again yet, its icon becomes round with a ring that fills up, and the card is dimmed until it's ready. A press during cooldown gives a short "no" buzz and a shake, not silence. The words under the action say how to use it, or why it can't be used right now, never only "unavailable" (#537).
6. **Big zones, not small buttons.** The actions share the space beside the head evenly, and **the whole card is the button**. A card is at least `--controller-button` (72px) high and wide, with `--controller-gap` (16px) between them. Each card has its Material Symbols icon, a name and how to use it. Every mode has two: Dash `rocket_launch`, then Hook `phishing`, or Reach `front_hand` in Checkpoint Chase.
7. **Stick: drag anywhere on the left half.** Where the thumb lands becomes the centre, and the stick is drawn there. The drawing stays inside the head and beside the eyes, but the touch counts from where it landed. The drag direction is the input. With **Direction buttons** on, four buttons take the stick's place, and the held one is `--color-ink`. A dead zone (`--stick-dead-zone`, 12% of the ring) in the middle means "idle", which lets the teammate steer. Releasing the thumb sends idle at once.
8. **Stick and buttons at the same time.** Track each finger by its `pointerId` and use `setPointerCapture`, so a thumb sliding off a zone keeps steering, and a `pointercancel` resets the stick to idle.
9. **Stop the browser from interfering:** `touch-action: none` (no scrolling, zoom or tap delay), `user-select: none`, `-webkit-touch-callout: none`, and block the long-press menu (`contextmenu`).
10. **Keep the screen on and sideways.** Request a screen wake lock during a round. iPhones can't lock the orientation from a web page, so an upright phone shows "Turn your phone sideways" in the team's colour during a round. "I'm ready" works both ways, and turning the phone keeps it.

**Test it on two real phones, one iPhone and one Android,** during the first user test. Ask testers whether they could tell their press counted without looking.

## Icons and images

- **One icon set: Material Symbols Rounded** (filled, weight 500), from Google Fonts. Write `<span class="icon" aria-hidden="true">bolt</span>` and put the meaning in the button's text or `aria-label`. It's listed under Third-party components in the README.
- **Logo:** the push mark (two arrows meeting, orange and blue) next to "PUSH/PULL" in Unbounded 800.
- **No photos.** Game graphics are drawn with CSS or inline SVG from the tokens.

## Tokens

All values are in [`src/styles/tokens.css`](../src/styles/tokens.css). Import it once in the app's root stylesheet. **Rule:** Views use `var(--token)` and never hard-code a colour, font, size, radius, shadow or duration. If a value is missing, add a token there first (and to this file), in its own small PR.

## PR checklist for UI changes

- [ ] Only `var(--token)` values: no hex colours, font names, px font sizes or durations in the View
- [ ] Loading, empty and error states exist and read well
- [ ] Every input has a visible label, every image or icon-only button has a text alternative, and the focus ring shows
- [ ] Text contrast is from the table above (no orange text)
- [ ] Team colour always comes with a name or letter
- [ ] TV view: no text smaller than `--tv-text`, nothing inside the 5% edge
- [ ] Controller: actions fire on `pointerdown`, the pressed state shows instantly, and it works with the stick and a button pressed together
- [ ] Checked on a phone-sized screen (and on a real phone for controller changes)
- [ ] Related controls align in their shared row, and the landing page fits the tested viewport without clipping content
- [ ] Looked at screenshots at phone and TV size, in every state (`node .agents/skills/ui-design/scripts/screenshot.mjs "/route"` takes them)
- [ ] Game events have the picture, sound and buzz from the Game feel table, and nothing flashes more than three times a second

## Sources

- MDN, [Mobile touch controls](https://developer.mozilla.org/en-US/docs/Games/Techniques/Control_mechanisms/Mobile_touch) and [Multi-touch interaction with pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events/Multi-touch_interaction)
- W3C, [Understanding WCAG: Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- The iPhone haptics workaround and its limits: [ios-haptics README](https://unpkg.com/ios-haptics@3.1.1/README.md) and [WebKit bug 285120](https://bugs.webkit.org/show_bug.cgi?id=285120)
- Touch target minimums: Apple's Human Interface Guidelines (44×44 pt) and Material Design (48×48 dp)
