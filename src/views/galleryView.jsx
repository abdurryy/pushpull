// View (dev page, /components): every shared component in every state, with sample props to copy.
// The buttons only change what this page shows, so their state stays in the View (UI-only state,
// see docs/course/project/keeping-presenter-simple.md). Real screens get their data from the model.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { StatusMessage } from "./statusMessage.jsx";
import { ImageSkeleton } from "./imageSkeleton.jsx";
import { TeamChip } from "./teamChip.jsx";
import { TeamRoster } from "./teamRoster.jsx";
import { TeamSnake } from "./teamSnake.jsx";
import { RoomCode } from "./roomCode.jsx";
import { RoomCodeInput } from "./roomCodeInput.jsx";
import { ModePreviewBoard } from "./modePreviewBoard.jsx";
import { previews } from "./homeScenes.js";
import { ScoreBar } from "./scoreBar.jsx";
import { NoScreenNames, ScreenChange, Stays } from "./screenChange.jsx";
import { TvScoreboard } from "./tvScoreboard.jsx";
import { EventPill } from "./eventPill.jsx";
import { BetweenRoundsView } from "./betweenRoundsView.jsx";
import { SeriesRace } from "./seriesRace.jsx";
import { Countdown } from "./countdown.jsx";
import { GameBoard } from "./gameBoard.jsx";
import { GalleryController } from "./galleryController.jsx";
import { GalleryCrashSamples } from "./galleryCrashSamples.jsx";
import { GalleryScoreSamples } from "./galleryScoreSamples.jsx";
import { GalleryPoints } from "./galleryPoints.jsx";
import { GallerySnakes } from "./gallerySnakes.jsx";
import { LuckyBoxIcon, LuckyBoxNotice, luckyResults } from "./luckyBoxNotice.jsx";
import { SoundToggle } from "./soundToggle.jsx";
import { MusicTrack } from "./musicTrack.jsx";
import { SoundCues } from "./soundCues.jsx";
import { ModeIntro } from "./modeIntro.jsx";
import { ModeTransition } from "./modeTransition.jsx";
import { MatchSummaryView } from "./matchSummaryView.jsx";
import { modeArt } from "./modeArt.js";
import { RoundWinnerView } from "./roundWinnerView.jsx";
import { TriviaLane } from "./triviaLane.jsx";
import { TriviaView } from "./triviaView.jsx";
import { SOUND_NAMES } from "../sound/effects.js";
import { prepareSound } from "../sound/soundPlayer.js";
import "./galleryView.css";

// Team A's teammates both steer down, so its eyes already look down. Team B's pull apart, so it goes cross-eyed.
const SAMPLE_SNAKES = [
  { team: "a", heading: "right", looking: "down", body: [{ x: 7, y: 5 }, { x: 6, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 6 }, { x: 5, y: 7 }] },
  { team: "b", heading: "left", torn: true, body: [{ x: 13, y: 6 }, { x: 14, y: 6 }, { x: 15, y: 6 }, { x: 15, y: 5 }] },
];
const SAMPLE_APPLES = [{ x: 10, y: 5 }, { x: 11, y: 8 }];
const SAMPLE_BOX = { x: 9, y: 7 };
// The board a tick after each team drove onto the sample crate, so the preview starts like a real pickup.
const OPENING_SNAKES = {
  a: [
    { team: "a", heading: "right", body: [{ x: 9, y: 7 }, { x: 8, y: 7 }, { x: 7, y: 7 }, { x: 6, y: 7 }, { x: 5, y: 7 }] },
    { team: "b", heading: "left", body: [{ x: 11, y: 3 }, { x: 12, y: 3 }, { x: 13, y: 3 }, { x: 13, y: 4 }] },
  ],
  b: [
    { team: "a", heading: "right", body: [{ x: 6, y: 3 }, { x: 5, y: 3 }, { x: 4, y: 3 }, { x: 3, y: 3 }, { x: 3, y: 4 }] },
    { team: "b", heading: "left", body: [{ x: 9, y: 7 }, { x: 10, y: 7 }, { x: 11, y: 7 }, { x: 12, y: 7 }] },
  ],
};
const DELIVERED_APPLES = [{ x: 7, y: 5 }];
const ACTION_CRATE = { outcome: "refill", kind: "orchard-crate-refill" };
// Every result a crate can give, and two where nothing changes.
const CRATE_SAMPLES = [
  { outcome: "growth", amount: 3 },
  { outcome: "shrink", amount: 2, kind: "luckyLoss" },
  { outcome: "steal", amount: 2 },
  { outcome: "snip", amount: 2 },
  { outcome: "swap", amount: -1, kind: "luckyTrade" },
  { outcome: "bonusApple" },
  { outcome: "freeze" },
  { outcome: "appleDelivery", amount: 1 },
  { ...ACTION_CRATE, actionId: "dash", label: "Dash", icon: "rocket_launch" },
  { ...ACTION_CRATE, actionId: "hook", label: "Hook", icon: "phishing" },
  { outcome: "snip", amount: 0, kind: "luckyTrade", name: "Nothing to snip" },
  { outcome: "steal", amount: 0, kind: "luckyTrade", targetWaiting: true, name: "Rival is waiting" },
];
// Team A's teammates push the same way (a double chevron), Team B's push apart (they cancel out).
const SAMPLE_INPUTS = { a: ["down", "down"], b: ["up", "down"] };
const SAMPLE_WEATHER = {
  clear: null,
  rain: { wet: true, wind: "right" },
  wind: { wind: "left" },
  night: { night: true },
};
const STEPS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// Moves a sample snake one cell forward, wrapping at the edges, so the gallery can show the glide between ticks.
// A crashed snake stays where it hit, as it does at the end of a real round.
function stepSnake(snake, columns, rows) {
  if (snake.crashed) return snake;
  const [dx, dy] = STEPS[snake.heading];
  const head = snake.body[0];
  const next = { x: (head.x + dx + columns) % columns, y: (head.y + dy + rows) % rows };
  return { ...snake, body: [next, ...snake.body.slice(0, -1)] };
}

function isTeamBCB(snake) { return snake.team === "b"; }

// The board draws a crash from the snake itself (crossed-out eyes, no arrows), not from the effect.
// In a real round the model sets this flag; here the Crash button does.
function crashTeamBCB(snake) {
  return isTeamBCB(snake) ? { ...snake, crashed: true } : snake;
}

// The board is a picture, so screen readers get the same facts in words (same wording as demoView.jsx).
function describeSnakeCB(snake) {
  return "Team " + snake.team.toUpperCase() + "'s snake is " + snake.body.length + " long" + (snake.crashed ? " and crashed" : "");
}
// Every team ability (#656), by where it is used. The id is the kind of the event the model sends when an ability
// goes through, and also the sound's name, so each button plays the cue a round will play.
const MODE_ACTIONS = [
  { mode: "Every mode", actions: [{ id: "dash", label: "Dash" }] },
  { mode: "Apple modes", actions: [{ id: "hook", label: "Hook" }] },
  { mode: "Checkpoint Chase", actions: [{ id: "reach", label: "Reach" }] },
  { mode: "Orchard Sprint crates", actions: [{ id: "orchard-crate-refill", label: "Crate refill" }] },
];
// The abilities the board draws, each as a hit and as a miss. The crate refill is with the other crate results,
// so here it only has a sound button.
const BOARD_ACTIONS = MODE_ACTIONS.filter(group => group.actions[0].id !== "orchard-crate-refill");
// Both snakes in one row with the apple between them, for two teams hooking the same apple.
const CLASH_SNAKES = [
  { team: "a", heading: "right", body: [{ x: 7, y: 5 }, { x: 6, y: 5 }, { x: 5, y: 5 }, { x: 4, y: 5 }] },
  { team: "b", heading: "left", body: [{ x: 13, y: 5 }, { x: 14, y: 5 }, { x: 15, y: 5 }, { x: 15, y: 4 }] },
];
const CLASH_APPLE = { x: 10, y: 5 };
// A missed ability rests for three ticks (1.2 seconds) before it is ready again.
const COOLDOWN_TICKS = 3;
const SAMPLE_ICONS = { dash: "rocket_launch", hook: "phishing", reach: "front_hand" };
// Who acts when a board action button is pressed. "Both teams" shows two effects on one tick, as in a busy round.
const BOARD_TEAMS = { a: "Team A", b: "Team B", both: "Both teams" };

const ACTION_IDS = MODE_ACTIONS.flatMap(function actionIdsCB(group) {
  return group.actions.map(function actionIdCB(action) { return action.id; });
});

// The plain effect buttons skip the action cues, which have their own buttons with readable names.
function isEventSoundCB(name) { return !ACTION_IDS.includes(name); }

// The still for each mode (#146), with its name as live text under the picture.
const MODE_STILLS = [
  { id: "double-snake", name: "Double Snake" },
  { id: "orchard-sprint", name: "Orchard Sprint" },
  { id: "wraparound", name: "Wraparound" },
  { id: "checkpoint-chase", name: "Checkpoint Chase" },
  { id: "hot-apple", name: "Hot Apple" },
  { id: "closing-walls", name: "Closing Walls" },
  { id: "switcheroo", name: "Switcheroo" },
];

