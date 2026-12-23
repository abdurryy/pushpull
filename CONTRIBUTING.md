# How we work

Short rules so four people can work in one repo without stepping on each other. Most of them come straight from the course ([project advice](docs/course/project/project-advice.md), [project submission](docs/course/deliverables/03-project-submission.md)).

## Every time you start working

```sh
git pull
npm install      # only if package.json changed
```

## One-time setup for the agent check scripts

The skills' check scripts drive a real browser: the ui-design screenshots, the game-feel frame captures and the game-audio sound measurements (in `.agents/skills/*/scripts/`). Playwright comes with `npm install`. Its Chromium is a separate download, once per computer:

```sh
npx playwright install chromium
```

- Playwright is a dev dependency at an exact version, so it isn't part of the app or the build, and everyone uses the same browser build. When `package.json` changes its version, run the command above again.
- The scripts also need the dev server: keep `npm run dev` running in its own terminal while they run.
- If your coding agent asks for permission to use the network for these commands, allow it.

### Capture commands

| Command | What it saves |
|---|---|
| `npm run shots -- "/tv"` | Screenshots of one or more routes at small phone, phone, phone sideways, laptop and TV size |
| `npm run shots:controller` | The controller after "Enter controller", with the stick and buttons showing |
| `npm run frames -- "/components" --click="Team A eats" --selector=".gallery-board"` | Frames of an effect over time, plus one with reduced motion |
| `npm run frames:crash` | Frames of the crash on the gallery board |
| `npm run sounds` | Every sound effect and music track as a WAV file, with loudness warnings |
| `npm run gifs` | The looping gameplay GIF of every mode, into `public/modes/` (needs `npm run dev`). Add a mode ID for one clip, and `--trace` to print the board each tick instead ([how](docs/visual-direction/gifs/README.md)) |
| `npm run perf` | Frame timing of five modes in busy rounds and handoffs on the production build. Add `--throttle 4` for a slow CPU, `--reduced-motion`, or `--rematches 5` for memory ([results](docs/visual-direction/performance.md)) |

- `--sizes=laptop,tv` takes only the sizes you name (`phone-small`, `phone`, `phone-sideways`, `laptop`, `tv`). Pick the ones the screen is used at: every picture costs your agent tokens to read.
- `--click="Button text"` presses a button before the picture. Repeat it to press several, in order.
- `--name=<folder>` saves the run in its own folder. Without it, screenshots go in a folder named after the route and frames in one named after the button. Each run prints where its files are (the system temp folder, under `pushpull-screenshots`, `pushpull-frames` or `pushpull-audio`).
- In Git Bash, a route like `"/tv"` turns into a Windows path before the script sees it. Start the command with `MSYS_NO_PATHCONV=1`, or use PowerShell.

### Public route smoke test

CI / Build runs `npm run test:routes` for every pull request. After installing Playwright's Chromium, use the same command locally. It starts a Vite server and a fresh browser, opens the homepage, keyboard demo, component gallery, phone sign-in and signed-out profile, and starts a demo round. The command prints each route as it checks it and exits with an error if a check fails.

The test runs without Firebase credentials or emulators. It leaves the demo's optional weather field blank and keeps browser requests on the local server.

### Room rules regression

Install the app dependencies and make sure Java is available. Run both room database checks in a fresh local emulator:

```sh
npx firebase-tools emulators:exec --project demo-pushpull --only database "npm run test:room:rules"
```

With the Realtime Database emulator already running on port 9000, use `npm run test:room:rules` to rerun the checks against the same instance. They cover joins, full rooms, own-seat input, denied writes to other seats, reconnects and host-only phases in the room test suite. Shared match phases will get their own cases as their rules land.

### Four-player room smoke test

After `npm install` and `npx playwright install chromium`, start the local Firebase emulators in one terminal. The Realtime Database emulator needs Java.

```sh
npx firebase-tools emulators:start --project demo-pushpull --only auth,database
```

