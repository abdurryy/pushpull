// Model test: an interrupted hosted round preserves the score from completed rounds.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeAutoObservable, runInAction } from "mobx";
import { END_PAUSE_MS, connectMatchPause, demoModel, makeDemoModel } from "../src/model/DemoModel.js";
import { CHECKPOINT_CHASE, DOUBLE_SNAKE, HOT_APPLE, ORCHARD_SPRINT, SWITCHEROO, getRoundMode } from "../src/model/roundModes.js";
import { TICK_MS } from "../src/model/doubleSnakeRules.js";
import { fixture } from "./fixtures/roundMode.js";

function finishWithTeamBLead(game) {
  runInAction(() => {
    game.round.b.growth = 1;
    game.deadline = 0;
  });
  game.tick();
}

test("pausing before timeout freezes the same board, score, action state and remaining time", function (t) {
  let now = 1000;
  const game = makeDemoModel(getRoundMode, async function noTriviaACB() { return null; });
  const room = makeAutoObservable({
    code: "PLAY",
    canStart: true,
    actionHostEpoch: "host",
    liveMatch: { activeRoundId: "round" },
    steering: [null, null, null, null],
    roundPaused: false,
    pauseRequest: null,
    setRoundPaused(paused) {
      this.pauseRequest = paused ? "paused" : "playing";
    },
    completePause(paused) {
      this.roundPaused = paused;
      this.pauseRequest = null;
    },
  });
  t.after(connectMatchPause(game, () => now));
  game.startRound(DOUBLE_SNAKE, null, room, null, "round");
  runInAction(function nearlyExpiredACB() {
    game.deadline = 1080;
    game.matchSeries = { ...game.matchSeries, score: { a: 1, b: 0 } };
    game.round = { ...game.round, score: game.matchSeries.score };
    game.roundActions.a[0].pending = [{ id: "stale-press" }];
    game.roundActions.a[1].charges = 1;
    game.roundActions.a[1].nextTick = 8;
  });
  const board = game.round;
  const score = { ...board.score };
  game.pauseMatch();
  assert.equal(game.matchPaused, true);
  assert.equal(game.seconds, 1);
  assert.deepEqual(game.roundActions.a[0].pending, []);
  assert.equal(game.roundActions.a[1].charges, 1);
  assert.equal(game.roundActions.a[1].nextTick, 8);
  room.completePause(true);
  now = 11_000;
  game.tick(now);
  assert.equal(game.ticks, 0);
  assert.equal(game.round, board);
  assert.deepEqual(game.round.score, score);
  assert.equal(game.modeId, DOUBLE_SNAKE);

  game.resumeMatch();
  assert.equal(game.matchPaused, true, "Keep the clock frozen until the room confirms the resume");
  room.completePause(false);
  assert.equal(game.matchPaused, false);
  assert.equal(game.deadline, 11_080);
  assert.equal(game.roundActions.id, "round");
  game.tick(11_079);
  assert.equal(game.seconds, 1);
  assert.equal(game.ticks, 1);
  game.tick(11_080);
  assert.equal(game.seconds, 0);
});

test("the scripted room verifies shared steering and finishes with a wall collision", function () {
  const game = makeDemoModel();
  const phases = [];
  const room = {
    code: "TEST",
    connected: true,
    canStart: true,
    room: { hostOnline: true },
    steering: [null, null, null, null],
    activeTest: { id: "shared-steering", phase: "ready" },
    reportTestPhase(id, phase) { phases.push([id, phase]); },
  };
  game.startRoomTest(room, room.activeTest.id);
  for (let tick = 0; tick < 15; tick += 1) game.tick();
  assert.deepEqual(phases.map(([, phase]) => phase), ["cancelling", "moving", "finishing", "passed"]);
  assert.deepEqual(game.round.endCause.teams, { a: "wall", b: null });
  assert.deepEqual(game.round.score, { a: 0, b: 1 });
});

test("a crash keeps both snakes' lengths, with growth that hasn't shown on the board yet", function () {
  const game = makeDemoModel();
  assert.equal(game.snakeLengths, null);
  game.startRound(DOUBLE_SNAKE, null);
  assert.deepEqual(game.snakeLengths, { a: 3, b: 3 });
  // Team A is curled up, so one step to the left runs into its own body.
  const curled = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 4, y: 5 }, { x: 4, y: 4 }, { x: 5, y: 4 }];
  runInAction(function curlTeamAACB() {
    game.round = {
      ...game.round, apple: { x: 0, y: 0 }, box: null,
      a: { ...game.round.a, heading: "up", body: curled }, b: { ...game.round.b, growth: 2 },
    };
  });
  game.changeKey("KeyA", true);
  game.changeKey("KeyF", true);
  game.tick(1000);
  game.tick(1000 + END_PAUSE_MS);
  assert.deepEqual(game.roundResult.endCause, { kind: "crash", teams: { a: "self", b: null } });
  assert.deepEqual(game.snakeLengths, { a: 6, b: 5 });
});

