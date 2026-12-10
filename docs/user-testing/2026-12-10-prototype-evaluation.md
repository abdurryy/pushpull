# Prototype evaluation: voting, scoreboard and podium, 2026-12-10

- **Version:** clickable HTML prototype ([prototype/](prototype/index.html), version 1 tested, version 2 after the changes), screens not yet built in the app
- **Screens tested:** 1. vote for the next game (TV + phone), 2. scoreboard between rounds (TV + phone ready), 3. final podium and rematch (TV + phone)
- **Testers:** 3 people from the target group (young adults who play party games with friends). No full names.
- **Tested by:** Casper Waller
- **Total time:** 40 min (12 + 15 + 13, each session listed below)

## Why we tested this

These screens are not built yet. We test the design first so the fixes go into the design, not the code (prototype stage, grading criteria: usability).

## How we ran it

1. The laptop shows the TV screens (press Play on "1. TV"). The tester holds a phone with the phone screens open.
2. Short intro (2 min, script below). We don't explain the screens.
3. The tester does the tasks while thinking aloud. We take notes and don't help unless they're stuck for more than a minute.
4. Questions at the end (5 min).

### Intro script (read aloud)

> "Thanks for helping! This is a party game for four friends: the TV shows the game, and everyone's phone is a controller. You play in teams of two, and both teammates steer the same snake. What you'll see is a draft of the screens between rounds, so it's not finished and nothing you do can be wrong. We're testing the design, not you. Please say what you're thinking out loud. Is it OK if I take notes? I won't write your name."

### Tasks

| # | Task (say this) | Screen | Success looks like |
|---|---|---|---|
| 1 | "A round just ended. Pick the game you want to play next." | 1. Phone: vote | Taps a game without help |
| 2 | "Look at the TV. Which game is winning the vote, and who hasn't voted yet?" | 1. TV | Says "Orchard Sprint" and "Kim" |
| 3 | "You changed your mind. Vote for another game." | 1. Phone: vote | Taps another card |
| 4 | "Look at the TV. Who's winning the match, and how close are they to winning?" | 2. TV scoreboard | Says Team A and understands "match point" |
| 5 | "What game is next, and what do you do now to start it?" | 2. TV + Phone ready | Finds "Up next" and taps "I'm ready" |
| 6 | "The match is over. Who won, and what can you do now?" | 3. TV podium | Reads the winner and finds "Play again?" |
| 7 | "Play again, but with a different partner." | 3. Phone rematch | Taps "Shuffle teams" |

### Questions at the end

1. What was the most confusing moment?
2. On the TV, what did you look at first? Was anything hard to read from far away?
3. Did you always know whether your tap had counted? How did you know?
4. What would you want to see between rounds that isn't there?
5. If you could change one thing, what would it be?

---

## Sessions

### Tester 1: brother of a team member, 21, plays party games with friends

