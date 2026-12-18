# Docs index

Read this first, then open only the file you need.

## Our docs

| File | What it is |
|---|---|
| [design.md](design.md) | **Design system:** look, colours with contrast checks, fonts, components, controller touch rules, UI PR checklist. Values in `src/styles/tokens.css` |
| [round-modes.md](round-modes.md) | Shared round rules and how action presses travel from phones to the TV |
| [visual-direction/performance.md](visual-direction/performance.md) | How smoothly the board paints in busy rounds and handoffs, at full speed and on a slowed CPU, and memory over rematches (#152) |
| [input-lag.md](input-lag.md) | Measured delay from phone to TV, and how the TV handles a phone that goes silent (#208) |
| [visual-direction/](visual-direction/README.md) | **Screen direction for the revamp (#133):** four annotated reference screens (TV lobby, mode intro, scoreboard, phone join), type and art scale, motion limits, and who owns each shared piece |
| [visual-direction/mode-kit.md](visual-direction/mode-kit.md) | Mode art kit (#146): the frame, palette, shared marks and export rules for the mode stills |
| [visual-direction/gifs/](visual-direction/gifs/README.md) | Mode gameplay GIFs (#243): one looping clip per mode, the crop, size and naming rules, and what each clip shows |
| [proposal.md](proposal.md) | Idea brainstorm, requirements checklist, and the proposal we submit |
| [user-testing/](user-testing/README.md) | One file per user test session plus a template (required for submission) |
| [../README.md](../README.md) | Team, setup, project structure, status, third-party components |
| [../CONTRIBUTING.md](../CONTRIBUTING.md) | Git and PR workflow, automated reviews, ownership, code rules, one-time repo setup |
| [deployment-recovery.md](deployment-recovery.md) | Identify deployed builds, diagnose failed previews, and recover the live site before a playtest |

## Deadlines

| # | Deliverable | Due (Stockholm) | Who submits | Instructions |
|---|---|---|---|---|
| 1 | Project proposal | 2026-11-25 19:00 | group | [01-project-proposal.md](course/deliverables/01-project-proposal.md) |
| 2 | Mid-project review + peer review | 2026-12-09 19:00 | group (peer review: each member) | [02-mid-project-review.md](course/deliverables/02-mid-project-review.md) |
| 3 | Project submission | 2026-12-23 19:00 | group | [03-project-submission.md](course/deliverables/03-project-submission.md) |
| 4 | Individual self-reflection | 2027-01-07 19:00 | **each member, on their own** (not a repo task) | [04-individual-self-reflection.md](course/deliverables/04-individual-self-reflection.md) |

## Course material (`course/`, from Canvas, read-only)

Each file's frontmatter has `source`, `saved`, `tags` and `summary`. Assignments also have `due`, `grading` and `submission`.

| File | What it covers | Read it when |
|---|---|---|
| [grading-criteria.md](course/project/grading-criteria.md) | **The grading matrix (Fx–A)** for architecture, UX, APIs/persistence and cooperation, plus a summary of what an A takes | Choosing the idea, planning features, before every deliverable |
| [self-assessment-template.md](course/project/self-assessment-template.md) | Evidence worksheet for the coach meeting and final submission | Before meeting the coach and while developing |
| [project-intro-and-grading.md](course/project/project-intro-and-grading.md) | Goals, group rules, GenAI policy, deadline links | You need the rules or the big picture |
| [project-advice.md](course/project/project-advice.md) | Recommended 17-step build order, from repo setup to user testing | Planning work or splitting tasks |
| [keeping-presenter-simple.md](course/project/keeping-presenter-simple.md) | Presenter anti-patterns, their fixes and which ones cost grade | Writing or reviewing presenter code |
| [minimal-react-web-setup.md](course/project/minimal-react-web-setup.md) | The 4 files of a React + Vite project | Scaffolding `src/` |
| [hall-of-fame-examples.md](course/project/hall-of-fame-examples.md) | Strong past projects with live links | Looking for ideas or a quality bar |
| [deliverables/](course/deliverables/) | The four assignments above | Checking what to submit |

## Gaps: referenced but not saved yet

- Canvas pages that the project pages link to:
  - `authentication-and-per-user-persistence-firebase` (linked 5×: auth and per-user data)
  - `side-effects-with-reactive-objects-tw2-dot-2-tw3-dot-1` (model side effects)
  - `tw3-app-deployment` and `tw3-app-deployment-native` (deploying, expo.dev)
  - `d-dot-1-1-http-basics-in-fetch-tw2-dot-1` (course proxy and CORS)
  - `navigation-routers-tw3-dot-3` (routing in sync with app state)
  - `minimal-vue-project-setup` (only if we use Vue)