// Starts a Double Snake round whose snakes are about to crash, with the clock at 1000 ms.
function startCrashRound(game, room, a, b) {
  game.startRound(DOUBLE_SNAKE, null, room, null, room ? "round" : null);
  runInAction(function placeSnakesACB() {
    game.deadline = 60_000;
    game.round = { ...game.round, apple: { x: 0, y: 8 }, box: null, a, b };
  });
}

test("a crash that ends the round keeps the board up for 1.2 seconds before the winner screen", function () {
  const published = [];
  const room = makeAutoObservable({
    code: "PLAY", canStart: true, steering: ["up", "up", null, null],
    publishRoundResult(id, result) { published.push([id, result.outcome]); },
  });
  const game = makeDemoModel();
  // Rooms respawn after a wall crash, so team A runs into team B's body to end the round.
  startCrashRound(game, room,
    { heading: "right", body: [{ x: 5, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 4 }] },
    { heading: "up", body: [{ x: 6, y: 2 }, { x: 6, y: 3 }, { x: 6, y: 4 }, { x: 6, y: 5 }] });
  runInAction(function steerRightACB() { room.steering = ["right", "right", null, null]; });
  game.tick(1000);
  assert.equal(game.round.outcome, "b");
  assert.equal(game.endPaused, true);
  assert.equal(game.roundResult, null, "The board stays up while the crash plays");
  assert.deepEqual(published, []);
  assert.equal(game.events.some(event => event.kind === "win"), false);
  assert.equal(game.events.find(event => event.kind === "crash").cause, "rival");

  game.tick(1000 + END_PAUSE_MS - TICK_MS);
  assert.equal(game.roundResult, null);
  game.tick(1000 + END_PAUSE_MS);
  assert.equal(game.endPaused, false);
  assert.equal(game.roundResult.winner, "b");
  assert.deepEqual(published, [["round", "b"]]);
  assert.equal(game.events.at(-1).kind, "win");
});

test("a head-on crash keeps the board up for 1.2 seconds before trivia opens", function () {
  const game = makeDemoModel(getRoundMode, async function noTriviaACB() { return null; });
  startCrashRound(game, null,
    { heading: "right", body: [{ x: 5, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 4 }] },
    { heading: "left", body: [{ x: 7, y: 4 }, { x: 8, y: 4 }, { x: 9, y: 4 }] });
  game.changeKey("KeyD", true);
  game.changeKey("KeyH", true);
  game.changeKey("KeyJ", true);
  game.changeKey("ArrowLeft", true);
  game.tick(1000);
  assert.equal(game.round.outcome, "tie");
  assert.equal(game.pendingTie, false);
  assert.equal(game.triviaPromiseState.promise, null);
  game.tick(1000 + END_PAUSE_MS);
  assert.equal(game.pendingTie, true);
  assert.ok(game.triviaPromiseState.promise, "Trivia starts once the pause is over");
});

// A round where each team's next pickup is one step ahead. A tick at 1000 ms with the sticks held takes it.
function startFifthRound(game, modeId, room, changes) {
  game.startRound(modeId, null, room, null, room ? "round" : null);
  runInAction(function placeSnakesACB() {
    game.deadline = 60_000;
    game.round = {
      ...game.round, ...changes,
      a: { heading: "right", body: [{ x: 5, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 4 }] },
      b: { heading: "left", body: [{ x: 10, y: 6 }, { x: 11, y: 6 }, { x: 12, y: 6 }] },
    };
  });
}

test("the fifth apple keeps the board up for 1.2 seconds before the winner screen", function () {
  const published = [];
  const room = makeAutoObservable({
    code: "PLAY", canStart: true, steering: ["right", "right", null, null],
    publishRoundResult(id, result) { published.push([id, result.outcome]); },
  });
  const game = makeDemoModel();
  startFifthRound(game, ORCHARD_SPRINT, room, { apple: { x: 6, y: 4 }, pickups: { a: 4, b: 2 } });
  game.tick(1000);
  assert.equal(game.round.outcome, "a");
  assert.equal(game.endPaused, true);
  assert.equal(game.roundResult, null, "The board stays up while the five apples count");
  assert.deepEqual(published, [], "The phones hear the result when the TV shows it");
  assert.deepEqual(game.events.slice(-3).map(event => event.kind), ["eat", "five", "win"], "The jingle plays with the count");

  game.tick(1000 + END_PAUSE_MS - TICK_MS);
  assert.equal(game.roundResult, null);
  game.tick(1000 + END_PAUSE_MS - 5);
  assert.equal(game.endPaused, false, "A tick that comes a few ms early still ends the pause");
  assert.equal(game.roundResult.winner, "a");
  assert.deepEqual(game.roundResult.score, { a: 1, b: 0 });
  assert.deepEqual(published, [["round", "a"]]);
  assert.equal(game.events.filter(event => event.kind === "win").length, 1, "The jingle plays once");
});