- **Date and length:** 2026-12-10, about 12 min
- **Tasks:** managed all 7 without help. Slight hesitation on task 2 (who hasn't voted yet) because the text was small.

| Task | What happened | Quote (from facilitator notes) | Severity (1 small to 3 blocks the task) |
|---|---|---|---|
| 1. Pick the next game | Picked Hot Apple straight away. Noticed the card changed colour (shaded) and understood the vote counted. | - | - |
| 2. Which game is winning, who hasn't voted | Answered "Orchard Sprint, it has 2 votes" quickly. Found that Kim hadn't voted, but hesitated: the "Waiting for Kim to vote" line was hard to read. | "The text might be too small." | 1 |
| 3. Change your vote | Tapped another card without hesitating. | "You can just pick between these, that makes sense." | - |
| 4. Who's winning the match, how close | Answered "Team A, 2 rounds, match point, so they only need 1 more." Understood "match point". | - | - |
| 5. What's next, how to start it | Found "Closing Walls" and pressed "I'm ready". Understood that it marks them as ready. | - | - |
| 6. Who won, what can you do now | Read "Alex and Robin, Team A" and found all three options: rematch, shuffle teams, leave. | - | - |
| 7. Play again with a different partner | Pressed "Shuffle teams" straight away. | "That makes sense." | - |

**Answers to the questions:**
1. Most confusing moment: the scoreboard (screen 2). "A bit too much to take in", "too many components", "a bit messy".
2. Looked at first / hard to read: the small "Waiting for Kim to vote" line on the vote screen was hard to read. Nothing else.
3. Knew the tap counted: yes, always. The colour change on the vote and rematch cards ("it gets shaded, you know it's been pressed").
4. Missing between rounds: no idea ("I don't know").
5. One thing to change: "a little less information on the second screen".

**Their own ideas:**
- Show less on the scoreboard between rounds.
- When everyone is waiting for one last player to vote, "something should happen" so that player notices. (Not specific about what. Added from the facilitator's memory after the session, not written down during it.)

### Tester 2: brother of another team member, 19, plays party games often

- **Date and length:** 2026-12-10, 15 min
- **Tasks:** managed all 7 without help. Notes below are the facilitator's summary of what the tester said, not word-for-word quotes.

| Screen | What happened / what they said | Severity (1 small to 3 blocks the task) |
|---|---|---|
| 1. Vote (TV + phone) | Passed all tasks. The text at the bottom of the TV ("Waiting for Kim to vote") was unclear and small. | 1 |
| 2. Scoreboard + ready | Everything was clear. The ready row on the TV doesn't look like a ready status: it looks more like search filter buttons. It should use green, to match the green "Ready ✓" button on the phone. | 1 |
| 3. Podium + rematch | The "Play again?" box: unclear that the numbers are people voting. "Rematch 2, Shuffle 1" just looks like numbers on the options. "Waiting" looks like a choice, not like someone who is still deciding. Suggested icons on each option to show who picked what. | 2 |

**Answers to the questions:**
1. Most confusing moment: the voting, both "Waiting for Kim" on screen 1 and the Rematch / Shuffle / Waiting tally on screen 3. The visual part, not the interaction.
2. Hard to read / too much: "Waiting for Kim" (screen 1). Screen 2 has a bit too much information, maybe it needs a better title. Nothing on screen 3.
3. Knew the tap counted: yes, always. The colour changed and the card got marked. Idea: on screens 1 and 3, the chosen card should turn your team's colour instead of dark.
4. Missing between rounds: nothing, "it's good the way it is".
5. One thing to change: the voting display. "Maybe add some dynamic design."

**Their own ideas:**
- Show who voted for what with player icons on each option (screen 3, and the vote in general).
- Green on the TV ready row, matching the phone.
- Chosen card in your team's colour.
- More dynamic (moving) voting design.

### Tester 3: brother of a third team member, 27, plays party games sometimes

- **Date and length:** 2026-12-10, 13 min
- **Tasks:** managed 6 of 7 alone. Needed help on task 2 (who hasn't voted yet). Unsure on task 4 that a team needs 3 rounds to win, but answered it. Notes below are the facilitator's summary, not word-for-word quotes.

| Task | What happened | Severity (1 small to 3 blocks the task) |
|---|---|---|
| 1. Pick the next game | Passed. | - |
| 2. Which game is winning, who hasn't voted | **Needed help** to find who hadn't voted. | 3 |
| 3. Change your vote | Passed. | - |
| 4. Who's winning the match, how close | Passed, but it was a little unclear that a team needs 3 rounds to win. | 1 |
| 5. What's next, how to start it | Passed. | - |
| 6. Who won, what can you do now | Passed. | - |
| 7. Play again with a different partner | Passed. | - |

**Answers to the questions:**
1. Most confusing moment: too much information on screen 2. Make it clearer that a team needs 3 rounds to win. "Moment of the round" should be a moment of the whole game, not one for every round.
2. Looked at first: on screen 2 the black "Up next" card, on screen 3 the podium bars with the teams' points. "First team to 3 rounds wins" was hard to read and needs more highlighting.
3. Knew the tap counted: yes, always, the colours changed.
4. Missing between rounds: nothing.
5. One thing to change: "Play again" should have a bigger impact on the screen than the awards.

**Their own ideas:**
- Show the "moment" once per game (on the podium), not after every round.
- Highlight the win condition (first to 3).
- Make "Play again" bigger than the awards on the podium.

---

## Findings and what we changed

| # | Finding (testers) | Change to the design | Before and after | Issue |
|---|---|---|---|---|
| 1 | **Hard to see who has voted** on the TV. "Waiting for Kim to vote" too small and unclear (testers 1, 2). Tester 3 needed help to find who hadn't voted. Tester 1: "something should happen" when everyone waits for one player. | **"Still voting" row of avatars** (creative change 1). Every player has an avatar. Voters' avatars sit in the card they picked; the rest stay in a "Still voting" row at the bottom. The last one left wiggles. | [TV vote](#tv-vote) | [#306](https://github.com/abdurryy/pushpull/issues/306) |
| 2 | **Scoreboard has too much information** (testers 1, 2, 3): "too many components", "messy", "too much info". Unclear that a team needs 3 rounds to win; "First team to 3 rounds wins" hard to read (tester 3). | **Race to 3** (creative change 2). Each team gets three circles that fill as it wins rounds, with "1 more to win" / "3 to win" and "First to 3 wins" in the middle. Removed the "Rounds so far" list and moved "Moment of the round" to the podium as "Moment of the match" (tester 3's idea). Left: who won, the race, up next, who's ready. | [TV scoreboard](#tv-scoreboard) | [#307](https://github.com/abdurryy/pushpull/issues/307) |
| 3 | **Podium "Play again?" tally unclear**: the numbers didn't read as players' votes, and "Waiting" looked like a fourth choice (tester 2; the team noticed it too). | Same avatar system as finding 1: each option shows the avatars of the players who picked it, and "Still deciding: Kim" (wiggling) replaces "Waiting 1". | [TV podium](#tv-podium) | [#308](https://github.com/abdurryy/pushpull/issues/308) |
| 4 | **"Play again" weaker than the awards** on the podium, though it's the next step (tester 3). | "Play again?" is now the biggest element on the right. Awards are a small list below (two awards instead of three). | [TV podium](#tv-podium) | [#308](https://github.com/abdurryy/pushpull/issues/308) |
| 5 | **TV ready row looked like filter buttons**, not a ready status; should be green like the phone's Ready button (tester 2). | Ready players are green with a ✓, the same green as the phone's "Ready ✓". Sam (not ready) stays beige with "…". The row has its own "Ready? 3 of 4" box. | [TV scoreboard](#tv-scoreboard) | [#307](https://github.com/abdurryy/pushpull/issues/307) |
| 6 | Tester idea: the chosen card on the phone should be **your team's colour** instead of dark (tester 2). | Your chosen card turns your team's colour (orange for Team A) and shows a "You" avatar. Other players' avatars also show on the cards, matching the TV. Done on the vote and rematch screens. | [Phone vote](#phone-vote), [phone rematch](#phone-rematch) | [#306](https://github.com/abdurryy/pushpull/issues/306), [#308](https://github.com/abdurryy/pushpull/issues/308) |
| 7 | Works well: tap feedback (colour change) was always understood (testers 1, 2, 3). | Kept. | | |

## Before and after

Version 1 is what the testers saw. Version 2 is the prototype after the changes, in [prototype/](prototype/index.html).

### TV vote

Finding 1.

**Before**

![Before: TV vote screen with a small "Waiting for Kim to vote" line at the bottom](img/before-tv-vote.jpg)

**After**

![After: TV vote screen with avatars in the cards players picked and a "Still voting" row](img/after-tv-vote.png)

### TV scoreboard

Findings 2 and 5.

**Before**

![Before: TV scoreboard with a rounds list, the moment of the round and a ready row](img/before-tv-scoreboard.jpg)

**After**

![After: TV scoreboard with three circles per team for the race to 3 and a green ready row](img/after-tv-scoreboard.png)

### TV podium

Findings 3 and 4.

**Before**

![Before: TV podium with a "Play again?" tally of numbers and three awards](img/before-tv-podium.jpg)

**After**

![After: TV podium with a large "Play again?" box showing avatars on each option](img/after-tv-podium.png)

### Phone vote

Finding 6.

**Before**

![Before: phone vote screen where the chosen card turns dark](img/before-phone-vote.jpg)

**After**

![After: phone vote screen where the chosen card turns the team's colour with a "You" avatar](img/after-phone-vote.png)

### Phone rematch

Finding 6.

**Before**

![Before: phone rematch screen where the chosen option turns dark](img/before-phone-rematch.jpg)

**After**

![After: phone rematch screen where the chosen option turns the team's colour with avatars](img/after-phone-rematch.png)

### Phone ready

Not changed (see below).

![Phone ready screen after tapping ready, with a green "Ready ✓" button, as tested](img/before-phone-ready.jpg)

### Creative changes

1. **Avatars instead of a "waiting for" sentence (findings 1 and 3).** All three testers struggled to see who had voted; one needed help. The obvious fix was bigger text. We saw the real problem was *seeing who is missing*, from the sofa, without reading. So players became avatars that move into the option they pick, and whoever hasn't chosen stays visible in a "Still voting" row. The last one wiggles, which answers tester 1's "something should happen". One system now works on both the vote and the rematch, so players learn it once. (Idea: Casper.)
2. **A "race to 3" instead of a busier scoreboard (finding 2).** All three testers found the scoreboard too full, and tester 3 didn't see that 3 rounds win. Instead of only removing boxes, we turned the goal into a picture: three circles per team that fill up, like lives or a tennis scoreboard. You see "2 of 3" at a glance. That let us remove the round list, and the "moment" moved to the end of the match, where tester 3 wanted it.

### What we chose not to change, and why

- **The empty mode previews** on the vote screen. No tester mentioned them. They will show real game clips once the modes exist (issue [#243](https://github.com/abdurryy/pushpull/issues/243)).
- **The phone "ready" screen.** All testers understood it; only its TV counterpart changed.
- **Phone buzz for the last voter.** Kept to the wiggle on the TV for now. The app can already vibrate phones, so we may add it when the vote is built.
