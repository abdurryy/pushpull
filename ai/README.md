# How we used AI in Push/Pull

We used AI to write all of our application code. We decided what to build, played the game together and decided what needed changing. We also used AI to draft this report from an interview with Abdurrahman and examples from our GitHub history.

## Tools and shared setup

Faraz and Aryan used Codex. Casper used Claude Code. Abdurrahman switched between the two depending on which still had time left in its five-hour usage window. We all used the same project instructions and design guide. Cubic automatically reviewed our pull requests.

We asked the agents in [AGENTS.md](AGENTS.md) to follow the Model-View-Presenter structure from the course and write small functions that we could explain to a teacher. Our [five shared skills](.agents/skills/) gave more specific instructions for UI design, game effects, audio, application logic and user testing. They included scripts for taking screenshots, capturing animation frames and checking sounds.

This folder contains copies of our shared setup, including the [Claude settings](.claude/settings.json), [Codex settings](.codex/config.toml) and [Cubic review rules](cubic.yaml). The originals remain in use at the repository root. The course requires this disclosure, so we made an exception here to our earlier rule against mentioning AI in project documentation.

## What we did ourselves

We wanted the feeling of playing Ludo with friends around a table. We wanted people to laugh, shout at each other and blame a teammate when something went wrong. We brainstormed together until we settled on the idea of sharing control of a snake. Then we used Claude to explore ways to build on it.

We divided up the work, organised playtests and watched people play. We chose which feedback to act on. For example, players said Double Snake felt too fast. We decided to slow it down and stop the weather from changing its speed.

## From feedback to code

Our GitHub issues doubled as prompts. Usually our lead or whoever had collected the feedback worked with AI to turn it into issues. For the [speed change](https://github.com/abdurryy/pushpull/issues/547), the issue identified the game files, explained why rain made the snake move two squares at once and suggested comparing clear and rainy rounds.

The person assigned to an issue could start a fresh session, give the agent the issue number and add any extra instructions. We used AI to implement changes and debug problems. Every couple of days, when we could, we played together on physical devices and opened new issues based on what we found.

## How we checked the results

We used unit tests, build checks, browser tests and Firebase emulators. Most of the code used concepts from our course. When something was hard to follow, we asked the agent to explain how it worked.

One mistake was assuming the host would always use a large TV. On a laptop-sized window, part of the sign-in button disappeared. We opened [an issue](https://github.com/abdurryy/pushpull/issues/528). The [fix](https://github.com/abdurryy/pushpull/pull/530) reduced sideways overflow from 40 pixels to zero at 1024 × 700 and was checked at two larger sizes.

## What we learned

We got better results when we started each issue in a new session and gave the agent enough detail to test its work. Asking it to take and inspect screenshots helped it catch layout problems before we had to point them out.

Next time we would keep a `prompts.md` file with each prompt and who used it. Our issues captured the main tasks, but we would have liked to look up the follow-up instructions too.