test("both teams claiming their fifth checkpoint keeps the board up for 1.2 seconds before trivia opens", function () {
  const game = makeDemoModel(getRoundMode, async function noTriviaACB() { return null; });
  const rest = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }];
  startFifthRound(game, CHECKPOINT_CHASE, null, {
    course: { a: [...rest, { x: 6, y: 4 }], b: [...rest, { x: 9, y: 6 }] }, progress: { a: 4, b: 4 },
  });
  for (const key of ["KeyD", "KeyH", "KeyJ", "ArrowLeft"]) game.changeKey(key, true);
  game.tick(1000);
  assert.equal(game.round.outcome, "tie");
  assert.equal(game.endPaused, true);
  assert.equal(game.pendingTie, false);
  assert.equal(game.triviaPromiseState.promise, null);
  assert.deepEqual(game.events.slice(-3).map(({ kind, team }) => [kind, team]), [["five", "a"], ["five", "b"], ["tie", undefined]]);
  game.tick(1000 + END_PAUSE_MS);
  assert.equal(game.pendingTie, true);
  assert.ok(game.triviaPromiseState.promise, "Trivia starts once the pause is over");
  assert.equal(game.events.filter(event => event.kind === "tie").length, 1);
});

for (const modeId of [DOUBLE_SNAKE, ORCHARD_SPRINT, CHECKPOINT_CHASE, HOT_APPLE]) {
  test("a " + modeId + " round that ends on time opens the winner screen at once", function () {
    const game = makeDemoModel();
    game.startRound(modeId, null);
    // Team B leads by whatever this mode counts when the clock runs out.
    runInAction(function leadACB() {
      const { round } = game;
      const lead = { a: 1, b: 2 };
      game.round = { ...round, pickups: round.pickups && lead, progress: round.progress && lead, holds: round.holds && lead,
        b: { ...round.b, body: [...round.b.body, round.b.body.at(-1)] } };
      game.deadline = 1000;
    });
    game.tick(1000);
    assert.equal(game.endPaused, false);
    assert.equal(game.roundResult.winner, "b");
  });
}

test("host loss discards the round and the lobby can start it again", function () {
  const room = makeAutoObservable({
    code: "K7M4",
    canStart: true,
    reconnectingHost: false,
    steering: ["left", null, null, null],
  });

  try {
    demoModel.startRound("double-snake", null, room);
    finishWithTeamBLead(demoModel);
    assert.equal(demoModel.round.outcome, "b");
    assert.deepEqual(demoModel.round.score, { a: 0, b: 1 });

    runInAction(function releaseSteeringACB() {
      room.steering = [null, null, null, null];
    });
    demoModel.startRound("double-snake", null, room);
    assert.equal(demoModel.roundNumber, 2);

    runInAction(function disconnectHostACB() {
      room.reconnectingHost = true;
      room.canStart = false;
      demoModel.deadline = performance.now() - 1;
    });
    demoModel.tick();
    assert.equal(demoModel.playing, false);
    assert.equal(demoModel.round, null);
    assert.deepEqual(demoModel.events, []);
    assert.deepEqual(demoModel.interruptedRoomRound.score, { a: 0, b: 1 });

    // The view unmounts when the host returns to the lobby.
    demoModel.leaveDemo();
    runInAction(function reconnectHostACB() {
      room.reconnectingHost = false;
      room.canStart = true;
    });
    demoModel.startRound("double-snake", null, room);
    assert.equal(demoModel.roundNumber, 2);
    assert.deepEqual(demoModel.round.score, { a: 0, b: 1 });
    assert.equal(demoModel.interruptedRoomRound, null);
  } finally {
    demoModel.leaveDemo();
  }
});

test("the keyboard starts an explicitly selected mode and sends both teammates' presses to it", function () {
  const model = makeDemoModel(function selectMode(id) { return id === fixture.id ? fixture : getRoundMode(id); });
  model.startRound(null);
  model.startRound("removed");
  assert.equal(model.round, null);

  const forecast = {
    city: { name: "Stockholm" },
    weather: { precipitation: 1, windSpeed: 3, windDirection: 90, isDay: false },
  };
  model.startRound(fixture.id, forecast);
  assert.equal(model.weather, null);
  model.changeKey("Digit1", true);
  model.changeKey("Digit1", true);
  model.tick();
  assert.equal(model.actionSnapshot.a[0].state, "pending");
  model.changeKey("Digit2", true);
  model.tick();

  assert.equal(model.actionSnapshot.a[0].state, "spent");
  assert.equal(model.actionSnapshot.a[1].state, "ready");
  const event = model.events.find(function actionCB(event) { return event.actionId === "fixture-duo"; });
  assert.equal(event.team, "a");
  assert.deepEqual(model.actionSnapshot.events[event.id], event);
  assert.equal(model.round.fixtureActions, 1);

  runInAction(function expireACB() {
    model.round.a.growth = 1;
    model.deadline = 0;
  });
  model.tick();
  assert.equal(model.round.outcome, "a");
  assert.equal(model.actionSnapshot.active, false);
  assert.deepEqual(model.actionSnapshot.events[event.id], event);

  const firstRound = model.actionSnapshot.id;
  model.startRound(DOUBLE_SNAKE, forecast);
  assert.deepEqual(model.weather, { city: "Stockholm", wet: true, wind: "left", night: true });
  assert.notEqual(model.actionSnapshot.id, firstRound);
  assert.equal(model.mode.id, DOUBLE_SNAKE);
  assert.deepEqual(model.actionSnapshot.a.map(function idCB(slot) { return slot.id; }), ["dash", "hook"]);
  assert.deepEqual(model.actionSnapshot.events, {});
  model.leaveDemo();
});