In another terminal, run `npm run test:room`. It starts its own local Vite server, uses the Auth emulator's Google accounts, and opens one TV session and four phone-sized sessions in headless Chromium. It checks when the board unlocks, what the TV shows when phone inputs cancel, and whether a win adds one point and carries it into the next round. With the stick and Dash held together, it verifies that both controls clear after touch release, cancellation, rotation, simulated tab backgrounding, and a disconnect. After reconnect, the original touch stays idle and a fresh touch steers again. The timing samples run from sending a touch move in Playwright to observing the direction in the TV's room model on the same computer. Rerun against the same emulators to test a fresh room.

#### Mode regression scenarios (#244)

Use the same local Auth and Database emulators as above. The original smoke test, input timing and operator room commands also remain available.

```sh
npm run test:room -- --list-modes
npm run test:room -- --mode all --seed 42
npm run test:room -- --mode double-snake --seed 42
npm run test:room -- --mode wraparound --seed 42
```

The runner reads the game catalogue and reports registered modes with no scenario. A missing scenario makes an `all` run fail after trying the scenarios it has. Add `--include-pilots` to list or run with opt-in modes included. A particular opt-in mode can also be named directly. The seed sets the random sequence on the test TV; the room code, player accounts and network timing vary between runs.

All seven released modes exercise their actions through the browser controllers, including a rejected or expired call. Switcheroo also checks a voted handoff to Double Snake with the same seats, score and fresh controls. Checkpoint Chase checks a tied timeout with a simulated trivia outage and keeps the existing match score. The seeded Orchard Sprint crate pilot spends and refills a charge.

Keep the emulators running and run the released suite twice. Run the pilot on its own or append `--include-pilots` to an all-mode run.

```sh
npm run test:room -- --mode all --seed 42
npm run test:room -- --mode all --seed 42
npm run test:room -- --mode orchard-sprint-crates --seed 42
```

A failure prints its mode, seed and failing step, followed by a temporary folder with the TV and seated controllers' screenshots and Playwright traces. Rerun a scenario using its reported mode and seed and open the relevant trace with `npx playwright show-trace <path-to-zip>`.

#### Check input on a physical phone