function renderModeStillCB(mode) {
  const art = modeArt[mode.id];
  return (
    <li key={mode.id}>
      <figure className="gallery-mode">
        <img className="gallery-mode-art" src={art.src} alt={art.alt} width="240" height="120" />
        <figcaption>{mode.name}</figcaption>
      </figure>
    </li>
  );
}

// One still board per mode objective (#148), with the display data the model passes in a round.
// Each symbol has its own shape, so cover the colours and every one should still be clear.
const START_SNAKES = [
  { team: "a", heading: "right", body: [{ x: 3, y: 4 }, { x: 2, y: 4 }, { x: 1, y: 4 }] },
  { team: "b", heading: "left", body: [{ x: 12, y: 4 }, { x: 13, y: 4 }, { x: 14, y: 4 }] },
];
const OBJECTIVE_STILLS = [
  {
    id: "checkpoints",
    name: "Checkpoint Chase",
    symbol: "Next checkpoint: a solid coin with its label. Later ones: small dashed rings.",
    board: {
      snakes: [
        { team: "a", heading: "up", body: [{ x: 5, y: 4 }, { x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }] },
        START_SNAKES[1],
      ],
      checkpoints: [
        { team: "a", number: 2, label: "A2", active: true, x: 5, y: 2 },
        { team: "a", number: 3, label: "A3", active: false, x: 7, y: 2 },
        { team: "b", number: 1, label: "B1", active: true, x: 10, y: 4 },
        { team: "b", number: 2, label: "B2", active: false, x: 10, y: 2 },
        { team: "b", number: 3, label: "B3", active: false, x: 8, y: 2 },
      ],
    },
  },
  {
    id: "walls",
    name: "Closing Walls",
    symbol: "Closed cells: dense hatching. Closing next: light hatching inside the dashed line.",
    board: {
      snakes: [
        { team: "a", heading: "right", body: [{ x: 5, y: 3 }, { x: 4, y: 3 }, { x: 3, y: 3 }] },
        { team: "b", heading: "left", body: [{ x: 10, y: 5 }, { x: 11, y: 5 }, { x: 12, y: 5 }] },
      ],
      apples: [{ x: 8, y: 3 }],
      safeArea: { left: 1, top: 1, right: 14, bottom: 7 },
      nextSafeArea: { left: 2, top: 2, right: 13, bottom: 6 },
    },
  },
  {
    id: "hot-loose",
    name: "Hot Apple, loose",
    symbol: "The apple to grab stands in a flame.",
    board: { snakes: START_SNAKES, apples: [{ x: 7, y: 4, kind: "hot" }] },
  },
  {
    id: "hot-carried",
    name: "Hot Apple, carried",
    symbol: "A white badge by the carrier's head has a ring that empties while the carrier stands still.",
    board: {
      snakes: [
        { team: "a", heading: "right", body: [{ x: 6, y: 4 }, { x: 5, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 4 }] },
        START_SNAKES[1],
      ],
      appleHold: { team: "a", ticksLeft: 4, limit: 6 },
    },
  },
  {
    id: "crate",
    name: "Orchard Sprint crate",
    symbol: "The action crate shows a return arrow, the Lucky Box a question mark.",
    board: { snakes: START_SNAKES, apples: [{ x: 9, y: 2 }], box: { x: 7, y: 6, kind: "refill" } },
  },
];

const COUNTDOWN_STEPS = ["3", "2", "1", "Go!", null];
// One sample action, so the reveal preview sits between the rules and the actions as it does on the TV board.
const SAMPLE_INTRO_ACTIONS = [
  { id: "dash", icon: "rocket_launch", label: "Dash", call: "Move one extra tile", when: "when you both steer the same way." },
  { id: "hook", icon: "phishing", label: "Hook", call: "Pull an apple toward you", when: "when it is two to five cells ahead." },
];
const COUNTDOWN_SECOND_MS = 1000;
const TRACKS = ["lobby", "round", "trivia", "results"];

const AYA = { id: "u1", name: "Aya" };
const BO = { id: "u2", name: "Bo" };
const LONG_NAME = { id: "u3", name: "Christabella" };
// The widest letters in 12 characters, the limit (playerName.js). In the tightest spots it ends in "…".
const WIDE_NAME = { id: "u4", name: "Mohammad Wim" };
const IMAGE_PREVIEW_DELAY_MS = 350;

// The between-rounds snake race (#633) in the states of the approved pictures. Ada and Sam have pressed Ready.
const RACE_TEAMS = {
  a: [{ id: "ada", name: "Ada" }, { id: "max", name: "Max" }],
  b: [{ id: "bo", name: "Bo" }, { id: "sam", name: "Sam" }],
};
const READY_WAIT = { names: "Max and Bo", text: "Waiting for Max and Bo to press Ready." };

function raceSeries(bestOf, a, b) { return { bestOf, winsNeeded: (bestOf + 1) / 2, score: { a, b } }; }

// The snake race between rounds (#633) for every match length: first to 1, 2, 3 and 4 wins.
const RACE_SAMPLES = [
  { winsNeeded: 1, score: { a: 0, b: 0 }, winner: null },
  { winsNeeded: 2, score: { a: 1, b: 0 }, winner: "a" },
  { winsNeeded: 3, score: { a: 2, b: 2 }, winner: "b" },
  { winsNeeded: 4, score: { a: 3, b: 1 }, winner: "a" },
];

function renderRaceCB(sample) {
  return <SeriesRace key={sample.winsNeeded} {...sample} />;
}

// The room game's floating scoreboard (#616): each action state, a mode's line per team, and the red last seconds.
const TV_SLOTS = {
  a: [
    { id: "dash", label: "Dash", icon: "rocket_launch", charges: 0, state: "spent" },
    { id: "hook", label: "Hook", icon: "phishing", charges: 1, state: "cooldown", cooldownProgress: 0.33 },
  ],
  b: [
    { id: "dash", label: "Dash", icon: "rocket_launch", charges: 1, state: "ready" },
    { id: "hook", label: "Hook", icon: "phishing", charges: 0, state: "spent" },
  ],
};
const TV_SCOREBOARDS = [
  { id: "playing", seconds: 42, warning: false, status: {} },
  { id: "race", seconds: 7, warning: true, status: { a: "2 of 5 apples", b: "4 of 5 apples" } },
];

function renderTvScoreboardCB({ id, ...sample }) {
  return <TvScoreboard key={id} score={{ a: 2, b: 1 }} slots={TV_SLOTS} title="Round 4 of 5" {...sample} />;
}

// The keyboard board's score bar in each state it reads differently (#144): a lead, a tie, the warning clock,
// the race modes' counts, a hold, and a round that stopped without a clock.
const SCOREBOARD_SAMPLES = {
  Leading: { scoreA: 3, scoreB: 1, title: "Double Snake · Round 2", secondsLeft: 42 },
  Tied: { scoreA: 2, scoreB: 2, title: "Double Snake · Round 2", secondsLeft: 42 },
  "Last 10 seconds": { scoreA: 2, scoreB: 2, title: "Double Snake · Round 3", secondsLeft: 7 },
  // Best of 3: one more round decides it for Team A.
  "Match point lead": { scoreA: 1, scoreB: 0, title: "Double Snake · Round 2 of 3", secondsLeft: 42, winsNeeded: 2 },
  "Apple race": { scoreA: 1, scoreB: 0, title: "Orchard Sprint · Round 2", secondsLeft: 55, pickups: { a: 3, b: 4 }, pickupGoal: 5 },
  "Checkpoint race": {
    scoreA: 1, scoreB: 1, title: "Checkpoint Chase · Round 3", secondsLeft: 38, checkpointProgress: { a: 1, b: 2 }, checkpointGoal: 3,
  },
  "Apple held": { scoreA: 0, scoreB: 1, title: "Hot Apple · Round 2", secondsLeft: 61, status: "Team A holds the apple", holdSeconds: { a: 12.6, b: 8.4 } },
  "Round ended": { scoreA: 1, scoreB: 1, title: "Double Snake · Round ended", secondsLeft: null },
};

const SCORECARD_SAMPLES = {
  "One win away": { roundNumber: 1, winner: "a", series: raceSeries(3, 1, 0) },
  // A drawn round gives no win, so both snakes stay where they were.
  Draw: { roundNumber: 2, winner: null, series: raceSeries(3, 1, 0) },
  "Next win decides": { roundNumber: 4, winner: "b", series: raceSeries(5, 2, 2) },
  // A wide name on its chip.
  "First to 4, long name": {
    roundNumber: 3, winner: "b", series: raceSeries(7, 1, 2),
    teams: { a: [WIDE_NAME, RACE_TEAMS.a[1]], b: RACE_TEAMS.b }, readyPlayerIds: [WIDE_NAME.id, "sam"],
  },
  "After trivia": { roundNumber: 2, winner: "b", series: raceSeries(3, 1, 1), correctAnswer: "Mercury" },
  // Sam left the room, so the vote waits for a fourth player instead of counting who is ready.
  "Player left": {
    roundNumber: 1, winner: "a", series: raceSeries(3, 1, 0), teams: { a: RACE_TEAMS.a, b: [RACE_TEAMS.b[0]] },
    readyPlayerIds: ["ada"], readyWait: null, waitingForPlayers: "Waiting for 1 more player on Team B…",
  },
  "Vote error": {
    roundNumber: 1, winner: "a", series: raceSeries(3, 1, 0), roomError: "Couldn’t open the vote. Check the TV’s connection.",
  },
};