test("switching from Double Snake to a night-only mode filters out rain and wind", function (t) {
  const forecast = {
    city: { name: "Stockholm" },
    weather: { precipitation: 1, windSpeed: 3, windDirection: 90, isDay: false },
  };
  const model = makeDemoModel();
  t.after(() => model.leaveDemo());
  model.startRound(DOUBLE_SNAKE, forecast);
  assert.deepEqual(model.weather, { city: "Stockholm", wet: true, wind: "left", night: true });
  runInAction(function giveTeamALeadACB() { model.round.a.growth = 1; });
  model.tick(model.deadline);
  assert.equal(model.round.outcome, "a");
  model.startRound("checkpoint-chase", forecast);
  assert.deepEqual(model.weather, { city: "Stockholm", wet: false, wind: null, night: true });
  assert.equal(model.boardWeatherCues.lightCells.length, 2);
});

test("a rainy forecast reaches Orchard Sprint's first apple and filters out wind and night", function (t) {
  t.mock.method(Math, "random", () => 0);
  const model = makeDemoModel();
  const forecast = {
    city: { name: "Stockholm" },
    weather: { precipitation: 1, windSpeed: 3, windDirection: 90, isDay: false },
  };
  try {
    assert.equal(model.startRound(ORCHARD_SPRINT, forecast), true);
    assert.deepEqual(model.weather, { city: "Stockholm", wet: true, wind: null, night: false });
    assert.deepEqual(model.round.apple, { x: (model.mode.columns / 2) - 1, y: 0 });
  } finally {
    model.leaveDemo();
  }
});

test("Hot Apple uses the wind forecast on the fifth game tick", function () {
  const model = makeDemoModel();
  const forecast = {
    city: { name: "Stockholm" },
    weather: { precipitation: 1, windSpeed: 3, windDirection: 90, isDay: false },
  };
  try {
    assert.equal(model.startRound(HOT_APPLE, forecast), true);
    assert.deepEqual(model.weather, { city: "Stockholm", wet: false, wind: "left", night: false });
    const first = { ...model.round.apple };
    for (let tick = 0; tick < 4; tick += 1) model.tick();
    assert.deepEqual(model.round.apple, first);
    model.tick();
    assert.deepEqual(model.round.apple, { x: first.x - 1, y: first.y });
  } finally {
    model.leaveDemo();
  }
});

test("clear weather, rain, wind and night give Double Snake the same movement", function () {
  const mode = getRoundMode(DOUBLE_SNAKE);
  const random = () => 0.99;
  const round = mode.setup(undefined, random);
  const inputs = ["right", "right", "left", "left"];
  const dry = mode.step(round, { inputs, tick: 5, random });
  assert.equal(dry.a.body[0].x, round.a.body[0].x + 1);
  assert.equal(dry.b.body[0].x, round.b.body[0].x - 1);
  for (const weather of [{ wet: true }, { wind: "left" }, { night: true }]) {
    const next = mode.step(round, { inputs, weather, tick: 5, random });
    assert.deepEqual(next.a, dry.a);
    assert.deepEqual(next.b, dry.b);
    if (weather.wind) assert.equal(next.apple.x, dry.apple.x - 1);
  }
});

test("replaying the same board, input and random values produces the same result", function () {
  const mode = getRoundMode(DOUBLE_SNAKE);
  function run() {
    const random = () => 0.1;
    const round = mode.setup(undefined, random);
    return mode.step(round, { inputs: ["right", null, "left", null], weather: { wet: true }, tick: 1, random });
  }
  assert.deepEqual(run(), run());
});