1. Note the build, phone model, OS, browser and connection. Start a four-player room on the TV. Pick one phone to test and ask its teammate to leave their stick idle.
2. Record the test phone and TV together in one video. On a clear part of the board, drag the stick and press Dash with the other thumb. Repeat at least five times. Note the frame where the thumb crosses the stick's dead zone and the first frame where the direction marker appears on the TV. To verify an accepted Dash, have both teammates hold the same direction. Divide the frame difference by the recording frame rate to get seconds. Record the typical and slowest observed delays with the device and connection.
3. Hold the stick and Dash together, then repeat with each interruption in turn. Release both fingers, rotate to portrait, switch away from the tab, and disconnect the phone from the network. After each case, check that the TV no longer uses the old direction and that neither control is shown as held. After reconnect, try a fresh press and confirm that it reaches the board.
4. Repeat with a weaker connection if one is available, such as mobile data with poor reception. Record the exact steps, observed behavior and recovery for any delay or stuck input on [#95](https://github.com/abdurryy/pushpull/issues/95).

#### Drive the phones for a TV room you host

For an emulator playtest, start the emulators as above. Set `VITE_USE_FIREBASE_EMULATORS=true` in the shell that runs `npm run dev`, then open `/room` in your own browser. Sign in with a mock account, create an empty room, and copy its code into the command below. The runner serves its own copy of the app against the same emulators. Add `--headed` to show the four phone windows.

```sh
npm run test:room -- --room YOUR_CODE
```

For a hosted playtest, use an HTTPS pull-request preview whose hostname is in Firebase Authentication's authorized domains. Open `/room` on that preview and create an empty room. Set aside four distinct Google test accounts for Ada, Max, Bo and Kim, and use a separate account for the TV. Install Google Chrome for this mode.

```sh
npm run test:room -- --room YOUR_CODE --preview-url https://YOUR_PREVIEW.web.app
```

The hosted run opens visible Chrome windows so you can sign in manually. In each fresh window, choose **Continue with Google**, sign in with the designated test account, then return to the terminal and press Enter. Have any second-factor prompts ready. The runner keeps each phone in its own disposable browser context.

When all four phones are ready, choose **Open game board** and **Start round** on your TV, then press Enter in the terminal. Watch both teams cancel opposite inputs, return to idle, and then move briefly with matching inputs. Once the sticks are idle again, Ada taps Dash, Max taps Ping, Bo taps Shed, and Kim taps Hold up. Each action counts once another phone receives it from Firebase. The terminal logs each player's team, action and elapsed time. It then asks whether the round was still running on the TV after the taps. Type `y` to pass, or `n` if the round ended, which fails the run.

Press Ctrl+C to stop a run early. The runner releases the sticks and uses **Leave room** on the test phones so you can reuse the seats. If a phone cannot confirm that it left, the runner reports the cleanup failure. On failures after playtest recording begins, the terminal prints a temporary folder containing per-phone PNGs and Playwright trace ZIPs. Open a trace locally with `npx playwright show-trace <path-to-zip>`. Recording starts after sign-in. Keep the files private because they can contain room and session data.

#### Measure steering through the game tick

With the emulators running, use `npm run test:room -- --input-timing`. The run starts a four-player room. It prints the estimated time from the touch move to the first board frame, split into phone to TV receipt, receipt to game tick, and tick to frame, with typical and worst values. It also turns Team A with two presses 80 ms apart. Results are in [docs/input-lag.md](docs/input-lag.md). All browser sessions run on the same computer. The run also checks opposing directions, release, cancellation, rotation, backgrounding and reconnect. Record device and network details when repeating the checks with physical phones for [#95](https://github.com/abdurryy/pushpull/issues/95) and [#208](https://github.com/abdurryy/pushpull/issues/208).

### Run scripted players from the app

Keep an empty TV room open at `/room`. In a second tab on the same site, open `/test-suite` while signed in with the TV host's account. Paste the room code and choose **Run test**. The TV opens the board and starts the round. Watch both teams cancel their inputs, move together, then finish with a Team B win at 0–1. The panel shows the result and releases the test seats. **Stop test** also releases them and keeps the room open.

For local testing, start the Auth and Realtime Database emulators and run Vite with `VITE_USE_FIREBASE_EMULATORS=true`. In the Emulator UI, set `roomTesters/<host-auth-uid>` to the boolean `true` in the Realtime Database. Use the mock TV account's UID from the Authentication tab. Run the rules check with `node test/roomTestSuite.emulator.mjs` while the emulators are running.

For a deployed build, the matching `database.rules.json` goes live when its pull request merges (see [Deploying](#deploying)). A Firebase administrator can grant or revoke access by setting or removing the same boolean entry for a teammate's Auth UID in the deployed database. The browser cannot grant access, and even a tester can only operate their own empty rooms.

## Git and pull requests

`main` is protected (see [Repo setup](#repo-setup-once-by-the-repo-owner)). You can't push to it directly, force-push it or delete it. Every change follows the same path: **issue → branch → pull request → review → auto-merge.**

1. **Open an issue** for the task: what to do and when it's done. Use the issue template, fill in its Priority, Target date, View/presenter and Difficulty, and set a milestone and the applicable area label. Verify the values on the project board. If the workflow failed, run **Project board fields** from the Actions tab with the issue number, or run `node .github/scripts/fillProjectFields.mjs <issue-number>` with an authenticated GitHub CLI that can edit the project. Check the saved fields before starting the branch.
2. **Create a branch from `main`** that starts with the issue number: `feature/<issue>-<thing>`, `fix/<issue>-<thing>` or `docs/<issue>-<thing>`, e.g. `feature/12-search-view`.
3. **Push the branch** (`git push -u origin <branch>`), then **open a pull request into `main`** and write `Closes #<issue>` in the description (the PR template has the line). The issue then closes when the PR merges. Keep PRs small: they get reviewed faster.
4. **Turn on auto-merge** right away: the "Enable auto-merge" button on the PR, or `gh pr merge <pr> --auto --merge`.
5. **The review app reviews ready PRs and new commits automatically.** Drafts wait until they are ready for review.
6. **GitHub auto-merges** when Build passes, the PR has one approval, and no blocking change request is active. A new push dismisses stale approvals.
7. **The review app can supply the approval.** It withholds approval for open P0 or P1 findings. A teammate can approve after checking that those findings have been addressed.

Fix P0 and P1 findings on your branch and push for a fresh review. P2 and P3 findings can stay open. If you disagree with a finding, explain why in its thread and let the team decide. Apply fixes yourself on the branch.

Commits:

- **Commit your own code with your own git identity** (your KTH email). The course checks that everyone commits in reasonable proportion, and your individual reflection asks which code you wrote.
- Commit messages are short and imperative: `Add search view`, `Fix crash when API returns empty list`.
- Build checks the PR's commit messages, title and description for disallowed attribution. Use the Build log to find the offending line. Edit the PR text on GitHub, amend the last commit with `git commit --amend`, or use `git rebase --exec` to amend an earlier commit by subject. If you already pushed the commits, create a new branch before rewriting, then push it normally and open a replacement PR.
- Never commit `node_modules/`, `dist/`, `.env*` or API keys. `.gitignore` already covers these.

## Writing issues and pull requests

The linked issue is the spec for the pull request. Fill in every required section of `.github/ISSUE_TEMPLATE/task.md`:

- **Priority:** `P0` (blocks other work), `P1` (needed for the next milestone) or `P2` (if there's time).
- **Target date:** `YYYY-MM-DD`, or empty to use the milestone's due date.
- **View/presenter:** the pair it touches (`lobbyPresenter / lobbyView`), or `none: model` / `none: persistence`.
- **Difficulty** and **Files to touch:** see the template's comments.
- Also set a **milestone** (`--milestone "Mid-project review"` or `"Final submission"`) and the applicable **area label** (`--label "area: controller"` etc.).
- **Brief:** one or two sentences on what changes and why.
- **Description:** what exists today, what's missing, which screen or flow it touches. Link mock-ups, `docs/course/` pages and related issues.
- **Approach:** the MVP layer of each part and the files you expect to touch: the model action, the presenter's props and events, the view with its loading, empty and error states, and any API call or saved data.
- **Acceptance criteria:** checkable statements (`- [ ]`), including the states a View must handle and accessibility where it applies (labels, `alt`, real buttons).
- **How to test:** numbered steps someone can follow, covering the loading, empty and error cases.
- **Out of scope:** what this issue won't do, so the PR stays small.
- **Steps** (optional). List the planned commits as a numbered checklist. When those layers apply, order them model, test, presenter, view, CSS, then docs. Each step is one commit that builds and passes `npm test`. Follow the checklist in order and tick each step after you verify it.

When opening a new issue on someone's behalf, ask whether they want it assigned to them unless they already gave an assignment preference. Leave the issue unassigned if they decline or have yet to reply.

With the CLI: `gh issue create --title "<what>" --body-file <brief.md>`. If an existing issue is thin, fill in the missing sections before you start. If a task is too big for one small PR, split it into several issues and link them.

**The pull request:** fill in `.github/pull_request_template.md`: `Closes #<issue>`, what changed per layer, each acceptance criterion with how it's met, the test steps you actually ran with what you saw, and the Visual work block. Don't tick a criterion you didn't verify. Say what's left instead.

**P2 and P3 findings.** Fix them only if it's a one-line change in files you already touch. Don't open follow-up commits just to please a nitpick.

## Who owns what

Split the work by **presenter/view pairs**. Then people work on different files and git conflicts are rare.

- Each pair, plus the API module, persistence and auth, has **one owner** (see the Team table in [README.md](README.md)).
- The **model has one owner**. Ask them before changing the model's data or methods, and tell everyone to pull afterwards.
- Want to change someone else's file? Tell them first, or open a PR and tag them.

## Code rules (from the course grading)

Full list: [keeping your presenter simple](docs/course/project/keeping-presenter-simple.md).

- **Presenters** connect model and view. No fetch, no persistence, no CSS or HTML beyond one wrapping `<div>`/`<>`, and no component state.
- **Views** only render props and fire custom events (`onSearchClick`, …). All JSX and CSS live here.
- **The model** holds the data *and* the logic. If a presenter's event handler calls more than one model method, that should be one model method.
- **Persistence** happens in model side effects, never in presenters.
- **Follow [docs/design.md](docs/design.md).** Style with the tokens in `src/styles/tokens.css` (`var(--token)`), never hard-coded colours, fonts or sizes. Run its PR checklist before opening a PR that touches UI. Every data View needs loading, empty and error states, inputs need labels, and images need `alt`.
- **Keep code simple enough to explain.** Teachers question individuals about the code, so prefer clear, boring code over clever code.
- **DRY**, meaningful names, consistent formatting. `.editorconfig` sets 2-space indent and LF line endings.
- Code copied from the lab gets a comment saying so.

## AI tools

The course allows GenAI for code, **but you must understand everything you commit.** AI agents read [AGENTS.md](AGENTS.md) for the project rules.

Agents also have **skills**: step-by-step guides with checks and scripts in [.agents/skills/](.agents/skills/). AGENTS.md tells every agent to read the matching one first, and you can also name one in your prompt ("use the game-audio skill"):

- **ui-design:** any screen or CSS. Brief first, design.md rules, then screenshots it must look at.
- **game-feel:** effects for game events. It captures an animation frame by frame so the agent can see it.
- **game-audio:** sound effects and music. It measures every sound, and asks a person to listen.
- **mvp-feature:** model, presenter, API and persistence work, with checks for the graded MVP rules.
- **user-testing:** planning and writing up user tests, plus the writing rules for school text.

### Agent models and usage

The repo sets cheaper defaults so we don't run out of usage. Your personal settings still win.

- **Claude Code** starts on `opusplan` (`.claude/settings.json`): Opus while planning, Sonnet while writing code. Override it for yourself in `.claude/settings.local.json` (ignored by git).
- **Codex** uses medium reasoning (`.codex/config.toml`). If your Codex version doesn't read project config, put `model_reasoning_effort = "medium"` in `~/.codex/config.toml`.
- **Step up only for hard issues** (`Difficulty: hard` in the issue): `/model opus` in Claude Code, or high reasoning in Codex. Switch back when the issue is done.
- **One issue per session.** Start a fresh session (or `/clear`) for each issue. A long chat costs more on every message and gives worse answers.
- If a cheap run comes out weak, step up and redo that part rather than running everything on the strongest model.

When you let an agent commit, push, open PRs or merge for you:

- It commits with **your** git identity.
- **No co-author lines for AI tools**, and no "Generated with/Made with <tool>" lines in commits, PR titles, PR descriptions or comments. Check before you push and remove them.
- **Never add an AI tool or bot account as a collaborator.**

## CI

Every pull request runs the **CI / Build** check ([.github/workflows/ci.yml](.github/workflows/ci.yml)). It installs dependencies, runs lint when configured, runs the model unit tests, builds the app and checks that `vite.config.js` keeps `minify: false`. Run `npm test` locally to check the model with Node.js. The unit tests run without Firebase or a browser. If a check fails, open its log on the PR, fix it on your branch and push.

The same PR job runs the room and profile regression tests against local Auth and Realtime Database emulators for the `demo-pushpull` project. With app dependencies and Java 25 installed, reproduce that check locally:

```sh
npx --yes firebase-tools@15.37.0 emulators:exec --project demo-pushpull --only auth,database "npm run test:room:rules && node test/profileSync.emulator.mjs"
```

## Deploying

The Firebase Hosting workflow builds and publishes the app on every push to `main`. Pull requests from branches in this repository get a temporary preview link in a comment. The production site is linked in README. Preview links can be used to try the UI, and Google sign-in on a preview requires that its hostname be added to Firebase Authentication's authorized domains.

On `main`, the workflow runs `npm test` before it builds and deploys. If a test fails, the live rules and site stay as they were: open the Firebase Hosting run, fix the failing test or code in a new pull request, and the next push to `main` deploys again.

The same push also deploys `database.rules.json` to the live Realtime Database, before it publishes the site, so new rules are in place before the code that needs them. Nobody needs to run `firebase deploy --only database` by hand any more. If the rules deploy fails, the site isn't published either: fix the rules or the credentials and re-run the workflow. Pull request previews never change the live rules, so a rules change only takes effect after merge. The step uses the `FIREBASE_HOSTING_SERVICE_ACCOUNT` secret, whose service account needs the **Firebase Realtime Database Admin** role in Google Cloud IAM.

Deploy early and often (the course suggests Firebase Hosting). Don't deploy minified code: keep `minify: false` in `vite.config.js`.

For a failed preview or a live release that needs recovery, follow the [deployment recovery runbook](docs/deployment-recovery.md).

## User testing

Every time you test with users (paper mock-up or deployed app), add a file in [docs/user-testing/](docs/user-testing/README.md). The final submission requires it.

## Adding course material

When someone provides saved Canvas pages (`.mhtml`/`.html`), convert each one to clean Markdown:

1. **Folder and name:** project pages go in `docs/course/project/<topic>.md`. Project assignments go in `docs/course/deliverables/NN-name.md`, numbered by due date. Use lowercase kebab-case and drop the Canvas course-name suffix.
2. **Content:** keep only the page body (no Canvas menus or buttons). Start with YAML frontmatter: `title`, `type` (page/assignment), `source` (Canvas URL), `saved` (date), `tags`, a one-line `summary`, and for assignments `due` (Stockholm time), `grading` and `submission`. Turn links to pages already in `docs/course/` into relative links. Canvas is the authority: `source:` is the original page and `saved:` the snapshot date.
3. **Update `docs/INDEX.md`:** add a row, update the deadlines for assignments, and remove the page from Gaps if it was listed.
4. Keep raw `.mhtml`/`.html`/`.pdf` files out of the repo.

## Repo setup (once, by the repo owner)

Use a **GitHub.com** repo. The course accepts a public GitHub repo that the TAs can access.

1. **Connect the review app** to this repo from its GitHub installation page and verify the workspace can submit live approvals. The app reads [the repository review settings](cubic.yaml) from the default branch.
2. **Protect `main`:** in the repo go to Settings → Rules → Rulesets → New ruleset → **Import a ruleset**, and pick [.github/rulesets/protect-main.json](.github/rulesets/protect-main.json). It sets:
   - no deletion and no force-push
   - PRs required, with one approval and stale approvals dismissed on new commits
   - open review threads can remain when the PR merges
   - the `Build` status check from GitHub Actions must pass
   - enforcement **Active** with an **empty bypass list**, so admins can't skip it either
3. **Allow auto-merge:** Settings → General → Pull Requests → tick **Allow auto-merge** and **Automatically delete head branches**.
4. Verify a ready PR gets a GitHub approval from the review app and merges automatically once Build passes.
5. **Project board token:** the "Project board fields" workflow copies Priority, Target date, View/presenter and Difficulty from each issue to the board. GitHub's built-in token can't edit a project owned by a personal account, so create a **classic** personal access token with the `project` and `public_repo` scopes (Settings → Developer settings → Personal access tokens → Tokens (classic)), and save it as the repository secret `PROJECT_TOKEN` (repo Settings → Secrets and variables → Actions). Without it the workflow only posts a notice.
6. Add your 3 teammates as collaborators with **Write** access. Write access is enough for reviews; don't give out Admin.

Rulesets on a **private** repo need GitHub Pro or Team. Pro is free with the GitHub Student Developer Pack. On a public repo they're free.