// The end of a match (#640) in each state the TV can show. Each vote names the option that the player picked.
const MATCH_PLAYERS = {
  a: [{ id: "abdurrahman", name: "Abdurrahman" }, { id: "casper", name: "Casper" }],
  b: [{ id: "aryan", name: "Aryan" }, { id: "faraz", name: "Faraz" }],
};
const LONG_NAME_PLAYERS = { ...MATCH_PLAYERS, a: [LONG_NAME, MATCH_PLAYERS.a[1]] };
const PLAY_AGAIN_OPTIONS = [
  { id: "rematch", label: "Rematch", detail: "Same teams, from 0–0" },
  { id: "shuffle", label: "New teams", detail: "Pick sides again" },
];
const TEAM_A_WON = { winner: "a", score: { a: 3, b: 1 }, bestOf: 5 };
function sampleVote(teams, picks = {}) {
  const players = ["a", "b"].flatMap(function teamCB(team) {
    return teams[team].map(function playerCB(player) { return { ...player, team }; });
  });
  return {
    options: PLAY_AGAIN_OPTIONS.map(function optionCB(option) {
      return { ...option, voters: players.filter(function pickedCB(player) { return picks[player.id] === option.id; }) };
    }),
  };
}
const THREE_VOTES = { abdurrahman: "rematch", casper: "shuffle", aryan: "rematch" };
const SHORT_TEAMS = { ...MATCH_PLAYERS, b: [MATCH_PLAYERS.b[0]] };
const MATCH_SAMPLES = {
  "Nobody has voted": { summary: TEAM_A_WON, vote: sampleVote(MATCH_PLAYERS) },
  "Voting": { summary: TEAM_A_WON, vote: sampleVote(MATCH_PLAYERS, THREE_VOTES), wait: { names: "Faraz", seconds: 9 } },
  "Rematch": { summary: TEAM_A_WON, vote: sampleVote(MATCH_PLAYERS, THREE_VOTES), starting: true },
  "Player left": {
    summary: TEAM_A_WON, teams: SHORT_TEAMS, vote: sampleVote(SHORT_TEAMS, THREE_VOTES),
    blockedReason: "Waiting for 1 more player on Team B. Join with code K7M4.",
  },
  "Couldn't start": {
    summary: TEAM_A_WON, vote: sampleVote(MATCH_PLAYERS, { ...THREE_VOTES, faraz: "rematch" }),
    error: "Couldn't start the rematch. Check your internet.",
  },
  "Team B won, long name": {
    summary: { winner: "b", score: { a: 2, b: 3 }, bestOf: 5 }, teams: LONG_NAME_PLAYERS,
    vote: sampleVote(LONG_NAME_PLAYERS, { [LONG_NAME.id]: "rematch", aryan: "rematch", faraz: "rematch" }),
    wait: { names: "Casper", seconds: 4 },
  },
  "Keyboard game": { summary: TEAM_A_WON, keyboard: true },
};

// One trivia lane (#634) for each way a team's snake can sit in it. Abdurrahman and Aryan are first on their teams,
// so they are the heads.
const JOINED_A = { head: "Abdurrahman", tail: "Casper", state: "joined" };
const LANE_SAMPLES = [
  { label: "Empty", answer: "Mercury", direction: "up", snakes: {} },
  { label: "One half", answer: "Mercury", direction: "up", snakes: { a: { head: "Abdurrahman", tail: "Casper", state: "alone" } } },
  { label: "Three apples left", answer: "Mercury", direction: "up", snakes: { a: { ...JOINED_A, ticks: 0 } } },
  { label: "Two apples left", answer: "Mercury", direction: "up", snakes: { a: { ...JOINED_A, ticks: 1 } } },
  { label: "One apple left", answer: "Mercury", direction: "up", snakes: { a: { ...JOINED_A, ticks: 2 } } },
  {
    label: "Both teams", answer: "Mercury", direction: "up",
    snakes: { a: { ...JOINED_A, ticks: 1 }, b: { head: "Aryan", tail: "Faraz", state: "joined", ticks: 2 } },
  },
  { label: "Wrong", answer: "Venus", direction: "down", wrong: true, snakes: { b: { head: "Aryan", tail: "Faraz", state: "wrong" } } },
  {
    label: "Long names", answer: "The Mother Superior of Calumet City", direction: "left",
    snakes: { a: { head: LONG_NAME.name, tail: "Casper", state: "joined", ticks: 1 }, b: { head: "Aryan", tail: WIDE_NAME.name, state: "alone" } },
  },
  { label: "Loading", answer: null, direction: "right", snakes: {} },
];

// The whole trivia screen (#634), one sample for each picture in the issue and one with the longest texts.
// The model's answer order: answers[i] is picked with DIRECTIONS[i] (ANSWER_DIRECTIONS in triviaTieBreak.js).
const DIRECTIONS = ["up", "left", "down", "right"];
const PLANETS = {
  question: "Which planet is closest to the Sun?", answers: ["Mercury", "Mars", "Venus", "Earth"], correctAnswer: "Mercury",
};
const BLUES_BROTHERS = {
  question: "In the 1980 film The Blues Brothers, what is the name of the penguin who raised Jake and Elwood?",
  answers: ["Sister Mary Stigmata", "The Mother Superior of Calumet City", "Sister Mary Clarence", "Reverend Cleophus James"],
  correctAnswer: "Sister Mary Stigmata",
};
const LONGEST = {
  question: "In the long-running animated television series that follows a family of five in a fictional town, which "
    + "character works as a safety inspector at the local nuclear power plant, according to the earliest episodes?",
  answers: ["Mercury", "A sixty character answer that tests how the lane wraps its text", "Venus", "Earth"],
  correctAnswer: "Mercury",
};
const TRIVIA_TEAMS = {
  a: [{ id: "p1", name: "Abdurrahman" }, { id: "p2", name: "Casper" }],
  b: [{ id: "p3", name: "Aryan" }, { id: "p4", name: "Faraz" }],
};
// The keyboard demo's keys, as the demo presenter passes them.
const TRIVIA_KEYS = [
  { player: "A1", keys: ["W", "A", "S", "D"] }, { player: "A2", keys: ["T", "F", "G", "H"] },
  { player: "B1", keys: ["I", "J", "K", "L"] }, { player: "B2", keys: ["↑", "←", "↓", "→"] },
];

// A team's cursor in the model: the answer it aims at, the ticks it has held it, and a wrong answer to let go of.
function triviaCursor(index = null, ticks = 0, wrong = null, needsRelease = false) {
  return { index, ticks, wrong, needsRelease };
}

const TRIVIA_SAMPLES = {
  "Locking in": {
    cursors: { a: triviaCursor(0, 2), b: triviaCursor() }, triviaInputs: { a: ["up", "up"], b: ["right", "down"] },
  },
  "Question appears": { cursors: { a: triviaCursor(), b: triviaCursor() }, triviaInputs: { a: [null, null], b: [null, null] } },
  "One teammate aims": {
    cursors: { a: triviaCursor(0), b: triviaCursor(2) }, triviaInputs: { a: ["up", null], b: [null, "down"] },
  },
  "Both on one answer": {
    cursors: { a: triviaCursor(0, 1), b: triviaCursor(0, 2) }, triviaInputs: { a: ["up", "up"], b: ["up", "up"] },
  },
  "Wrong answer": {
    cursors: { a: triviaCursor(), b: triviaCursor(2, 0, 2, true) }, triviaInputs: { a: ["left", "up"], b: ["down", "down"] },
  },
  "Wrong, let go": {
    cursors: { a: triviaCursor(), b: triviaCursor(null, 0, 2) }, triviaInputs: { a: [null, null], b: [null, null] },
  },
  "Let go to start": {
    cursors: { a: triviaCursor(null, 0, null, true), b: triviaCursor(null, 0, null, true) },
    triviaInputs: { a: ["up", "left"], b: ["down", null] },
  },
  "Long question": {
    triviaQuestion: BLUES_BROTHERS,
    cursors: { a: triviaCursor(0, 1), b: triviaCursor() }, triviaInputs: { a: ["up", "up"], b: ["right", "down"] },
    teams: { ...TRIVIA_TEAMS, a: [{ id: "p5", name: "Christabella" }, TRIVIA_TEAMS.a[1]] },
  },
  "Longest texts": {
    triviaQuestion: LONGEST,
    cursors: { a: triviaCursor(1, 2), b: triviaCursor() }, triviaInputs: { a: ["left", "left"], b: ["left", null] },
    teams: { a: [WIDE_NAME, TRIVIA_TEAMS.a[1]], b: [TRIVIA_TEAMS.b[0], WIDE_NAME] },
  },
  "Loading": { triviaStatus: "loading" },
  "Next question": { triviaStatus: "idle", retryIn: 3, triviaRematch: true },
  "Couldn't load": { triviaStatus: "error", triviaError: "unavailable" },
  "Try again soon": { triviaStatus: "error", triviaError: "unavailable", retryIn: 3 },
  "Busy": { triviaStatus: "error", triviaError: "rate-limit" },
  "No question": { triviaStatus: "error", triviaError: "empty" },
  "Keyboard demo": {
    keyboard: true, teams: undefined,
    cursors: { a: triviaCursor(0, 1), b: triviaCursor(1) }, triviaInputs: { a: ["up", "up"], b: [null, "left"] },
  },
};