test("a reload in the middle of a round continues from the completed score without a point", function () {
  const room = makeAutoObservable({ code: "Q7RT", canStart: true, reconnectingHost: false, steering: [null, null, null, null] });
  try {
    demoModel.restoreRoomProgress({ code: "Q7RT", score: { a: 2, b: 1 }, roundNumber: 3, interrupted: true });
    assert.deepEqual(demoModel.interruptedRoomRound, { code: "Q7RT", score: { a: 2, b: 1 }, roundNumber: 3 });

    demoModel.startRound(DOUBLE_SNAKE, null, room);
    assert.equal(demoModel.roundNumber, 4);
    assert.deepEqual(demoModel.round.score, { a: 2, b: 1 });
    // While the replayed round runs, a second reload would replay it again from the same score.
    assert.deepEqual(demoModel.roomProgress, { code: "Q7RT", score: { a: 2, b: 1 }, roundNumber: 3, interrupted: true });
  } finally {
    demoModel.leaveDemo();
    demoModel.interruptedRoomRound = null;
  }
});

test("a reload between rounds keeps the score and the next round number, even after leaving the board", function () {
  const room = makeAutoObservable({ code: "Q7RT", canStart: true, reconnectingHost: false, steering: [null, null, null, null] });
  try {
    demoModel.restoreRoomProgress({ code: "Q7RT", score: { a: 0, b: 2 }, roundNumber: 2, interrupted: false });
    assert.equal(demoModel.interruptedRoomRound, null);
    // "Back to room" before the next round must not lose the restored score.
    demoModel.leaveDemo();
    demoModel.startRound(DOUBLE_SNAKE, null, room);
    assert.equal(demoModel.roundNumber, 3);
    assert.deepEqual(demoModel.round.score, { a: 0, b: 2 });
    assert.equal(demoModel.restoredRoomRound, null);
  } finally {
    demoModel.leaveDemo();
  }
});

test("a keyboard round running during the reload check does not lose the restored score", function () {
  const room = makeAutoObservable({ code: "Q7RT", canStart: true, reconnectingHost: false, steering: [null, null, null, null] });
  try {
    demoModel.startRound(DOUBLE_SNAKE, null);
    demoModel.restoreRoomProgress({ code: "Q7RT", score: { a: 1, b: 2 }, roundNumber: 3, interrupted: false });
    demoModel.leaveDemo();
    demoModel.startRound(DOUBLE_SNAKE, null, room);
    assert.equal(demoModel.roundNumber, 4);
    assert.deepEqual(demoModel.round.score, { a: 1, b: 2 });
  } finally {
    demoModel.leaveDemo();
    demoModel.restoredRoomRound = null;
  }
});

test("a restored score stays with its own room, so a new room starts at 0-0", function () {
  const newRoom = makeAutoObservable({ code: "N3WR", canStart: true, reconnectingHost: false, steering: [null, null, null, null] });
  try {
    demoModel.restoreRoomProgress({ code: "Q7RT", score: { a: 2, b: 1 }, roundNumber: 3, interrupted: false });
    demoModel.startRound(DOUBLE_SNAKE, null, newRoom);
    assert.equal(demoModel.roundNumber, 1);
    assert.deepEqual(demoModel.round.score, { a: 0, b: 0 });
  } finally {
    demoModel.leaveDemo();
    demoModel.restoredRoomRound = null;
  }
});

test("a round calls out a team pulling apart once, and a team pushing together after a few ticks", function () {
  const model = makeDemoModel();
  model.startRound(DOUBLE_SNAKE, null);
  // Keep pickups away from the straight path so a random crate cannot trim the body used in the assertion.
  runInAction(function placePickupsACB() {
    model.round = { ...model.round, apple: { x: 0, y: 0 }, box: { x: 1, y: 0 } };
  });
  // Team A: W (up) and G (down) pull apart. Team B: both push the way the snake already goes.
  const bKeys = { up: ["KeyI", "ArrowUp"], left: ["KeyJ", "ArrowLeft"], down: ["KeyK", "ArrowDown"], right: ["KeyL", "ArrowRight"] };
  ["KeyW", "KeyG", ...bKeys[model.round.b.heading]].forEach(function pressCB(code) { model.changeKey(code, true); });
  for (let tick = 0; tick < 6; tick += 1) model.tick();
  const moments = model.events.filter(function momentCB(event) { return event.kind === "tug" || event.kind === "sync"; });
  assert.deepEqual(moments.map(function kindCB(event) { return event.kind + ":" + event.team; }), ["tug:a", "sync:b"]);
  // The moment is drawn where the head was on the fourth tick, two cells behind the head now.
  assert.deepEqual({ x: moments[1].x, y: moments[1].y }, { x: model.round.b.body[2].x, y: model.round.b.body[2].y });
  model.leaveDemo();
});

test("a hosted best-of-five stops at three wins and a deliberate replay starts a fresh match", function () {
  const game = makeDemoModel();
  const room = { code: "M5CH", canStart: true, steering: ["left", null, null, null] };
  game.setMatchLength(5);
  game.startRound(DOUBLE_SNAKE, null, room);
  for (let win = 1; win <= 3; win += 1) {
    finishWithTeamBLead(game);
    assert.deepEqual(game.round.score, { a: 0, b: win });
    if (win < 3) game.playNextRound();
  }
  assert.equal(game.matchSeries.winner, "b");
  assert.equal(game.roundNumber, 3);
  game.tick(game.deadline + 20000);
  assert.equal(game.playing, false);
  assert.equal(game.matchSeries.results.length, 3);

  game.playNextRound();
  assert.equal(game.roundNumber, 1);
  assert.deepEqual(game.round.score, { a: 0, b: 0 });
  assert.deepEqual(game.matchSeries.results, []);
});