// The round winner screen (#635) for each way a round can end. A crash doesn't record the lengths, so those samples
// have snakeLengths, which the round model adds in a real round.
const WINNER_SAMPLES = {
  "Longest snake": { modeId: "double-snake", winner: "a", endCause: { kind: "timeout", lengths: { a: 9, b: 5 } } },
  "Crashed into rival": {
    modeId: "double-snake", winner: "b", endCause: { kind: "crash", teams: { a: "rival", b: null } }, snakeLengths: { a: 6, b: 5 },
  },
  "Crashed into itself": {
    modeId: "double-snake", winner: "a", endCause: { kind: "crash", teams: { a: null, b: "self" } }, snakeLengths: { a: 4, b: 8 },
  },
  "Long snakes": { modeId: "wraparound", winner: "b", endCause: { kind: "timeout", lengths: { a: 12, b: 21 } } },
  "First to 5 apples": { modeId: "orchard-sprint", winner: "a", endCause: { kind: "orchardFive", pickups: { a: 5, b: 1 } } },
  "Most apples": { modeId: "orchard-sprint", winner: "b", endCause: { kind: "orchardTimeout", pickups: { a: 0, b: 3 } } },
  "Checkpoints": { modeId: "checkpoint-chase", winner: "b", endCause: { kind: "checkpointFinish", progress: { a: 4, b: 5 } } },
  "Hold time": { modeId: "hot-apple", winner: "a", endCause: { kind: "hotAppleTimeout", holdSeconds: { a: 41.6, b: 28.4 } } },
  "Trivia, same length": {
    modeId: "double-snake", winner: "a", endCause: { kind: "timeout", lengths: { a: 7, b: 7 } }, correctAnswer: "Mercury",
  },
  "Trivia, both crashed": {
    modeId: "double-snake", winner: "b", endCause: { kind: "headOn" }, snakeLengths: { a: 6, b: 5 }, correctAnswer: "Mercury",
  },
  "Draw, same length": { modeId: "double-snake", winner: null, endCause: { kind: "timeout", lengths: { a: 7, b: 7 } } },
  "Draw, both crashed": { modeId: "double-snake", winner: null, endCause: { kind: "headOn" }, snakeLengths: { a: 6, b: 5 } },
  "One second left": { modeId: "double-snake", winner: "a", endCause: { kind: "timeout", lengths: { a: 9, b: 5 } }, seconds: 1 },
  // These two only happen in a phone match, so they always show it.
  "Phone match, player left": {
    modeId: "double-snake", winner: "a", endCause: { kind: "timeout", lengths: { a: 9, b: 5 } },
    room: { waitingForPlayers: "Waiting for 1 more player on Team B." },
  },
  "Phone match, room error": {
    modeId: "double-snake", winner: "a", endCause: { kind: "timeout", lengths: { a: 9, b: 5 } },
    room: { roomError: "Couldn't open the vote. Check your internet." },
  },
};

// Two small screens that share one board, to try the change between screens.
function GalleryScreenChange({ mode }) {
  const [big, setBig] = useState(false);
  function changeScreenACB() { setBig(!big); }
  return (
    <section className="gallery-section" aria-labelledby="gallery-screen-change">
      <h3 id="gallery-screen-change">ScreenChange</h3>
      <p className="gallery-note">The board has the same name on both screens, so it grows or shrinks into its new place while the rest fades. With reduced motion the new screen shows at once.</p>
      <div className="gallery-row">
        <button className="button button-secondary" type="button" onClick={changeScreenACB}>Change screen</button>
      </div>
      <div className="gallery-screens">
        <NoScreenNames value={false}>
          <ScreenChange name={big ? "round" : "vote"}>
            <p>{big ? "The round" : "The vote"}</p>
            <Stays name="gallery-board">
              <div className={big ? "gallery-screen-board-big" : "gallery-screen-board"}><ModePreviewBoard mode={mode} /></div>
            </Stays>
          </ScreenChange>
        </NoScreenNames>
      </div>
    </section>
  );
}

export function GalleryView(props) {
  const lastEventId = useRef(0);
  const [retryKind, setRetryKind] = useState("error");
  const [typedCode, setTypedCode] = useState("");
  const [score, setScore] = useState({ a: 2, b: 1 });
  const [secondsLeft, setSecondsLeft] = useState(42);
  const [scoreboardName, setScoreboardName] = useState("Tied");
  const [scorecardName, setScorecardName] = useState("One win away");
  const [matchName, setMatchName] = useState("Voting");
  const [winnerName, setWinnerName] = useState("Longest snake");
  const [winnerPhoneMatch, setWinnerPhoneMatch] = useState(false);
  const [triviaName, setTriviaName] = useState("Locking in");
  const [buttonPending, setButtonPending] = useState(false);
  const [introModeId, setIntroModeId] = useState("orchard-sprint");
  const [introReveal, setIntroReveal] = useState(false);
  const [countdownStep, setCountdownStep] = useState(4);
  const [introRun, setIntroRun] = useState(0);
  const [revealRun, setRevealRun] = useState(0);
  // One list of events feeds both GameBoard (pictures) and SoundCues (sounds), like the model's event list will.
  const [events, setEvents] = useState([]);
  const [luckyPreview, setLuckyPreview] = useState(null);
  const [soundOff, setSoundOff] = useState(false);
  const [soundTeam, setSoundTeam] = useState("a");
  const [boardTeam, setBoardTeam] = useState("a");
  const [lastSound, setLastSound] = useState("");
  const [lastBoardAction, setLastBoardAction] = useState({ text: "", count: 0 });
  const [track, setTrack] = useState(null);
  const [lastTenLayer, setLastTenLayer] = useState(false);
  const [snakes, setSnakes] = useState(SAMPLE_SNAKES);
  const [weatherName, setWeatherName] = useState("clear");
  const [imagePreviewPending, setImagePreviewPending] = useState(false);
  // The cooldown sample: which team's abilities are resting and how many ticks have passed.
  const [cooldown, setCooldown] = useState(null);

  const addEvent = useCallback(function addEventACB(event) {
    lastEventId.current += 1;
    const numbered = { ...event, id: lastEventId.current };
    setEvents(function appendEventCB(previous) { return [...previous, numbered]; });
    return numbered;
  }, []);

  const showCountdownStep = useCallback(function showCountdownStepACB(step) {
    setCountdownStep(step);
    const value = COUNTDOWN_STEPS[step];
    if (value) addEvent({ kind: value === "Go!" ? "go" : "count" });
  }, [addEvent]);

  useEffect(function waitForImagePreviewACB() {
    if (!imagePreviewPending) return;

    function revealImageACB() { setImagePreviewPending(false); }
    const timeout = setTimeout(revealImageACB, IMAGE_PREVIEW_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [imagePreviewPending]);

  useEffect(function playRoundIntroACB() {
    if (!introRun) return;
    const styles = getComputedStyle(document.documentElement);
    const introMs = parseFloat(styles.getPropertyValue("--duration-loading"));
    const timers = COUNTDOWN_STEPS.map(function scheduleStepCB(value, step) {
      return setTimeout(function showStepACB() {
        showCountdownStep(step);
        if (!value) setIntroRun(0);
      }, introMs + step * COUNTDOWN_SECOND_MS);
    });
    return function cancelReplayACB() { timers.forEach(timer => clearTimeout(timer)); };
  }, [introRun, showCountdownStep]);

  function replayImageLoadingACB() { setImagePreviewPending(true); }

  function retryACB() { setRetryKind("loading"); }
  function showSavedACB() { props.onShowNotification("Profile saved."); }
  function showLongNotificationACB() { props.onShowNotification("Test stopped. The TV room is still open."); }
  function teamAEatsACB() { addEvent({ kind: "eat", team: "a", x: 10, y: 5, amount: 1 }); }
  function teamBEatsACB() { addEvent({ kind: "eat", team: "b", x: 11, y: 8, amount: 1 }); }
  // The effect goes where Team B's head is now, which moves after Step snakes.
  // A crash into itself, so the "?!" bubble shows. The Crash effects section below has every kind of crash.
  function crashACB() {
    const snake = snakes.find(isTeamBCB);
    setSnakes(snakes.map(crashTeamBCB));
    addEvent({ kind: "crash", team: "b", ...snake.body[0], cause: "self", heading: snake.heading, body: snake.body, endsRound: true });
  }
  // The shared steering moments (#149) at the heads, along the sample sticks: Team A pushes down together, Team B pulls apart.
  function teamASyncACB() {
    const head = snakes.find(function isTeamACB(snake) { return snake.team === "a"; }).body[0];
    addEvent({ kind: "sync", team: "a", x: head.x, y: head.y, direction: SAMPLE_INPUTS.a[0] });
  }
  function teamBTugACB() {
    const head = snakes.find(isTeamBCB).body[0];
    addEvent({ kind: "tug", team: "b", x: head.x, y: head.y, direction: SAMPLE_INPUTS.b[0] });
  }
  // Keep event ids increasing when the board resets so old effects and sounds don't replay.
  function resetBoardACB() {
    setSnakes(SAMPLE_SNAKES);
    setLuckyPreview(null);
  }

  // The model marks a frozen snake and a Triple bite on the snakes themselves, so the preview does too.
  function openCrateACB(event) {
    const sample = CRATE_SAMPLES[event.currentTarget.dataset.sample];
    const team = boardTeam === "b" ? "b" : "a";
    setSnakes(OPENING_SNAKES[team].map(function markSnakeCB(snake) {
      const isOpener = snake.team === team;
      return {
        ...snake,
        frozenTicks: sample.outcome === "freeze" && !isOpener ? 5 : 0,
        bonusApples: sample.outcome === "bonusApple" && isOpener ? 1 : 0,
      };
    }));
    setLuckyPreview(addEvent({ kind: "luckyGain", ...sample, ...SAMPLE_BOX, team }));
  }

  function renderCrateButtonCB(sample, index) {
    return (
      <button className="button button-secondary" key={index} type="button" data-sample={index} onClick={openCrateACB}>
        <LuckyBoxIcon outcome={sample.outcome} icon={sample.icon} team={boardTeam === "b" ? "b" : "a"} />
        {sample.name ?? (sample.label ? sample.label + " refill" : luckyResults[sample.outcome].label)}
      </button>
    );
  }

  function scoreAACB() {
    setScore({ a: score.a + 1, b: score.b });
    addEvent({ kind: "point", team: "a" });
  }
  function scoreBACB() {
    setScore({ a: score.a, b: score.b + 1 });
    addEvent({ kind: "point", team: "b" });
  }
  function nextSecondACB() {
    const next = Math.max(0, secondsLeft - 1);
    setSecondsLeft(next);
    if (next <= 10) addEvent({ kind: "tick" });
  }
  function lastTenACB() { setSecondsLeft(10); }
  function replayRoundIntroACB() {
    prepareSound();
    setCountdownStep(COUNTDOWN_STEPS.length - 1);
    setRevealRun(0);
    setIntroRun(introRun + 1);
  }

  // Like the TV between two modes: the reveal holds the middle until "Next countdown step" shows "3".
  function revealNextModeACB() {
    setCountdownStep(COUNTDOWN_STEPS.length - 1);
    setIntroRun(0);
    setRevealRun(revealRun + 1);
  }

  function countdownACB() {
    prepareSound();
    setIntroRun(0);
    const next = (countdownStep + 1) % COUNTDOWN_STEPS.length;
    // At "Go!" the round starts and the reveal is gone, as on the TV board, so it can't replay when the steps wrap.
    if (COUNTDOWN_STEPS[next] === "Go!") setRevealRun(0);
    showCountdownStep(next);
  }

  function toggleSoundACB() { setSoundOff(!soundOff); }
  function stepSnakeCB(snake) { return stepSnake(snake, props.columns, props.rows); }
  function stepSnakesACB() { setSnakes(snakes.map(stepSnakeCB)); }
  function weatherClickACB(event) { setWeatherName(event.currentTarget.dataset.weather); }

  function renderObjectiveStillCB(still) {
    return (
      <li key={still.id}>
        <figure className="gallery-mode">
          <GameBoard columns={props.columns} rows={props.rows} tickMs={props.tickMs} {...still.board}
            weather={SAMPLE_WEATHER[weatherName]} label={still.name + ". " + still.symbol} />
          <figcaption>
            {still.name}
            <span className="gallery-objective-symbol">{still.symbol}</span>
          </figcaption>
        </figure>
      </li>
    );
  }
  function renderWeatherButtonCB(name) {
    return <button className="button button-secondary" key={name} type="button" data-weather={name} aria-pressed={weatherName === name} onClick={weatherClickACB}>{name}</button>;
  }
  function scorecardClickACB(event) { setScorecardName(event.currentTarget.dataset.scorecard); }
  function renderScorecardButtonCB(name) {
    return <button className="button button-secondary" key={name} type="button" data-scorecard={name} aria-pressed={scorecardName === name} onClick={scorecardClickACB}>{name}</button>;
  }
  function scoreboardClickACB(event) { setScoreboardName(event.currentTarget.dataset.scoreboard); }
  function renderScoreboardButtonCB(name) {
    return <button className="button button-secondary" key={name} type="button" data-scoreboard={name} aria-pressed={scoreboardName === name} onClick={scoreboardClickACB}>{name}</button>;
  }

  function matchClickACB(event) { setMatchName(event.currentTarget.dataset.match); }
  function renderMatchButtonCB(name) {
    return <button className="button button-secondary" key={name} type="button" data-match={name} aria-pressed={matchName === name} onClick={matchClickACB}>{name}</button>;
  }
  function renderMatchSample() {
    const { keyboard, ...sample } = MATCH_SAMPLES[matchName];
    function noActionACB() {}
    return (
      <MatchSummaryView key={matchName} teams={keyboard ? undefined : MATCH_PLAYERS} {...sample} canLeave headingLevel={4}
        soundOn={!soundOff} onToggleSound={toggleSoundACB} onReplay={noActionACB} onRetry={noActionACB} onBackToLobby={noActionACB} />
    );
  }

  function renderResultSample() {
    // Every sample starts from the first picture: Ada and Sam ready, waiting for Max and Bo.
    const { teams = RACE_TEAMS, readyPlayerIds = ["ada", "sam"], readyWait = READY_WAIT, ...sample } = SCORECARD_SAMPLES[scorecardName];
    return (
      <BetweenRoundsView key={scorecardName} result={{ winner: sample.winner }} series={sample.series} roundNumber={sample.roundNumber}
        teams={teams} readyPlayerIds={readyPlayerIds} readyWait={readyWait}
        waitingForPlayers={sample.waitingForPlayers ?? readyWait?.text} roomError={sample.roomError}
        correctAnswer={sample.correctAnswer} inRoom headingLevel={4}
        soundOn={!soundOff} onToggleSound={toggleSoundACB} onReplay={function noReplayACB() {}} />
    );
  }

  function winnerClickACB(event) { setWinnerName(event.currentTarget.dataset.winner); }
  function renderWinnerButtonCB(name) {
    return <button className="button button-secondary" key={name} type="button" data-winner={name} aria-pressed={winnerName === name} onClick={winnerClickACB}>{name}</button>;
  }
  function winnerPhoneMatchACB() { setWinnerPhoneMatch(!winnerPhoneMatch); }
  function renderWinnerSample() {
    const sample = WINNER_SAMPLES[winnerName];
    const { winner, endCause, snakeLengths, modeId, correctAnswer, seconds = 7 } = sample;
    const room = sample.room ?? (winnerPhoneMatch ? {} : null);
    // The winner has one round more, as after two rounds that went one each.
    const score = { a: winner === "a" ? 2 : 1, b: winner === "b" ? 2 : 1 };
    return (
      <RoundWinnerView key={winnerName} result={{ winner, endCause, score }} snakeLengths={snakeLengths} modeId={modeId}
        roundNumber={3} correctAnswer={correctAnswer} seconds={seconds} soundOn={!soundOff} onToggleSound={toggleSoundACB}
        headingLevel={4} inRoom={Boolean(room)} {...room} onReplay={function noReplayACB() {}} />
    );
  }

  function triviaClickACB(event) { setTriviaName(event.currentTarget.dataset.trivia); }
  function renderTriviaButtonCB(name) {
    return <button className="button button-secondary" key={name} type="button" data-trivia={name} aria-pressed={triviaName === name} onClick={triviaClickACB}>{name}</button>;
  }
  // Every sample is in a room with the planets question unless it says otherwise. Only the keyboard demo has no room.
  function renderTriviaSample() {
    const sample = TRIVIA_SAMPLES[triviaName];
    return (
      <TriviaView key={triviaName} result={{ score: { a: 3, b: 3 } }} roundNumber={1} inRoom={!sample.keyboard}
        soundOn={!soundOff} onToggleSound={toggleSoundACB} triviaStatus="done" triviaQuestion={PLANETS} directions={DIRECTIONS}
        teams={TRIVIA_TEAMS} keyGroups={TRIVIA_KEYS} headingLevel={4} retryIn={0}
        onRetry={function noRetryACB() {}} onAcceptTie={sample.keyboard ? undefined : function noDrawACB() {}} {...sample} />
    );
  }

  // Each sample has its name above the lane, so the lanes can be compared one by one.
  function renderLaneSampleCB(sample) {
    return (
      <li key={sample.label} className="gallery-trivia-lane">
        <p className="gallery-note">{sample.label}</p>
        <ol className="gallery-trivia-lane-box">
          <TriviaLane answer={sample.answer} direction={sample.direction} wrong={sample.wrong} snakes={sample.snakes} />
        </ol>
      </li>
    );
  }

  // A button that waits keeps waiting until Reset, so the pending state can be looked at without a timer.
  function pendingButtonACB() { setButtonPending(true); }
  function resetPendingButtonACB() { setButtonPending(false); }

  function introModeClickACB(event) { setIntroModeId(event.currentTarget.dataset.mode); }
  function introRevealACB() { setIntroReveal(!introReveal); }
  function renderIntroModeButtonCB(mode) {
    return <button className="button button-secondary" key={mode.id} type="button" data-mode={mode.id} aria-pressed={introModeId === mode.id} onClick={introModeClickACB}>{mode.label}</button>;
  }
  function isIntroModeCB(mode) { return mode.id === introModeId; }
  function trackClickACB(event) { setTrack(event.currentTarget.dataset.track); }
  function stopMusicACB() { setTrack(null); }
  function lastTenLayerACB() { setLastTenLayer(!lastTenLayer); }
  function soundTeamChangeACB(event) { setSoundTeam(event.target.value); }
  function soundClickACB(event) {
    const kind = event.currentTarget.dataset.sound;
    addEvent({ kind, team: soundTeam });
    setLastSound(kind + " · Team " + soundTeam.toUpperCase());
  }

  // The model works out where the ability happens (the head, the apple, the flag beside the head...), and the board
  // draws it (#272, #656). The sound test buttons use the chosen team voice, the board buttons the chosen acting team.
  function playAction(action, team, missed = false) {
    const body = snakes.find(function isActingTeamCB(snake) { return snake.team === team; }).body;
    if (missed) addEvent(props.missEvent(action, team, body));
    else addEvent({ ...props.actionEvent(action, team, body), actionId: action });
  }

  // The cooldown ring fills one tick at a time, like the snapshot the TV gets from the model, then the badge pops.
  useEffect(function stepCooldownACB() {
    if (!cooldown) return undefined;
    const timer = setTimeout(function nextTickACB() {
      setCooldown(cooldown.ticks < COOLDOWN_TICKS ? { ...cooldown, ticks: cooldown.ticks + 1 } : null);
    }, props.tickMs);
    return function stopCooldownACB() { clearTimeout(timer); };
  }, [cooldown, props.tickMs]);

  function cooldownSlots(team) {
    const ids = ["dash", "hook"];
    return ids.map(function slotCB(id) {
      const resting = cooldown?.team === team && cooldown.ids.includes(id);
      const ready = !resting || cooldown.ticks >= COOLDOWN_TICKS;
      return { id, icon: SAMPLE_ICONS[id], state: ready ? "ready" : "cooldown", cooldownProgress: resting ? cooldown.ticks / COOLDOWN_TICKS : 0 };
    });
  }
  function cooldownClickACB(event) {
    const ids = event.currentTarget.dataset.ids.split(",");
    const team = boardTeam === "b" ? "b" : "a";
    ids.forEach(function missCB(id) { playAction(id, team, true); });
    setCooldown({ team, ids, ticks: 0 });
  }
  function clashClickACB() {
    setSnakes(CLASH_SNAKES);
    CLASH_SNAKES.forEach(function clashCB(snake) {
      const hook = props.actionEvent("hook", snake.team, snake.body);
      addEvent({ ...hook, kind: "action-clash", actionId: "hook", reason: "clash", apple: CLASH_APPLE });
    });
    const text = "Both teams hooked the same apple.";
    setLastBoardAction(function nextActionCB(previous) { return { text, count: previous.count + 1 }; });
  }
  function actionClickACB(event) {
    const { action, label } = event.currentTarget.dataset;
    playAction(action, soundTeam);
    setLastSound("Team " + soundTeam.toUpperCase() + " used " + label);
  }
  function boardActionClickACB(event) {
    const { action, label, missed } = event.currentTarget.dataset;
    const teams = boardTeam === "both" ? ["a", "b"] : [boardTeam];
    teams.forEach(function playForTeamCB(team) { playAction(action, team, Boolean(missed)); });
    setLastSound(BOARD_TEAMS[boardTeam] + (missed ? " missed " : " used ") + label);
    // Written out too, so the preview says what happened with sound off and reduced motion.
    // The count changes on every press, so a screen reader announces a repeated action too.
    const text = BOARD_TEAMS[boardTeam] + (missed ? " missed " : " used ") + label + ".";
    setLastBoardAction(function nextActionCB(previous) { return { text, count: previous.count + 1 }; });
  }
  function boardTeamClickACB(event) { setBoardTeam(event.currentTarget.dataset.team); }

  function renderBoardTeamButtonCB([team, name]) {
    return (
      <button className="button button-secondary" key={team} type="button" data-team={team} aria-pressed={boardTeam === team}
        onClick={boardTeamClickACB}>{name}</button>
    );
  }
  function renderBoardActionButtonCB(action) {
    return (
      <span className="gallery-row" key={action.id}>
        <button className="button button-secondary" type="button" data-action={action.id}
          data-label={action.label} onClick={boardActionClickACB}>
          {"Show " + action.label}
        </button>
        <button className="button button-secondary" type="button" data-action={action.id}
          data-label={action.label} data-missed="true" onClick={boardActionClickACB}>
          {action.label + " misses"}
        </button>
      </span>
    );
  }
  function renderBoardActionsCB(group, index) {
    const labelId = "gallery-board-actions-" + index;
    return (
      <div className="gallery-action-group" key={group.mode} role="group" aria-labelledby={labelId}>
        <span className="gallery-action-mode" id={labelId}>{group.mode}</span>
        <div className="gallery-row">{group.actions.map(renderBoardActionButtonCB)}</div>
      </div>
    );
  }

  function renderActionButtonCB(action) {
    return (
      <button className="button button-secondary" key={action.id} type="button" data-action={action.id} data-label={action.label}
        onClick={actionClickACB} disabled={soundOff}>{action.label}</button>
    );
  }
  function renderModeActionsCB(group, index) {
    const labelId = "gallery-actions-" + index;
    return (
      <div className="gallery-action-group" key={group.mode} role="group" aria-labelledby={labelId}>
        <span className="gallery-action-mode" id={labelId}>{group.mode}</span>
        <div className="gallery-row">{group.actions.map(renderActionButtonCB)}</div>
      </div>
    );
  }

  function renderTrackButtonCB(name) {
    return <button className="button button-secondary" key={name} type="button" data-track={name} aria-pressed={track === name} onClick={trackClickACB}>{name}</button>;
  }
  function renderSoundButtonCB(name) {
    return <button className="button button-secondary" key={name} type="button" data-sound={name} onClick={soundClickACB} disabled={soundOff}>{name}</button>;
  }

  const tvSamples = (
    <>
      <section className="gallery-section gallery-tv" aria-labelledby="gallery-scoreboard">
        <h3 id="gallery-scoreboard">Scoreboard</h3>
        <p className="gallery-note">The room game's bar floats on the board. A used action is crossed out, one that is cooling down is dimmed. The event pill under it appears when you press an effect or action button further down.</p>
        <div className="gallery-tv-scoreboards">{TV_SCOREBOARDS.map(renderTvScoreboardCB)}</div>
        <p className="gallery-note">The score bar above the keyboard board. A tie says "Tied" in words, and the clock turns to a warning in the last 10 seconds.</p>
        <div className="gallery-row" role="group" aria-label="Scoreboard state">
          {Object.keys(SCOREBOARD_SAMPLES).map(renderScoreboardButtonCB)}
        </div>
        <ScoreBar key={scoreboardName} {...SCOREBOARD_SAMPLES[scoreboardName]} />
      </section>

      <section className="gallery-section gallery-tv" aria-labelledby="gallery-race">
        <h3 id="gallery-race">Snake race</h3>
        <p className="gallery-note">The match between rounds: each win moves a team's snake one step closer to the trophy. First to 1, 2, 3 and 4 wins. The round winner's snake slides in once.</p>
        <div className="gallery-races">{RACE_SAMPLES.map(renderRaceCB)}</div>
      </section>

      <section className="gallery-section gallery-tv" aria-labelledby="gallery-scorecard">
        <h3 id="gallery-scorecard">Between rounds</h3>
        <p className="gallery-note">The match as a snake race to the trophy, with who is ready for the vote. The sample is as big as the window, as on the TV: scroll until it fills the screen.</p>
        <div className="gallery-row" role="group" aria-label="Result state">
          {Object.keys(SCORECARD_SAMPLES).map(renderScorecardButtonCB)}
        </div>
        <div className="gallery-full-screen">{renderResultSample()}</div>
      </section>

      <section className="gallery-section gallery-tv" aria-labelledby="gallery-match">
        <h3 id="gallery-match">Match end</h3>
        <p className="gallery-note">After the last round of a match. The phones vote on what to play next. The sample is as big as the window, as on the TV: scroll until it fills the screen.</p>
        <div className="gallery-row" role="group" aria-label="Match end state">
          {Object.keys(MATCH_SAMPLES).map(renderMatchButtonCB)}
        </div>
        <div className="gallery-full-screen">{renderMatchSample()}</div>
      </section>

      <section className="gallery-section gallery-tv" aria-labelledby="gallery-winner">
        <h3 id="gallery-winner">Round winner</h3>
        <p className="gallery-note">After a round, for each way a round can end. Keyboard play counts down to the next round. A phone match has no clock, links back to the lobby and shows the race (Between rounds, above) after five seconds. The sample is as big as the window, as on the TV: scroll until it fills the screen.</p>
        <div className="gallery-row" role="group" aria-label="Round winner state">
          {Object.keys(WINNER_SAMPLES).map(renderWinnerButtonCB)}
        </div>
        <div className="gallery-row">
          <button className="button button-secondary" type="button" aria-pressed={winnerPhoneMatch} onClick={winnerPhoneMatchACB}>Phone match</button>
        </div>
        <div className="gallery-full-screen">{renderWinnerSample()}</div>
      </section>

      <section className="gallery-section gallery-tv" aria-labelledby="gallery-trivia">
        <h3 id="gallery-trivia">Trivia tie-break</h3>
        <p className="gallery-note">After a tied round, for each picture in issue 634. The sample is as big as the window, as on the TV: scroll until it fills the screen.</p>
        <div className="gallery-row" role="group" aria-label="Trivia state">
          {Object.keys(TRIVIA_SAMPLES).map(renderTriviaButtonCB)}
        </div>
        <div className="gallery-full-screen">{renderTriviaSample()}</div>
      </section>

      <section className="gallery-section gallery-tv" aria-labelledby="gallery-trivia-lanes">
        <h3 id="gallery-trivia-lanes">TriviaLane</h3>
        <p className="gallery-note">One answer of the trivia tie-break with each team's snake: a half for each player who holds it, a dashed box for a teammate who doesn't yet, and the apples still to eat before the answer goes through. The lanes are as wide and tall as on the TV.</p>
        <div className="gallery-full-screen">
          <ol className="gallery-trivia-lanes" aria-label="Trivia lane samples">
            {LANE_SAMPLES.map(renderLaneSampleCB)}
          </ol>
        </div>
      </section>

      <section className="gallery-section" aria-labelledby="gallery-code">
        <h3 id="gallery-code">RoomCode</h3>
        <div className="gallery-tv">
          <RoomCode code="K7M4" />
        </div>
        <div className="gallery-row">
          <RoomCode code="" />
        </div>
      </section>

      <section className="gallery-section" aria-labelledby="gallery-team-snakes">
        <h3 id="gallery-team-snakes">TeamSnake</h3>
        <p className="gallery-note">The TV lobby draws each team as a snake: player 1 is the head, player 2 the tail. With <code>onRemove</code> each player gets a round × button. Bo is being removed, so his × waits. After a match, <code>votedIds</code> shows who has voted and <code>outcome</code> who won: the losing snake is smaller and looks down.</p>
        <div className="gallery-columns gallery-snakes">
          <TeamSnake team="a" players={[]} />
          <TeamSnake team="b" players={[AYA]} onRemove={function noRemoveACB() {}} />
          <TeamSnake team="a" players={[BO, LONG_NAME]} removingId={BO.id} removeDisabled onRemove={function noRemoveACB() {}} />
          <TeamSnake team="b" players={[WIDE_NAME, AYA]} onRemove={function noRemoveACB() {}} />
          <TeamSnake team="a" players={[AYA, BO]} votedIds={[AYA.id]} outcome="won" />
          <TeamSnake team="b" players={[LONG_NAME, BO]} votedIds={[LONG_NAME.id]} outcome="lost" />
        </div>
      </section>
    </>
  );

  const phoneSamples = (
    <>
      <GallerySnakes {...props.ownSnakes} />
      <GalleryPoints {...props.points} />
      <GalleryController />

      <section className="gallery-section" aria-labelledby="gallery-buttons">
        <h3 id="gallery-buttons">Buttons</h3>
        <p className="gallery-note">One primary button per screen. A disabled button has its reason next to it, and a waiting button says what it is doing.</p>
        <div className="gallery-action-group" role="group" aria-labelledby="gallery-buttons-ready">
          <span className="gallery-action-mode" id="gallery-buttons-ready">Ready</span>
          <div className="gallery-row">
            <button className="button" type="button">Join room</button>
            <button className="button button-secondary" type="button">Switch team</button>
            <button className="button button-text" type="button">Leave room</button>
          </div>
        </div>
        <div className="gallery-action-group" role="group" aria-labelledby="gallery-buttons-disabled">
          <span className="gallery-action-mode" id="gallery-buttons-disabled">Disabled</span>
          <div className="gallery-row">
            <button className="button" type="button" disabled>Start round</button>
            <button className="button button-secondary" type="button" disabled>Switch team</button>
            <button className="button button-text" type="button" disabled>Leave room</button>
          </div>
          <StatusMessage kind="waiting">Waiting for 2 more players…</StatusMessage>
        </div>
        <div className="gallery-action-group" role="group" aria-labelledby="gallery-buttons-waiting">
          <span className="gallery-action-mode" id="gallery-buttons-waiting">Waiting</span>
          <div className="gallery-row">
            <button className="button" type="button" onClick={pendingButtonACB} disabled={buttonPending} aria-busy={buttonPending}>
              {buttonPending ? "Creating room…" : "Create room"}
            </button>
            <button className="button button-text" type="button" onClick={resetPendingButtonACB} disabled={!buttonPending}>Reset</button>
          </div>
        </div>
      </section>

      <section className="gallery-section" aria-labelledby="gallery-status">
        <h3 id="gallery-status">Status messages</h3>
        <StatusMessage kind="loading">Joining room K7M4…</StatusMessage>
        <StatusMessage kind="waiting">Waiting for 2 more players…</StatusMessage>
        <StatusMessage kind="searching">Checking the weather in Stockholm…</StatusMessage>
        <StatusMessage kind="empty">No games yet. Join a room to play your first one.</StatusMessage>
        <StatusMessage kind="success">You're in. Pick a team.</StatusMessage>
        <StatusMessage kind={retryKind} onRetry={retryACB}>
          {retryKind === "error" ? "Couldn't reach the room. Check your internet connection before you try again." : "Trying again…"}
        </StatusMessage>
      </section>

      <section className="gallery-section" aria-labelledby="gallery-notification">
        <h3 id="gallery-notification">Notification pill</h3>
        <p className="gallery-note">Confirms a one-off action in the bottom-left corner, then leaves after three seconds. Press again while it shows: it stays put and the three seconds start over.</p>
        <div className="gallery-row">
          <button className="button button-secondary" type="button" onClick={showSavedACB}>Show notification</button>
          <button className="button button-secondary" type="button" onClick={showLongNotificationACB}>Show long notification</button>
        </div>
      </section>

      <section className="gallery-section" aria-labelledby="gallery-teams">
        <h3 id="gallery-teams">TeamChip and TeamRoster</h3>
        <div className="gallery-row">
          <TeamChip team="a" />
          <TeamChip team="b" />
          <TeamChip team="a">Aya + Bo</TeamChip>
        </div>
        <div className="gallery-columns">
          <TeamRoster team="a" players={[]} />
          <TeamRoster team="b" players={[AYA]} youId="u1" />
          <TeamRoster team="a" players={[BO, LONG_NAME]} />
        </div>
      </section>

      <section className="gallery-section" aria-labelledby="gallery-code-input">
        <h3 id="gallery-code-input">RoomCodeInput</h3>
        <form className="gallery-form">
          <RoomCodeInput value={typedCode} onCodeChange={setTypedCode} />
          <p className="gallery-note">The parent gets <code>onCodeChange("{typedCode}")</code>. Try pasting "k7m4".</p>
        </form>
      </section>

      <section className="gallery-section" aria-labelledby="gallery-image-skeleton">
        <h3 id="gallery-image-skeleton">ImageSkeleton</h3>
        <ImageSkeleton
          className="gallery-image-sample"
          src="/pushpull-icon-512.png"
          alt="Push/Pull app icon"
          pending={imagePreviewPending}
        />
        <div className="gallery-row">
          <button className="button button-secondary" type="button" onClick={replayImageLoadingACB} disabled={imagePreviewPending} aria-busy={imagePreviewPending}>
            {imagePreviewPending ? "Loading image…" : "Replay image loading"}
          </button>
        </div>
      </section>
    </>
  );

  const boardSamples = (
    <>
      <section className="gallery-section gallery-tv" aria-labelledby="gallery-score">
        <h3 id="gallery-score">ScoreBar, GameBoard and Countdown</h3>
        <ScoreBar
          scoreA={score.a}
          scoreB={score.b}
          title="Double Snake · Round 2"
          secondsLeft={secondsLeft}
        />
        <div className="gallery-pickup-preview">
          <LuckyBoxNotice event={luckyPreview} box={!luckyPreview && SAMPLE_BOX} refill={luckyPreview?.outcome === "refill"} />
          <div className="gallery-board">
            <GameBoard columns={props.columns} rows={props.rows} snakes={snakes}
              apples={luckyPreview?.outcome === "appleDelivery" ? DELIVERED_APPLES : SAMPLE_APPLES}
              box={luckyPreview ? null : SAMPLE_BOX}
              effects={events.filter(function hasPositionCB(event) { return event.x !== undefined; })}
              inputs={SAMPLE_INPUTS} weather={SAMPLE_WEATHER[weatherName]} tickMs={props.tickMs}
              abilities={{ a: cooldownSlots("a"), b: cooldownSlots("b") }}
              label={snakes.map(describeSnakeCB).join(", ")} />
            {revealRun > 0 && (
              <ModeIntro goal="Reach five apples first, or lead when time runs out." rule="Race for the apples."
                actions={SAMPLE_INTRO_ACTIONS} headingLevel={4}>
                {!COUNTDOWN_STEPS[countdownStep] && <ModeTransition key={revealRun} modeId="orchard-sprint" />}
              </ModeIntro>
            )}
            <Countdown value={COUNTDOWN_STEPS[countdownStep]} introKey={introRun || null} />
          </div>
        </div>
        <p className="gallery-note">What comes out of a crate: the eight Lucky Box results, the action crate's two refills and two results that change nothing. The acting team below opens it. Each result pops up once beside the crate, shows the change where it happens and stands still for about a second.</p>
        <div className="gallery-row" role="group" aria-label="Crate results">{CRATE_SAMPLES.map(renderCrateButtonCB)}</div>
        <div className="gallery-row">
          <button className="button button-secondary" type="button" onClick={teamAEatsACB}>Team A eats</button>
          <button className="button button-secondary" type="button" onClick={teamBEatsACB}>Team B eats</button>
          <button className="button button-secondary" type="button" onClick={crashACB}>Crash</button>
          <button className="button button-secondary" type="button" onClick={teamASyncACB}>Team A in sync</button>
          <button className="button button-secondary" type="button" onClick={teamBTugACB}>Team B tug</button>
          <button className="button button-secondary" type="button" onClick={stepSnakesACB}>Step snakes</button>
          <button className="button button-secondary" type="button" onClick={resetBoardACB}>Reset board</button>
          <button className="button button-secondary" type="button" onClick={scoreAACB}>Team A scores</button>
          <button className="button button-secondary" type="button" onClick={scoreBACB}>Team B scores</button>
          <button className="button button-secondary" type="button" onClick={nextSecondACB}>Next second</button>
          <button className="button button-secondary" type="button" onClick={lastTenACB}>Last 10 seconds</button>
          <button className="button button-secondary" type="button" onClick={replayRoundIntroACB}>Replay round intro</button>
          <button className="button button-secondary" type="button" onClick={revealNextModeACB}>Reveal next mode</button>
          <button className="button button-secondary" type="button" onClick={countdownACB}>Next countdown step</button>
        </div>
        <div className="gallery-row" role="group" aria-label="Weather">
          {Object.keys(SAMPLE_WEATHER).map(renderWeatherButtonCB)}
        </div>
        <h4>Abilities on the board</h4>
        <p className="gallery-note">Each ability's hit and miss, as the TV draws them. Pick both teams to see two at once. A miss then rests for 1.2 seconds with a badge on the snake's back. With reduced motion each effect is one still picture, held for a tick.</p>
        <div className="gallery-row" role="group" aria-label="Acting team">
          {Object.entries(BOARD_TEAMS).map(renderBoardTeamButtonCB)}
        </div>
        <div className="gallery-columns">{BOARD_ACTIONS.map(renderBoardActionsCB)}</div>
        <div className="gallery-row" role="group" aria-label="Hook clash and cooldown">
          <button className="button button-secondary" type="button" onClick={clashClickACB}>Both teams hook the same apple</button>
          <button className="button button-secondary" type="button" data-ids="dash" onClick={cooldownClickACB}>Dash cooldown</button>
          <button className="button button-secondary" type="button" data-ids="dash,hook" onClick={cooldownClickACB}>Both cooling down</button>
        </div>
        <EventPill events={events} actions={props.modes.flatMap(function actionsCB(mode) { return mode.actions; })} />
        <p className="gallery-note" role="status">
          {lastBoardAction.count > 0 && lastBoardAction.text + " Preview " + lastBoardAction.count + "."}
        </p>
      </section>

      <GalleryCrashSamples columns={props.columns} rows={props.rows} tickMs={props.tickMs} />

      <GalleryScoreSamples columns={props.columns} rows={props.rows} tickMs={props.tickMs} actionEvent={props.actionEvent} />

      <section className="gallery-section" aria-labelledby="gallery-objectives">
        <h3 id="gallery-objectives">Mode objectives on the board</h3>
        <p className="gallery-note">Each objective has its own shape. Cover the colours: you should still know which cell to aim for.</p>
        <div className="gallery-row" role="group" aria-label="Objective weather preview">
          {Object.keys(SAMPLE_WEATHER).map(renderWeatherButtonCB)}
        </div>
        <ul className="gallery-modes gallery-objectives">{OBJECTIVE_STILLS.map(renderObjectiveStillCB)}</ul>
      </section>
    </>
  );

  const introMode = props.modes.find(isIntroModeCB);
  const transitionSamples = (
    <>
      <GalleryScreenChange mode={previews[0]} />

      <section className="gallery-section gallery-tv" aria-labelledby="gallery-mode-intro">
        <h3 id="gallery-mode-intro">ModeIntro and ModeTransition</h3>
        <p className="gallery-note">The rules card before each round, with each mode's own goal, rule and actions. Show the next-mode reveal to see the card between two modes. The board above also replays the countdown.</p>
        <div className="gallery-row" role="group" aria-label="Mode">
          {props.modes.map(renderIntroModeButtonCB)}
        </div>
        <div className="gallery-row">
          <button className="button button-secondary" type="button" aria-pressed={introReveal} onClick={introRevealACB}>Show next-mode reveal</button>
        </div>
        <div className="gallery-board">
          <GameBoard columns={props.columns} rows={props.rows} tickMs={props.tickMs} snakes={[]} label="An empty board under the rules card" />
          <ModeIntro goal={introMode.goal} rule={introMode.rule} actions={introMode.actions} headingLevel={4}>
            {/* Keyed by mode, so the reveal plays again when another mode is picked. */}
            {introReveal && <ModeTransition key={introMode.id} modeId={introMode.id} />}
          </ModeIntro>
        </div>
      </section>

      <section className="gallery-section" aria-labelledby="gallery-mode-art">
        <h3 id="gallery-mode-art">Mode art</h3>
        <p className="gallery-note">One still per mode for the mode picker and intro. Cover the names: each picture should show its mode's rule.</p>
        <ul className="gallery-modes">{MODE_STILLS.map(renderModeStillCB)}</ul>
      </section>
    </>
  );

  const soundSamples = (
    <section className="gallery-section" aria-labelledby="gallery-sound">
      <h3 id="gallery-sound">Sound tests</h3>
      <p className="gallery-note">Choose a track or effect to hear it. The board tests play sounds too.</p>
      <div className="gallery-row">
        <SoundToggle muted={soundOff} onToggle={toggleSoundACB} />
      </div>
      <h4>Music</h4>
      <div className="gallery-row">
        {TRACKS.map(renderTrackButtonCB)}
        <button className="button button-secondary" type="button" onClick={stopMusicACB}>Stop music</button>
        <button className="button button-secondary" type="button" aria-pressed={lastTenLayer} onClick={lastTenLayerACB}>Round music: last 10 seconds</button>
      </div>
      <h4>Effects</h4>
      <label className="gallery-sound-team">
        <span>Team voice</span>
        <select value={soundTeam} onChange={soundTeamChangeACB}>
          <option value="a">Team A</option>
          <option value="b">Team B</option>
        </select>
      </label>
      <div className="gallery-row">
        {SOUND_NAMES.filter(isEventSoundCB).map(renderSoundButtonCB)}
      </div>
      <h4>Mode actions</h4>
      <p className="gallery-note">The TV plays one of these when a team's action goes through. Turn on round music and its last 10 seconds to hear them in the mix.</p>
      <div className="gallery-columns">
        {MODE_ACTIONS.map(renderModeActionsCB)}
      </div>
      <p className="gallery-note" role="status">
        {soundOff ? "Sound is off." : lastSound && "Last effect: " + lastSound}
      </p>
    </section>
  );

  // The samples of each group, looked up by the group ids the presenter passes.
  const groupSamples = { tv: tvSamples, phone: phoneSamples, board: boardSamples, transitions: transitionSamples, sound: soundSamples };

  function renderGroupLinkCB(group) {
    return <li key={group.id}><a className="button button-secondary" href={"#gallery-group-" + group.id}>{group.title}</a></li>;
  }

  function renderGroupCB(group) {
    const titleId = "gallery-group-" + group.id + "-title";
    return (
      <section className="gallery-group" key={group.id} id={"gallery-group-" + group.id} aria-labelledby={titleId}>
        <div className="gallery-group-header">
          <h2 id={titleId}>{group.title}</h2>
          <p className="gallery-note">{group.note}</p>
        </div>
        <NoScreenNames value>{groupSamples[group.id]}</NoScreenNames>
      </section>
    );
  }

  return (
    <main className="gallery">
      <MusicTrack name={track} intensity={lastTenLayer ? 1 : 0} muted={soundOff} />
      <SoundCues cues={events} />
      <header className="gallery-header">
        <h1>Test components and sound</h1>
        <p>Check every shared state before a pull request. Each group holds sample data, so no room or sign-in is needed.</p>
        <nav aria-label="Gallery groups">
          <ul className="gallery-row gallery-nav">{props.groups.map(renderGroupLinkCB)}</ul>
        </nav>
        <div className="gallery-row">
          <Link className="button button-secondary" to="/demo">Play keyboard demo</Link>
          <Link className="button button-text" to="/">Back to home</Link>
        </div>
      </header>
      {props.groups.map(renderGroupCB)}
    </main>
  );
}