test("hosted results wait past their former deadline until the room can open a vote", function () {
  const game = makeDemoModel();
  let votes = 0;
  const room = makeAutoObservable({
    code: "R3DY",
    canStart: true,
    canOpenVote: false,
    steering: [null, null, null, null],
    openRoundVote() { votes += 1; return true; },
  });
  game.startRound(DOUBLE_SNAKE, null, room);
  finishWithTeamBLead(game);
  const afterDeadline = game.resultsUntil + 30_000;
  game.tick(afterDeadline);
  assert.equal(votes, 0, "The TV stays on the scoreboard while Kim is waiting");

  runInAction(function readyAcknowledgedACB() { room.canOpenVote = true; });
  game.tick(afterDeadline);
  game.tick(afterDeadline);
  assert.equal(votes, 1, "The fourth Ready starts one vote even when the game clock ticks twice");
});

// A best-of-3 phone match after round 1, where the vote opens only when room.canOpenVote is true.
function hostedRoundOver(canOpenVote) {
  const room = makeAutoObservable({
    code: "W1NR",
    canStart: true,
    canOpenVote,
    votes: 0,
    steering: [null, null, null, null],
    openRoundVote() { this.votes += 1; return true; },
  });
  const game = makeDemoModel();
  game.setMatchLength(3);
  game.startRound(DOUBLE_SNAKE, null, room);
  finishWithTeamBLead(game);
  return { game, room, shownAt: game.resultsUntil - 10_000 };
}

test("a phone match shows the round winner for five seconds, then the race, and waits for every Ready", function () {
  const { game, room, shownAt } = hostedRoundOver(false);
  assert.equal(game.showsRoundWinner, true);
  game.tick(shownAt + 4_900);
  assert.equal(game.showsRoundWinner, true, "The winner and the reason stay up for five seconds");
  assert.ok(game.roundResult.endCause, "The reason for the win is still there to show");
  game.tick(shownAt + 5_000);
  assert.equal(game.showsRoundWinner, false, "Then the race to the trophy");
  game.tick(shownAt + 30_000);
  assert.equal(game.showsRoundWinner, false);
  assert.equal(room.votes, 0, "Three of four ready still wait after 30 seconds");
  assert.equal(game.roundResult.winner, "b");
});

test("in a phone match the last Ready opens the vote at once, even on the winner screen", function () {
  const { game, room, shownAt } = hostedRoundOver(false);
  game.tick(shownAt + 1_000);
  runInAction(function fourthReadyACB() { room.canOpenVote = true; });
  game.tick(shownAt + 2_000);
  assert.equal(room.votes, 1);
  assert.equal(game.showsRoundWinner, true, "No clock holds the vote back for the race");
});

test("keyboard play keeps the winner screen for all ten seconds, then starts the next round", function () {
  const game = makeDemoModel();
  game.startRound(DOUBLE_SNAKE, null);
  finishWithTeamBLead(game);
  const shownAt = game.resultsUntil - 10_000;
  game.tick(shownAt + 9_000);
  assert.equal(game.showsRoundWinner, true);
  assert.equal(game.resultSeconds, 1);
  assert.equal(game.playing, false);
  game.tick(shownAt + 10_000);
  assert.equal(game.playing, true);
  assert.equal(game.roundNumber, 2);
});

test("the hosted rematch keeps the result visible until a fresh round resets the score and actions", function () {
  const game = makeDemoModel();
  const finishes = [];
  const rematches = [];
  const room = {
    code: "RPLY",
    canStart: true,
    steering: ["left", null, null, null],
    finishVotedRound(id, completed) { finishes.push([id, completed]); },
    rematch(forecast) { rematches.push(forecast); return true; },
  };
  game.setMatchLength(1);
  game.startRound(DOUBLE_SNAKE, null, room, null, "previous-round");
  finishWithTeamBLead(game);
  assert.deepEqual(finishes, [["previous-round", true]]);
  assert.equal(game.rematch(), true);
  assert.deepEqual(rematches, [null]);
  assert.deepEqual(game.round.score, { a: 0, b: 1 });
  assert.equal(game.roundActions.id, "previous-round");

  room.steering = [null, null, null, null];
  game.startRound(DOUBLE_SNAKE, null, room, null, "rematch-round");
  assert.equal(game.remoteRoom.code, "RPLY");
  assert.equal(game.modeId, DOUBLE_SNAKE);
  assert.equal(game.roundNumber, 1);
  assert.deepEqual(game.round.score, { a: 0, b: 0 });
  assert.equal(game.roundActions.id, "rematch-round");
  assert.deepEqual(game.inputs, [null, null, null, null]);
});

test("a rematch ignores a score recovered from legacy room progress", function () {
  const game = makeDemoModel();
  const room = {
    code: "RPLY",
    canStart: true,
    votedRound: { rematchOf: "completed-round", bestOf: 5 },
    claimVotedRound(id, modeId) { return id === "rematch-round" && modeId === DOUBLE_SNAKE; },
  };
  game.restoreRoomProgress({ code: room.code, score: { a: 2, b: 3 }, roundNumber: 5 });

  assert.equal(game.startRound(DOUBLE_SNAKE, null, room, null, "rematch-round"), true);
  assert.equal(game.roundNumber, 1);
  assert.deepEqual(game.round.score, { a: 0, b: 0 });
  assert.equal(game.matchSeries.bestOf, 5);
  assert.deepEqual(game.matchSeries.results, []);
  assert.equal(game.matchSeries.playlist, undefined);
});

test("a round counts what each player does, with Switcheroo's reversed stick turned the right way", function () {
  const game = makeDemoModel();
  const room = makeAutoObservable({ code: "CNTS", canStart: true, steering: ["up", "up", null, null] });
  game.startRound(DOUBLE_SNAKE, null, room);
  function tick(...sticks) {
    runInAction(function steerACB() { if (sticks.length) room.steering = [...sticks, null, null]; });
    game.tick(game.deadline - 50000);
  }
  tick();
  tick("up", "left");
  tick("up", "up");
  assert.deepEqual([game.playerStats.a1.pulls, game.playerStats.a2.pulls, game.playerStats.a2.fixes], [0, 1, 1]);
  game.leaveDemo();

  // The first seat's stick is reversed from tick 24, so holding still starts the pulling for that player.
  game.startRound(SWITCHEROO, null, room);
  assert.deepEqual(game.playerStats, {});
  runInAction(function reversedNextACB() { game.ticks = 22; });
  tick();
  assert.equal(game.playerStats.a1.pulls, 0);
  tick();
  assert.equal(game.teamInputs.a[0], "down");
  assert.deepEqual([game.playerStats.a1.pulls, game.playerStats.a2.pulls], [1, 0]);
});

test("a finished room round shares its outcome, apples and cancels with the phones once", function () {
  const game = makeDemoModel();
  const shared = [];
  const room = {
    code: "SHRE",
    canStart: true,
    steering: ["left", "right", "up", null],
    roundActionSeats: { a: ["s1:ada", "s2:max"], b: ["s3:bo", "s4:kim"] },
    publishRoundResult(id, result) { shared.push([id, result]); },
  };
  game.startRound(DOUBLE_SNAKE, null, room, null, "shared-round");
  // Team A pulls apart for two ticks in a row, which is one cancel.
  game.tick(game.deadline - 50000);
  game.tick(game.deadline - 49000);
  runInAction(function aLeadsACB() { game.appleCounts = { a: 3, b: 1 }; });
  room.steering = ["left", null, null, null];
  finishWithTeamBLead(game);
  assert.equal(shared.length, 1);
  const [[id, { players, ...result }]] = shared;
  assert.equal(id, "shared-round");
  assert.deepEqual(result, {
    outcome: "b",
    teams: { a: { apples: 3, cancellations: 1 }, b: { apples: 1, cancellations: 0 } },
  });
  // The counts belong to the players' accounts, so their phones can find them.
  assert.deepEqual(Object.keys(players), ["ada", "max", "bo", "kim"]);
  assert.equal(players.bo.turns, 1);
});

test("the lobby's match settings follow the host's choice and lock once the match starts", function () {
  const game = makeDemoModel();
  const room = { code: "L0CK", canStart: true, steering: ["left", null, null, null] };
  assert.deepEqual(game.matchSettingsFor(room.code), { options: [1, 3, 5, 7], bestOf: 3, winsNeeded: 2, locked: false });
  game.setMatchLength(5);
  assert.equal(game.matchSettingsFor(room.code).winsNeeded, 3);

  game.startRound(DOUBLE_SNAKE, null, room);
  finishWithTeamBLead(game);
  game.leaveDemo();
  // Back in the lobby after one round, the saved series keeps Best of 5 locked. Another room starts fresh.
  assert.deepEqual(game.matchSettingsFor(room.code), { options: [1, 3, 5, 7], bestOf: 5, winsNeeded: 3, locked: true });
  assert.equal(game.matchSettingsFor("N3WR").locked, false);
});

test("the saved room restores the series and replays the interrupted round with a new ID", function () {
  const room = { code: "S4VE", canStart: true, steering: ["left", null, null, null] };
  const original = makeDemoModel();
  original.setMatchLength(7);
  original.startRound(DOUBLE_SNAKE, null, room);
  finishWithTeamBLead(original);
  original.playNextRound();
  const saved = JSON.parse(JSON.stringify(original.roomProgress));
  const reloaded = makeDemoModel();
  reloaded.restoreRoomProgress(saved);
  reloaded.startRound(DOUBLE_SNAKE, null, room);
  assert.equal(reloaded.matchSeries.bestOf, 7);
  assert.equal(reloaded.roundNumber, 2);
  assert.notEqual(reloaded.roundActions.id, saved.activeRoundId);
  assert.deepEqual(reloaded.matchSeries.results.map(({ outcome }) => outcome), ["b", "interrupted"]);
  assert.deepEqual(reloaded.round.score, { a: 0, b: 1 });
  finishWithTeamBLead(reloaded);
  assert.deepEqual(reloaded.round.score, { a: 0, b: 2 });
  assert.deepEqual(reloaded.matchSeries.results.map(({ index }) => index), [1, 2, 2]);
});

test("a saved playlist with a removed mode continues with the modes that are left", function () {
  const progress = {
    code: "S4VE", roundNumber: 1, score: { a: 1, b: 0 },
    series: { bestOf: 5, playlistFormat: "mixed", playlist: [DOUBLE_SNAKE, "removed-mode", HOT_APPLE],
      results: [{ id: "first-round", outcome: "a", modeId: DOUBLE_SNAKE }] },
  };
  const game = makeDemoModel();
  game.restoreRoomProgress(progress);
  assert.equal(game.playlistSettingsFor("S4VE").nextModeLabel, "Hot Apple");

  const playedRemoved = makeDemoModel();
  playedRemoved.restoreRoomProgress({ ...progress, series: {
    ...progress.series,
    playlist: ["removed-mode", DOUBLE_SNAKE, HOT_APPLE],
    results: [{ id: "first-round", outcome: "a", modeId: "removed-mode" }],
  } });
  assert.equal(playedRemoved.playlistSettingsFor("S4VE").nextModeLabel, "Double Snake");
  assert.equal(playedRemoved.restoredRoomRound.series.nextRoundIndex, 2);
  assert.equal(playedRemoved.restoredRoomRound.series.results[0].modeId, "removed-mode");

  // With no mode left to play, the players vote as usual.
  const onlyRemoved = makeDemoModel();
  onlyRemoved.restoreRoomProgress({ ...progress, series: { ...progress.series, playlist: ["removed-mode"] } });
  assert.equal(onlyRemoved.playlistSettingsFor("S4VE").format, "vote");
});

test("a match over two modes with a draw ends in one summary, and a rematch starts at 0-0 in the same room", async function () {
  // Trivia is unavailable, so the host can keep the draw.
  const game = makeDemoModel(getRoundMode, function noTriviaACB() { return Promise.reject(new Error("offline")); });
  const room = { code: "SUM1", canStart: true, steering: ["left", null, "right", null] };
  game.startRound(DOUBLE_SNAKE, null, room);
  // Equal length when time runs out gives a draw.
  game.tick(game.deadline);
  assert.equal(game.pendingTie, true);
  await new Promise(function waitACB(resolve) { setTimeout(resolve, 0); });
  game.acceptTie();
  assert.equal(game.matchSummary, null);

  room.steering = ["left", null, null, null];
  game.startRound(ORCHARD_SPRINT, null, room);
  runInAction(function bLeadsAtTimeoutACB() {
    game.round = { ...game.round, pickups: { a: 0, b: 2 } };
    game.deadline = 0;
  });
  game.tick();
  game.startRound(DOUBLE_SNAKE, null, room);
  finishWithTeamBLead(game);

  assert.deepEqual(game.matchSummary, {
    winner: "b",
    score: { a: 0, b: 2 },
    bestOf: 3,
    rounds: [
      { index: 1, winner: null, modeId: DOUBLE_SNAKE },
      { index: 2, winner: "b", modeId: ORCHARD_SPRINT },
      { index: 3, winner: "b", modeId: DOUBLE_SNAKE },
    ],
  });

  game.playNextRound();
  assert.equal(game.matchSummary, null);
  assert.equal(game.remoteRoom.code, room.code);
  assert.deepEqual(game.round.score, { a: 0, b: 0 });
  assert.equal(game.roundNumber, 1);
  game.leaveDemo();
});

test("a call that eats an apple on the same tick is the newest event, so the TV names the call", function () {
  const game = makeDemoModel();
  game.startRound(ORCHARD_SPRINT, null);
  const { x, y } = game.round.a.body[0];
  runInAction(function placeAppleACB() { game.round = { ...game.round, apple: { x: x + 2, y } }; });
  for (const key of ["KeyD", "KeyH", "Digit1"]) game.changeKey(key, true);
  game.tick();
  assert.deepEqual(game.events.slice(-2).map(function kindCB(event) { return event.kind; }), ["eat", "dash"]);
});
