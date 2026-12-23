// Integration check: run against the local Realtime Database emulator only.
import { CLOSING_WALLS, HOLD_WALL, SHRINK_INTERVAL, TUCK_TAIL, WARNING_TICKS } from "../src/model/closingWallsRules.js";
import assert from "node:assert/strict";
import net from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { deleteApp, initializeApp } from "firebase/app";
import { connectDatabaseEmulator, get, getDatabase, goOffline, goOnline, ref, remove, serverTimestamp, set, update } from "firebase/database";
import { autorun, makeAutoObservable, runInAction, when } from "mobx";
import { makeRoomModel } from "../src/model/RoomModel.js";
import { makeRoomSync } from "../src/persistence/roomSync.js";
import { makeControllerModel } from "../src/model/ControllerModel.js";
import { connectMatchPause, connectRematchVote, connectRoundActionSync, makeDemoModel } from "../src/model/DemoModel.js";
import { COLUMNS, ROWS, START_ROW, TEAM_A_START_X, TEAM_B_START_X } from "../src/model/doubleSnakeRules.js";
import { DOUBLE_SNAKE, getRoundMode, ORCHARD_SPRINT, roundVoteChoices, WRAPAROUND } from "../src/model/roundModes.js";
import { EDGE_HOOK, SLIPSTREAM } from "../src/model/wraparoundRules.js";
import { openVote } from "../src/model/roomVoting.js";
import { finishedRoundsFor } from "../src/model/matchHistory.js";
import { fixture, fixtureDuo, fixtureSolo } from "./fixtures/roundMode.js";
import { ECHO_STEP, IN_SYNC, UNISON } from "../src/model/inSyncRules.js";

const apps = [];
const models = [];

// #88: the selected mode and confirmed actions follow the same Firebase contract as Double Snake.
async function checkClosingWalls() {
  const host = client("walls-tv", "walls-tv", () => [CLOSING_WALLS, DOUBLE_SNAKE]);
  const phones = ["a1", "a2", "b1", "b2"].map(uid => client("walls-" + uid));
  const game = makeDemoModel();
  const disconnectActions = connectRoundActionSync(game);

  async function startWalls() {
    assert.equal(await host.model.openRoundVote(null, CLOSING_WALLS), true, host.model.error);
    const voteId = host.model.liveMatch.activeRoundId;
    await eventually(() => phones.every(phone => phone.model.liveMatch?.activeRoundId === voteId));
    await Promise.all(phones.map(async function voteWallsCB(phone) {
      assert.equal(await phone.model.castVote(CLOSING_WALLS), true, phone.model.error);
    }));
    await eventually(() => host.model.liveMatch?.phase === "playing");
    const id = host.model.liveMatch.activeRoundId;
    assert.equal(game.startRound(CLOSING_WALLS, null, host.model, null, id), true);
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.id === id));
    for (const phone of phones) {
      assert.equal(phone.model.liveRoundActions.modeId, CLOSING_WALLS);
      assert.deepEqual(phone.model.liveRoundActions[phone.model.side].map(({ label, state }) => [label, state]),
        [["Tuck tail", "ready"], ["Hold wall", "ready"]]);
    }
    return id;
  }

  try {
    await eventually(() => host.model.connected && phones.every(phone => phone.model.connected));
    await host.model.createRoom();
    await eventually(() => host.model.room?.hostOnline === true);
    for (const [index, phone] of phones.entries()) {
      await phone.model.joinRoom(host.model.code);
      await eventually(() => phone.model.inputReady);
      const side = index < 2 ? "a" : "b";
      await phone.model.pickSide(side);
      await eventually(() => phone.model.side === side);
    }
    await eventually(() => host.model.canStart);
    const firstId = await startWalls();
    while (game.ticks < SHRINK_INTERVAL - WARNING_TICKS) game.tick();
    assert.equal(game.round.wallWarning.ticksLeft, WARNING_TICKS);

    const caller = makeControllerModel(phones[0].model);
    const partner = makeControllerModel(phones[1].model);
    caller.setStick("right");
    caller.setActionHeld(TUCK_TAIL, true);
    await eventually(() => host.model.steering[0] === "right" && host.model.roundActionPresses.some(press => press.actionId === TUCK_TAIL));
    game.tick();
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.a[0]?.state === "pending"));
    partner.setStick("right");
    await eventually(() => host.model.steering[1] === "right");
    game.tick();
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.a[0]?.state === "spent"));
    caller.setStick("idle");
    partner.setStick("idle");
    await eventually(() => host.model.steering.every(stick => !stick));

    while (game.ticks < SHRINK_INTERVAL - 1) game.tick();
    for (const phone of phones) phone.model.pressButton(HOLD_WALL);
    await eventually(() => host.model.roundActionPresses.filter(press => press.actionId === HOLD_WALL).length === 4);
    game.tick();
    assert.equal(game.round.safeArea.left, 0);
    assert.equal(game.round.wallDelayed, true);
    await eventually(() => phones.every(phone => phone.model.actionFeedback[0]?.actionId === HOLD_WALL
      && phone.model.liveRoundActions?.a[1]?.state === "spent" && phone.model.liveRoundActions?.b[1]?.state === "spent"));
    game.tick();
    assert.equal(game.round.safeArea.left, 1);
    assert.deepEqual(game.events.filter(event => event.actionId).map(event => event.actionId), [TUCK_TAIL, HOLD_WALL, HOLD_WALL]);

    game.interruptRound();
    await eventually(() => host.model.liveMatch?.phase === "results");
    assert.notEqual(await startWalls(), firstId);
    assert.equal(game.round.safeArea.left, 0);
    await host.model.departRoom();
    console.log("Closing Walls passed: four room clients, pending tail tuck, both teams holding one boundary, and fresh replay.");
  } finally {
    game.leaveDemo();
    disconnectActions();
  }
}

function client(uid, name = uid || "unsigned", modeIds, port = 9000) {
  const projectId = "demo-pushpull";
  const app = initializeApp({
    projectId,
    databaseURL: "https://" + projectId + "-default-rtdb.firebaseio.com",
  }, name);
  apps.push(app);
  const db = getDatabase(app);
  const options = uid ? { mockUserToken: { sub: uid } } : undefined;
  connectDatabaseEmulator(db, "127.0.0.1", port, options);
  const session = makeAutoObservable({ user: uid ? { uid, name } : null });
  // The old 1.5 s intro, so each voted round fits the waits below without a full 25 s intro.
  const room = makeRoomModel(makeRoomSync(db), session, modeIds, id => id === fixture.id ? fixture : getRoundMode(id), TEST_INTRO_MS);
  models.push(room);
  return { db, session, model: room.model };
}

const TEST_INTRO_MS = 1_500;

function eventually(predicate) {
  return when(predicate, { timeout: 6000 });
}

async function check() {
  const host = client("host");
  const phone = client("phone");
  const other = client("other");
  const unsigned = client();
  await eventually(() => host.model.connected && phone.model.connected);
  await host.model.createRoom();
  assert.match(host.model.code || "", /^[A-Z2-9]{4}$/, host.model.error);
  const code = host.model.code;
  const roomPath = "rooms/" + code;
  await eventually(() => host.model.room?.code === code);
  await eventually(() => host.model.room?.hostOnline === true);
  assert.equal(host.model.canStart, false);
  await phone.model.joinRoom(" " + code.toLowerCase() + " ");
  assert.equal(phone.model.code, code, phone.model.error);
  await eventually(() => phone.model.inputReady && host.model.room?.players?.phone?.name === "phone");
  phone.model.pickSide("a");
  await eventually(() => host.model.room?.players?.phone?.side === "a");
  phone.model.setStick("right");
  await eventually(() => host.model.room?.inputs?.phone?.stick === "right");
  phone.model.pressButton("dash");
  await eventually(() => host.model.room?.inputs?.phone?.button === "dash");
  assert.equal(typeof host.model.room.inputs.phone.buttonAt, "number");

  await assert.rejects(get(ref(unsigned.db, roomPath)));
  await assert.rejects(get(ref(other.db, "rooms")));
  await assert.rejects(set(ref(other.db, roomPath + "/players/phone/side"), "b"), /permission.denied/i);
  await assert.rejects(set(ref(other.db, roomPath + "/inputs/phone/stick"), "left"), /permission.denied/i);
  await assert.rejects(set(ref(other.db, roomPath + "/inputs/other"), { stick: "left" }), /permission.denied/i);
  await assert.rejects(set(ref(phone.db, roomPath + "/inputs/phone/stick"), "diagonal"), /permission.denied/i);
  await assert.rejects(set(ref(phone.db, roomPath + "/meta/hostUid"), "phone"), /permission.denied/i);
  await assert.rejects(set(ref(phone.db, roomPath + "/hostOnline"), false), /permission.denied/i);
  // Keep the SDK's speculative delete off the phone's room listener.
  const guestWriter = client("phone", "guest-close-check");
  await assert.rejects(set(ref(guestWriter.db, roomPath), null), /permission.denied/i);
  assert.equal((await get(ref(phone.db, roomPath))).exists(), true);

  goOffline(phone.db);
  await eventually(() => !phone.model.connected && !host.model.room?.inputs?.phone);
  assert.equal(phone.model.stick, "idle");
  goOnline(phone.db);
  await eventually(() => phone.model.connected && phone.model.inputReady);
  phone.model.setStick("up");
  await eventually(() => host.model.room?.inputs?.phone?.stick === "up");

  goOffline(phone.db);
  await eventually(() => !phone.model.connected && !host.model.room?.inputs?.phone);
  const queuedInput = set(ref(phone.db, roomPath + "/inputs/phone"), { stick: "left" });
  phone.model.leaveRoom();
  goOnline(phone.db);
  await queuedInput;
  await eventually(() => phone.model.connected);
  await eventually(() => !host.model.room?.inputs?.phone);
  const candidates = [other, client("third"), client("fourth"), client("fifth")];
  await eventually(() => candidates.every(candidate => candidate.model.connected));
  await Promise.all(candidates.map(candidate => candidate.model.joinRoom(code)));
  const admitted = candidates.filter(candidate => candidate.model.code === code);
  const rejected = candidates.filter(candidate => !candidate.model.code);
  assert.equal(admitted.length, 3);
  assert.equal(rejected.length, 1);
  assert.match(rejected[0].model.error, /room is full/i);
  await eventually(() => Object.keys(host.model.room.players).length === 4);

  await phone.model.joinRoom(code);
  assert.equal(phone.model.code, code);
  assert.equal(host.model.room.players.phone.side, "a");
  const leaving = admitted[0];
  await makeRoomSync(leaving.db).removePlayer(code, leaving.session.user.uid);
  leaving.model.leaveRoom();
  await rejected[0].model.joinRoom(code);
  assert.equal(rejected[0].model.code, code);
  await eventually(() => !other.model.loading);
  await other.model.joinRoom("INVALID");
  assert.match(other.model.error, /four-character/);

  const players = [phone, ...admitted.slice(1), rejected[0]];
  await eventually(() => players.every(player => player.model.inputReady && player.model.joined));
  const contenders = players.slice(1, 3);
  assert.deepEqual(contenders.map(player => player.model.openTeamSeats.a), [1, 1]);
  await Promise.all(contenders.map(player => player.model.pickSide("a")));
  await eventually(() => host.model.teams.a.length === 2);
  const blocked = contenders.find(player => player.model.error);
  assert.match(blocked?.model.error || "", /team a is full/i);
  await eventually(() => blocked.model.openTeamSeats.a === 0 && blocked.model.side === "center");
  const blockedSide = roomPath + "/players/" + blocked.session.user.uid + "/side";
  await assert.rejects(set(ref(blocked.db, blockedSide), "a"), /permission.denied/i);
  await blocked.model.pickSide("b");
  await players[3].model.pickSide("b");
  await eventually(() => host.model.canStart);
  assert.deepEqual(host.model.steering, [null, null, null, null]);
  players[0].model.setStick("up");
  const teammate = contenders.find(player => player !== blocked);
  teammate.model.setStick("down");
  blocked.model.setStick("left");
  players[3].model.setStick("left");
  await eventually(() => host.model.steering.every(Boolean));
  assert.deepEqual(host.model.steering.slice(0, 2).sort(), ["down", "up"]);
  assert.deepEqual(host.model.steering.slice(2), ["left", "left"]);

  // A stick write queued during a phone outage replays after the server removed the record.
  // It carries no epoch, so the TV must never steer with it, even before the phone re-registers.
  let replaySteered = false;
  const stopReplayWatch = autorun(() => {
    if (host.model.steering.includes("right")) replaySteered = true;
  });
  goOffline(phone.db);
  await eventually(() => !phone.model.connected && !host.model.room?.inputs?.phone);
  const queuedStick = makeRoomSync(phone.db).setStick(code, "phone", "right");
  goOnline(phone.db);
  await queuedStick;
  await eventually(() => phone.model.inputReady);
  await eventually(() => host.model.room?.inputs?.phone?.stick === "idle");
  stopReplayWatch();
  assert.equal(replaySteered, false);
  phone.model.setStick("up");
  await eventually(() => host.model.steering.includes("up"));

  const previousEpoch = host.model.room.hostInputEpoch;
  assert.equal(typeof previousEpoch, "string");
  goOffline(host.db);
  await eventually(() => phone.model.room?.hostOnline === false);
  await eventually(() => players.every(player => !player.model.inputReady && player.model.stick === "idle"));
  assert.equal(host.model.canStart, false);
  assert.deepEqual(host.model.steering, [null, null, null, null]);
  phone.model.setStick("right");
  phone.model.pressButton("dash");
  await eventually(() => players.every(player => !player.model.room?.inputs));
  goOnline(host.db);
  await eventually(() => host.model.canStart && players.every(player => player.model.inputReady));
  assert.deepEqual(host.model.steering, [null, null, null, null]);
  assert.notEqual(host.model.room.hostInputEpoch, previousEpoch);

  // An old write can reach the server after the TV and other phones are ready.
  const phoneInputPath = roomPath + "/inputs/phone";
  await set(ref(guestWriter.db, phoneInputPath), { stick: "right", hostInputEpoch: previousEpoch });
  await eventually(() => host.model.room?.inputs?.phone?.stick === "right");
  assert.equal(host.model.canStart, true);
  assert.deepEqual(host.model.steering, [null, null, null, null]);
  // The phone notices its record lost the current epoch and registers again.
  await eventually(() => phone.model.inputReady
    && host.model.room?.inputs?.phone?.hostInputEpoch === host.model.room.hostInputEpoch);
  phone.model.setStick("up");
  await eventually(() => host.model.steering.includes("up"));

  phone.model.setCodeInput(code);
  await Promise.all([host.model.departRoom(), host.model.departRoom()]);
  assert.equal(host.model.code, null);
  await eventually(() => players.every(player => player.model.closedRoomCode === code));
  for (const player of players) {
    assert.equal(player.model.code, null);
    assert.equal(player.model.room, null);
    assert.equal(player.model.inputReady, false);
    assert.equal(player.model.stick, "idle");
    assert.equal(player.model.error, null);
  }
  assert.equal(phone.model.codeInput, "");
  phone.model.setStick("right");
  phone.model.pressButton("dash");
  assert.equal((await get(ref(phone.db, roomPath))).exists(), false);

  await host.model.createRoom();
  const nextCode = host.model.code;
  await eventually(() => host.model.room?.code === nextCode);
  await phone.model.joinRoom(nextCode);
  await eventually(() => phone.model.joined && phone.model.inputReady);
  assert.equal(phone.model.closedRoomCode, null);
  await host.model.departRoom();
  console.log("Room sync passed: access rules, reconnect, concurrent admission and team picks, seat reuse, team steering and closure.");
}

// #85: use real room action slots to verify that a teammate's tap is required for Unison.
async function checkInSyncActions() {
  const host = client("in-sync-tv", "in-sync-tv", () => [DOUBLE_SNAKE, IN_SYNC]);
  const phones = ["a1", "a2", "b1", "b2"].map(uid => client("in-sync-" + uid));
  const controls = phones.map(phone => makeControllerModel(phone.model));
  const game = makeDemoModel();
  const disconnectActions = connectRoundActionSync(game);

  async function startInSync() {
    assert.equal(await host.model.openRoundVote(null, IN_SYNC), true, host.model.error);
    await eventually(() => phones.every(phone => phone.model.canCastVote));
    await Promise.all(phones.map(async function voteCB(phone) {
      assert.equal(await phone.model.castVote(IN_SYNC), true, phone.model.error);
    }));
    await eventually(() => host.model.liveMatch?.phase === "playing");
    const id = host.model.liveMatch.activeRoundId;
    assert.equal(game.startRound(IN_SYNC, null, host.model, null, id), true);
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.id === id));
    for (const phone of phones) {
      assert.equal(phone.model.liveRoundActions.modeId, IN_SYNC);
      assert.deepEqual(phone.model.liveRoundActions[phone.model.side].map(({ label, state, charges }) => [label, state, charges]),
        [["Echo step", "ready", 1], ["Unison", "ready", 1]]);
    }
    return id;
  }

  try {
    await eventually(() => host.model.connected && phones.every(phone => phone.model.connected));
    await host.model.createRoom();
    await eventually(() => host.model.room?.hostOnline === true);
    for (const [index, phone] of phones.entries()) {
      await phone.model.joinRoom(host.model.code);
      await eventually(() => phone.model.inputReady);
      const side = index < 2 ? "a" : "b";
      await phone.model.pickSide(side);
      await eventually(() => phone.model.side === side);
    }
    await eventually(() => host.model.canStart);
    const firstId = await startInSync();
    const startingX = game.round.a.body[0].x;

    controls[0].setStick("right");
    await eventually(() => host.model.steering[0] === "right");
    game.tick();
    assert.equal(game.round.a.body[0].x, startingX);
    controls[1].setStick("right");
    await eventually(() => host.model.steering[1] === "right");
    game.tick();
    assert.equal(game.round.a.body[0].x, startingX + 1);

    controls[0].setActionHeld(ECHO_STEP, true);
    await eventually(() => host.model.roundActionPresses.some(press => press.actionId === ECHO_STEP));
    game.tick();
    assert.equal(game.round.a.body[0].x, startingX + 3);
    await eventually(() => phones.slice(0, 2).every(phone => phone.model.actionFeedback[0]?.actionId === ECHO_STEP));
    controls[1].setStick("idle");
    await eventually(() => host.model.steering[1] === null);
    game.tick();
    assert.equal(game.round.a.body[0].x, startingX + 3);

    controls[1].setStick("right");
    controls[0].setActionHeld(UNISON, true);
    await eventually(() => host.model.steering[1] === "right" && host.model.roundActionPresses.some(press => press.actionId === UNISON));
    game.tick();
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.a[1]?.state === "pending"));
    assert.equal(game.round.a.body[0].x, startingX + 4);
    controls[1].setActionHeld(UNISON, true);
    await eventually(() => host.model.roundActionPresses.filter(press => press.actionId === UNISON).length === 2);
    game.tick();
    assert.equal(game.round.a.body[0].x, startingX + 6);
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.a[1]?.state === "spent")
      && phones.slice(0, 2).every(phone => phone.model.actionFeedback[0]?.actionId === UNISON));
    assert.deepEqual(game.events.filter(event => event.actionId).map(event => event.actionId), [ECHO_STEP, UNISON]);
    assert.deepEqual(phones.slice(2).map(phone => phone.model.actionFeedback), [[], []]);

    game.interruptRound();
    await eventually(() => host.model.liveMatch?.phase === "results");
    assert.notEqual(await startInSync(), firstId);
    await host.model.departRoom();
    console.log("In Sync passed: four room clients, one Echo step, distinct Unison taps, action feedback and replay reset.");
  } finally {
    game.leaveDemo();
    disconnectActions();
  }
}

async function checkRoundActions() {
  const host = client("round-tv", "round-tv", () => [DOUBLE_SNAKE, fixture.id]);
  const phones = ["a1", "a2", "b1", "b2"].map(uid => client("round-" + uid));
  const doubleSnake = getRoundMode(DOUBLE_SNAKE);
  const fixedDoubleSnake = { ...doubleSnake, setup: score => doubleSnake.setup(score, () => 0) };
  const question = { question: "How many teams are playing?", answers: ["Two", "Four", "One", "Three"], correctAnswer: "Two" };
  const game = makeDemoModel(id => id === fixture.id ? fixture : fixedDoubleSnake, async () => question);
  const disconnectActions = connectRoundActionSync(game);
  const disconnectPause = connectMatchPause(game);

  async function waitForVote(modeId) {
    await eventually(() => host.model.liveMatch?.phase === "voting");
    const id = host.model.liveMatch.activeRoundId;
    assert.equal(game.startRound(modeId, null, host.model, null, id), undefined);
    await eventually(() => phones.every(phone => phone.model.liveMatch?.activeRoundId === id));
    const matchPath = "rooms/" + host.model.code + "/match";
    const ballotsPath = "rooms/" + host.model.code + "/ballots/" + id;
    await assert.rejects(set(ref(phones[0].db, matchPath + "/phase"), "playing"), /permission.denied/i);
    await assert.rejects(set(ref(host.db, matchPath + "/phase"), "playing"), /permission.denied/i);
    await assert.rejects(set(ref(host.db, matchPath + "/phase"), "resolving"), /permission.denied/i);
    const otherMode = modeId === DOUBLE_SNAKE ? fixture.id : DOUBLE_SNAKE;
    const first = phones[0];
    const firstBallot = ref(first.db, ballotsPath + "/" + first.session.user.uid);
    const secondUid = phones[1].session.user.uid;
    await assert.rejects(set(ref(first.db, ballotsPath + "/" + secondUid), { choice: "first" }), /permission.denied/i);
    assert.equal(await first.model.castVote(modeId), true);
    await eventually(() => first.model.playerVote === modeId);
    goOffline(first.db);
    await eventually(() => !first.model.connected);
    goOnline(first.db);
    await eventually(() => first.model.inputReady && first.model.playerVote === modeId);
    assert.equal(await first.model.castVote(otherMode), true);
    await eventually(() => first.model.playerVote === otherMode);
    assert.equal(await first.model.castVote(modeId), true);
    await eventually(() => first.model.playerVote === modeId);
    await assert.rejects(remove(firstBallot), /permission.denied/i);
    await Promise.all(phones.slice(1).map(async function voteCB(phone, index) {
      assert.equal(await phone.model.castVote(index === 2 ? otherMode : modeId), true);
    }));
    await eventually(() => [host, ...phones].every(phone => phone.model.liveMatch?.phase === "modeIntro"
      && phone.model.votedRound.voteResult.modeId === modeId));
    const expected = modeId === DOUBLE_SNAKE ? [3, 1] : [1, 3];
    assert.deepEqual([host.model.votedRound.voteResult.votesFirst, host.model.votedRound.voteResult.votesSecond], expected);
    await assert.rejects(set(firstBallot, { choice: "first" }), /permission.denied/i);
    await eventually(() => host.model.liveMatch?.phase === "countdown");
    if (host.model.votedRound.number > 1 && !host.model.votedRound.rematchOf) {
      await eventually(() => first.model.readyWindowRoundId === id);
      const roomPath = "rooms/" + host.model.code + "/inputs/";
      const readyPath = roomPath + first.session.user.uid + "/readyRoundId";
      const otherReadyPath = roomPath + secondUid + "/readyRoundId";
      await assert.rejects(set(ref(first.db, otherReadyPath), id), /permission.denied/i);
      await assert.rejects(set(ref(first.db, readyPath), crypto.randomUUID()), /permission.denied/i);
      first.model.setReady(true);
      await eventually(() => first.model.phoneBetweenRounds?.ready
        && host.model.room.inputs[first.session.user.uid].readyRoundId === id);
    } else {
      const firstReadyPath = "rooms/" + host.model.code + "/inputs/" + first.session.user.uid + "/readyRoundId";
      await assert.rejects(set(ref(first.db, firstReadyPath), id), /permission.denied/i);
    }
    await assert.rejects(set(ref(host.db, matchPath + "/phase"), "playing"), /permission.denied/i);
    assert.equal(game.startRound(modeId, null, host.model, null, id), undefined);
    await eventually(() => host.model.liveMatch?.phase === "playing");
    assert.equal(game.startRound(otherMode, null, host.model, null, id), undefined);
    assert.equal(game.startRound(modeId, null, host.model, null, id), true);
    assert.equal(game.roundActions.id, id);
    assert.equal(host.model.claimVotedRound(id, modeId), false);
    return id;
  }

  try {
    await eventually(() => host.model.connected && phones.every(phone => phone.model.connected));
    await host.model.createRoom();
    await eventually(() => host.model.room?.hostOnline === true);
    for (const [index, phone] of phones.entries()) {
      await phone.model.joinRoom(host.model.code);
      await eventually(() => phone.model.inputReady);
      const side = index < 2 ? "a" : "b";
      phone.model.pickSide(side);
      await eventually(() => phone.model.side === side);
    }
    await eventually(() => host.model.canStart);
    assert.equal(game.startRound(fixture.id, null, host.model), undefined);
    assert.equal(await host.model.openRoundVote(null), true, host.model.error);
    const firstVoteId = await waitForVote(fixture.id);
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.modeId === fixture.id));

    const pausePhone = phones[0];
    const pauseCode = host.model.code;
    const pauseUid = pausePhone.session.user.uid;
    const inputsPath = "rooms/" + pauseCode + "/inputs/" + pauseUid;
    const pauseSync = makeRoomSync(pausePhone.db);
    pausePhone.model.setStick("right");
    assert.equal(pausePhone.model.pressButton(fixtureSolo.id), true);
    await eventually(() => host.model.steering[0] === "right" && host.model.roundActionPresses.length === 1);
    const storedPress = host.model.room.inputs[pauseUid].actionPresses[fixtureSolo.id];
    const replay = { ...storedPress, id: crypto.randomUUID() };

    await assert.rejects(set(ref(pausePhone.db, "rooms/" + pauseCode + "/match/phase"), "paused"), /permission.denied/i);
    assert.equal(await game.pauseMatch(), true, host.model.error);
    await eventually(() => phones.every(phone => phone.model.roundPaused)
      && host.model.room.inputs[pauseUid]?.stick === "idle");
    assert.deepEqual(host.model.steering, [null, null, null, null]);
    assert.deepEqual(host.model.roundActionPresses, []);
    assert.equal(pausePhone.model.pressButton(fixtureSolo.id), false);
    await assert.rejects(pauseSync.setStick(pauseCode, pauseUid, "up", host.model.votedRound.inputId), /permission.denied/i);
    await assert.rejects(set(ref(pausePhone.db, inputsPath + "/actionPresses/" + fixtureSolo.id), replay), /permission.denied/i);

    assert.equal(await game.resumeMatch(), true, host.model.error);
    await eventually(() => phones.every(phone => !phone.model.roundPaused && phone.model.liveMatch?.phase === "playing"));
    assert.equal(host.model.liveMatch.activeRoundId, firstVoteId);
    assert.deepEqual(host.model.steering, [null, null, null, null]);
    assert.deepEqual(host.model.roundActionPresses, []);
    await assert.rejects(pauseSync.setStick(pauseCode, pauseUid, "up", firstVoteId), /permission.denied/i);
    await assert.rejects(set(ref(pausePhone.db, inputsPath + "/actionPresses/" + fixtureSolo.id), replay), /permission.denied/i);

    const controllers = phones.map(phone => makeControllerModel(phone.model));
    for (const controller of controllers) controller.setActionHeld(fixtureDuo.id, true);
    await eventually(() => host.model.roundActionPresses.length === 4);
    game.tick();
    const confirms = game.events.filter(event => event.actionId === fixtureDuo.id);
    assert.deepEqual(confirms.map(event => event.team), ["a", "b"]);
    assert.notEqual(confirms[0].id, confirms[1].id);
    await eventually(() => phones.every(phone => phone.model.actionFeedback.length === 1));
    assert.deepEqual(phones.map(phone => phone.model.actionFeedback[0].id),
      [confirms[0].id, confirms[0].id, confirms[1].id, confirms[1].id]);

    const first = phones[0];
    const epoch = host.model.actionHostEpoch;
    const oldPress = host.model.room.inputs[first.session.user.uid].actionPresses[fixtureDuo.id];
    const forged = { ...oldPress, id: crypto.randomUUID() };
    const path = "rooms/" + host.model.code;
    const pressPath = "/actionPresses/" + fixtureDuo.id;
    await assert.rejects(set(ref(first.db, path + "/inputs/" + phones[1].session.user.uid + pressPath), forged));
    await assert.rejects(set(ref(first.db, path + "/roundActions"), game.actionSnapshot));
    await assert.rejects(set(ref(first.db, path + "/inputs/" + first.session.user.uid + pressPath), forged));
    first.model.setStick("up");
    await eventually(() => host.model.steering[0] === "up");

    goOffline(first.db);
    await eventually(() => !first.model.connected && !host.model.room.inputs[first.session.user.uid]);
    goOnline(first.db);
    await eventually(() => first.model.inputReady && first.model.liveRoundActions?.a[0]?.state === "spent");
    assert.deepEqual(first.model.actionFeedback, []);
    assert.equal(first.model.liveMatch.activeRoundId, firstVoteId);
    assert.equal(first.model.liveMatch.phase, "playing");
    assert.equal(first.model.votedRound.voteResult.modeId, fixture.id);
    game.tick();
    assert.equal(game.events.filter(event => event.actionId === fixtureDuo.id).length, 2);

    assert.equal(await game.pauseMatch(), true, host.model.error);
    game.interruptRound();
    await eventually(() => !host.model.room.roundActions);
    await eventually(() => host.model.liveMatch?.phase === "results" && first.model.phoneBetweenRounds?.phase === "results");
    first.model.setReady(true);
    await eventually(() => first.model.phoneBetweenRounds.ready && host.model.readyPlayerIds.includes(first.session.user.uid));
    assert.equal(await host.model.openRoundVote(null), true, host.model.error);
    await eventually(() => host.model.readyPlayerIds.length === 0);
    const secondVoteId = await waitForVote(DOUBLE_SNAKE);
    assert.notEqual(secondVoteId, firstVoteId);
    assert.equal(host.model.liveMatch.rounds[firstVoteId].voteResult.modeId, fixture.id);
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.modeId === DOUBLE_SNAKE));
    assert.equal(first.model.liveRoundActions.a[0].state, "ready");
    assert.deepEqual(first.model.actionFeedback, []);
    const newRoundId = first.model.liveRoundActions.id;
    function currentPresses() {
      return host.model.roundActionPresses.filter(press => press.roundId === newRoundId);
    }
    const freshDash = { id: crypto.randomUUID(), actionId: "dash", slot: "0",
      roundId: newRoundId, modeId: DOUBLE_SNAKE, hostInputEpoch: epoch };
    const dashPath = path + "/inputs/" + first.session.user.uid + "/actionPresses/dash";
    await assert.rejects(set(ref(first.db, dashPath), { ...freshDash, roundId: oldPress.roundId }));
    await assert.rejects(set(ref(first.db, dashPath), { ...freshDash, hostInputEpoch: crypto.randomUUID() }));
    for (const [index, phone] of phones.entries()) phone.model.setStick(index < 2 ? "right" : "left");
    await eventually(() => host.model.steering.join() === "right,right,left,left");
    first.model.pressButton("dash");
    phones[3].model.pressButton("dash");
    await eventually(() => currentPresses().length === 2);
    assert.equal(host.model.room.inputs[first.session.user.uid].button, "dash");
    game.tick();
    assert.equal(game.round.a.body[0].x, TEAM_A_START_X + 2);
    assert.equal(game.round.b.body[0].x, TEAM_B_START_X - 2);
    const confirmed = game.events.filter(event => event.actionId === "dash");
    assert.deepEqual(confirmed.map(event => [event.actionId, event.team]), [["dash", "a"], ["dash", "b"]]);
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.a[0]?.state === "spent"
      && phone.model.liveRoundActions.b[0]?.state === "spent" && phone.model.actionFeedback.length === 1));
    assert.deepEqual(phones.map(phone => phone.model.actionFeedback[0].id),
      [confirmed[0].id, confirmed[0].id, confirmed[1].id, confirmed[1].id]);

    phones[1].model.setStick("idle");
    phones[2].model.setStick("up");
    phones[3].model.setStick("up");
    await eventually(() => host.model.steering.join() === "right,,up,up");
    first.model.pressButton("hold");
    phones[2].model.pressButton("shed");
    await eventually(() => currentPresses().length === 4);
    game.tick();
    assert.deepEqual(game.round.a.body[0], { x: TEAM_A_START_X + 2, y: START_ROW });
    assert.deepEqual(game.round.b.body[0], { x: TEAM_B_START_X - 2, y: START_ROW - 1 });
    assert.equal(game.round.b.body.length, 2);
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.a[2]?.state === "spent"
      && phone.model.liveRoundActions.b[1]?.state === "spent"));
    assert.deepEqual(phones.map(phone => phone.model.actionFeedback[0].actionId), ["hold", "hold", "shed", "shed"]);
    game.tick();
    assert.deepEqual(game.round.a.body[0], { x: TEAM_A_START_X + 2, y: START_ROW });
    phones[1].model.setStick("right");
    await eventually(() => host.model.steering.join() === "right,right,up,up");
    game.tick();
    assert.deepEqual(game.round.a.body[0], { x: TEAM_A_START_X + 3, y: START_ROW });
    assert.equal(game.events.filter(event => event.actionId === "dash").length, 2);
    runInAction(() => { game.deadline = 0; });
    game.tick();
    assert.equal(game.playing, false);
    await eventually(() => host.model.room.roundActions?.active === false);
    await eventually(() => host.model.liveMatch?.phase === "results"
      && phones.every(phone => phone.model.readyWindowRoundId === secondVoteId));
    for (const phone of phones) phone.model.setReady(true);
    await eventually(() => host.model.readyPlayerIds.length === 4);
    game.playNextRound();
    assert.notEqual(await waitForVote(DOUBLE_SNAKE), secondVoteId);
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.id
      && phone.model.liveRoundActions.id !== newRoundId));
    for (const phone of phones) {
      for (const team of ["a", "b"]) {
        assert.deepEqual(phone.model.liveRoundActions[team].map(slot => [slot.state, slot.charges]),
          [["ready", 1], ["ready", 1], ["ready", 1]]);
      }
      assert.deepEqual(phone.model.actionFeedback, []);
    }

    for (const phone of phones) phone.model.setStick("idle");
    await eventually(() => host.model.steering.every(stick => !stick));
    const oldScore = { ...game.round.score };
    runInAction(() => { game.deadline = 0; });
    game.tick();
    assert.equal(game.pendingTie, true);
    assert.equal(game.roomProgress.interrupted, true);
    await eventually(() => game.triviaPromiseState.data?.question === question.question);
    game.tick();
    for (const [index, stick] of ["up", "down", "left", "right"].entries()) phones[index].model.setStick(stick);
    await eventually(() => host.model.steering.join() === "up,down,left,right");
    for (let tick = 0; tick < 3; tick += 1) game.tick();
    assert.deepEqual(game.round.score, oldScore);
    phones[1].model.setStick("up");
    await eventually(() => host.model.steering[1] === "up");
    for (let tick = 0; tick < 3; tick += 1) game.tick();
    assert.equal(game.roundResult.winner, "a");
    assert.equal(game.roomProgress.interrupted, false);
    assert.deepEqual(game.roomProgress.score, { a: oldScore.a + 1, b: oldScore.b });

    game.leaveDemo();
    await host.model.departRoom();
    console.log("Room gameplay passed: voting, countdown, pause, stale input, reconnect, action sync, round resets and four-phone trivia.");
  } finally {
    game.leaveDemo();
    disconnectPause();
    disconnectActions();
  }
}

// A connection that can go silent without closing, like a phone that loses its Wi-Fi.
// While frozen, traffic waits in the sockets and arrives late once the network is back.
async function freezableNetwork() {
  const sockets = [];
  const server = net.createServer(function connectedACB(phoneSide) {
    const databaseSide = net.connect(9000, "127.0.0.1");
    phoneSide.pipe(databaseSide);
    databaseSide.pipe(phoneSide);
    for (const socket of [phoneSide, databaseSide]) socket.on("error", function ignoreACB() {});
    sockets.push([phoneSide, databaseSide]);
  });
  await new Promise(function listenACB(resolve) { server.listen(0, "127.0.0.1", resolve); });
  return {
    port: server.address().port,
    freeze() { for (const [phoneSide, databaseSide] of sockets) { phoneSide.unpipe(databaseSide); databaseSide.unpipe(phoneSide); } },
    thaw() { for (const [phoneSide, databaseSide] of sockets) { phoneSide.pipe(databaseSide); databaseSide.pipe(phoneSide); } },
    close() { sockets.flat().forEach(function destroyCB(socket) { socket.destroy(); }); server.close(); },
  };
}

// #208: Firebase can take over a minute to notice a silent phone, so the TV has to let go of its direction itself.
async function checkSilentPhone() {
  const network = await freezableNetwork();
  const host = client("silent-tv");
  const phone = client("silent-phone", "silent-phone", undefined, network.port);
  const steering = [];
  const stopWatching = autorun(function recordSteeringACB() { steering.push(host.model.steering[0]); });
  try {
    await eventually(() => host.model.connected && phone.model.connected);
    await host.model.createRoom();
    await eventually(() => host.model.room?.hostOnline === true);
    await phone.model.joinRoom(host.model.code);
    await eventually(() => phone.model.inputReady);
    await phone.model.pickSide("a");
    phone.model.setStick("right");
    await eventually(() => host.model.steering[0] === "right");
    await delay(4000);
    assert.equal(host.model.steering[0], "right", "Holding a direction longer than the timeout must keep steering");

    network.freeze();
    const frozenAt = Date.now();
    await eventually(() => host.model.steering[0] === null);
    const releasedMs = Date.now() - frozenAt;
    assert.equal(host.model.room.inputs["silent-phone"].stick, "right", "The server still has the old direction");

    steering.length = 0;
    network.thaw();
    await delay(2500);
    assert.ok(!steering.includes("right"), "Late signals brought the old direction back");
    phone.model.setStick("idle");
    await eventually(() => host.model.room.inputs["silent-phone"].stick === "idle");
    phone.model.setStick("up");
    await eventually(() => host.model.steering[0] === "up");
    await phone.model.departRoom();
    await host.model.departRoom();
    console.log("Silent phone passed: the TV let go after " + releasedMs + " ms and steered again only after a fresh press.");
  } finally {
    stopWatching();
    network.close();
  }
}

// #84: four authenticated clients use the actual mode's action IDs through the shared room contract.
async function checkWraparoundActions() {
  const host = client("wrap-tv", "wrap-tv", () => [DOUBLE_SNAKE, WRAPAROUND]);
  const phones = ["a1", "a2", "b1", "b2"].map(uid => client("wrap-" + uid));
  const controllers = phones.map(phone => makeControllerModel(phone.model));
  const game = makeDemoModel();
  const disconnectActions = connectRoundActionSync(game);

  async function startWraparound() {
    assert.equal(await host.model.openRoundVote(null, WRAPAROUND), true, host.model.error);
    await eventually(() => phones.every(phone => phone.model.canCastVote));
    await Promise.all(phones.map(async function voteCB(phone) {
      assert.equal(await phone.model.castVote(WRAPAROUND), true, phone.model.error);
    }));
    await eventually(() => host.model.liveMatch?.phase === "playing");
    const id = host.model.liveMatch.activeRoundId;
    assert.equal(game.startRound(WRAPAROUND, null, host.model, null, id), true);
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.id === id));
    for (const phone of phones) {
      assert.equal(phone.model.liveRoundActions.modeId, WRAPAROUND);
      assert.deepEqual(phone.model.liveRoundActions[phone.model.side].map(({ label, state, charges }) => [label, state, charges]),
        [["Edge hook", "ready", 1], ["Slipstream", "ready", 1]]);
    }
    return id;
  }

  async function steer(...sticks) {
    for (const [index, stick] of sticks.entries()) controllers[index].setStick(stick ?? "idle");
    await eventually(() => host.model.steering.every((stick, index) => stick === sticks[index]));
  }

  try {
    await eventually(() => host.model.connected && phones.every(phone => phone.model.connected));
    await host.model.createRoom();
    await eventually(() => host.model.room?.hostOnline === true);
    for (const [index, phone] of phones.entries()) {
      await phone.model.joinRoom(host.model.code);
      await eventually(() => phone.model.inputReady);
      const side = index < 2 ? "a" : "b";
      await phone.model.pickSide(side);
      await eventually(() => phone.model.side === side);
    }
    await eventually(() => host.model.canStart);
    const firstId = await startWraparound();

    // Move Team B off Team A's starting row, then steer each caller to its seam.
    await steer(null, null, "up", "up");
    for (let tick = 0; tick < START_ROW; tick += 1) game.tick();
    await steer("right", "right", null, null);
    for (let tick = TEAM_A_START_X; tick < COLUMNS - 1; tick += 1) game.tick();
    await steer("right", "left", null, null);
    controllers[0].setActionHeld(EDGE_HOOK, true);
    await eventually(() => host.model.roundActionPresses.some(press => press.actionId === EDGE_HOOK));
    game.tick();
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.a[0]?.state === "pending"));
    assert.deepEqual(game.actionSnapshot.a[0].charges, 1);

    await steer("up", "up", "up", "up");
    controllers[2].setActionHeld(SLIPSTREAM, true);
    await eventually(() => host.model.roundActionPresses.some(press => press.actionId === SLIPSTREAM));
    game.tick();
    assert.deepEqual(game.round.a.body[0], { x: 0, y: START_ROW - 1 });
    assert.deepEqual(game.round.b.body[0], { x: TEAM_B_START_X, y: ROWS - 2 });
    await eventually(() => phones.every(phone => phone.model.liveRoundActions?.a[0]?.state === "spent"
      && phone.model.liveRoundActions?.b[1]?.state === "spent" && phone.model.actionFeedback.length === 1));
    assert.deepEqual(phones.map(phone => phone.model.actionFeedback[0].actionId), [EDGE_HOOK, EDGE_HOOK, SLIPSTREAM, SLIPSTREAM]);
    await steer(null, null, null, null);
    game.tick();
    assert.deepEqual(game.events.filter(event => event.actionId).map(event => event.actionId), [EDGE_HOOK, SLIPSTREAM]);

    game.interruptRound();
    await eventually(() => host.model.liveMatch?.phase === "results");
    assert.notEqual(await startWraparound(), firstId);
    await host.model.departRoom();
    console.log("Wraparound passed: four room clients, pending calls, both actions, single feedback and fresh replay.");
  } finally {
    game.leaveDemo();
    disconnectActions();
  }
}

// #225: the host removes one guest. Guests can't remove each other, and the removed phone leaves cleanly.
async function checkCompleteBallot() {
  const host = client("deadline-tv", "deadline-tv", () => [DOUBLE_SNAKE, fixture.id, WRAPAROUND]);
  const phones = ["a1", "a2", "b1", "b2"].map(uid => client("deadline-" + uid));
  await eventually(() => host.model.connected && phones.every(phone => phone.model.connected));
  await host.model.createRoom();
  await eventually(() => host.model.room?.hostOnline === true);
  for (const [index, phone] of phones.entries()) {
    await phone.model.joinRoom(host.model.code);
    await eventually(() => phone.model.inputReady);
    const side = index < 2 ? "a" : "b";
    await phone.model.pickSide(side);
    await eventually(() => phone.model.side === side);
  }
  await eventually(() => host.model.canStart);

  assert.equal(await host.model.openRoundVote(null), true);
  const id = host.model.liveMatch.activeRoundId;
  const { choices, tieBreakOrder } = host.model.votedRound;
  await eventually(() => phones.every(phone => phone.model.liveMatch?.activeRoundId === id));
  assert.equal(await phones[0].model.castVote(choices.third), true);
  assert.equal(await phones[1].model.castVote(choices.second), true);
  assert.equal(await phones[2].model.castVote(choices.third), true);
  const roomPath = "rooms/" + host.model.code;
  const pendingId = phones[3].session.user.uid;
  await delay(8_200);
  assert.equal(host.model.liveMatch.phase, "voting");
  assert.equal(host.model.votedRound.voteResult, undefined);
  assert.deepEqual(host.model.voteDisplay.waiting.map(player => player.id), [pendingId]);
  await assert.rejects(set(ref(host.db, roomPath + "/match/phase"), "resolving"), /permission.denied/i);

  assert.equal(await phones[3].model.castVote(choices.second), true);
  await eventually(() => host.model.liveMatch?.phase === "modeIntro");
  assert.deepEqual({ ...host.model.votedRound.voteResult }, { modeId: choices[tieBreakOrder.split(",").find(slot => slot !== "first")], votesFirst: 0, votesSecond: 2, votesThird: 2 });
  const resultPath = roomPath + "/match/rounds/" + id + "/voteResult";
  await assert.rejects(set(ref(host.db, resultPath + "/votesThird"), 1), /permission.denied/i);
  await assert.rejects(set(ref(host.db, resultPath + "/modeId"), choices.first), /permission.denied/i);
  assert.deepEqual(host.model.voteDisplay.waiting, []);
  assert.ok(host.model.voteDisplay.choices[1].voters.some(player => player.id === pendingId));
  const votePath = roomPath + "/ballots/" + id + "/" + pendingId;
  await assert.rejects(set(ref(phones[3].db, votePath), { choice: "first" }), /permission.denied/i);
  await eventually(() => host.model.liveMatch?.phase === "playing");

  await host.model.finishVotedRound(id, false, true);
  await eventually(() => host.model.liveMatch?.phase === "results" && phones.every(phone => phone.model.readyWindowRoundId === id));
  assert.equal(host.model.votedRound.awaitingReady, true);
  assert.equal(host.model.votedRound.readyClosesAt, undefined);
  for (const phone of phones.slice(0, 3)) phone.model.setReady(true);
  await eventually(() => host.model.readyPlayerIds.length === 3);
  assert.equal(host.model.readyWait.names, phones[3].session.user.name);
  assert.equal(await host.model.openRoundVote(null), false);
  assert.equal(host.model.liveMatch.phase, "results");
  const attempt = openVote(host.model.liveMatch, {
    epoch: host.model.actionHostEpoch, id: crypto.randomUUID(), eligible: host.model.voteEligibleSeats,
    modeIds: [DOUBLE_SNAKE], now: Date.now(), expiresAt: host.model.room.meta.expiresAt,
  });
  await assert.rejects(set(ref(host.db, roomPath + "/match"), attempt), /permission.denied/i);
  await assert.rejects(set(ref(phones[3].db, roomPath + "/inputs/" + pendingId + "/readyRoundId"), crypto.randomUUID()), /permission.denied/i);
  await phones[3].model.departRoom();
  await eventually(() => host.model.teams.b.length === 1);
  assert.equal(await host.model.openRoundVote(null), false);
  const replacement = client("deadline-replacement");
  await eventually(() => replacement.model.connected);
  await replacement.model.joinRoom(host.model.code);
  await eventually(() => replacement.model.inputReady);
  await replacement.model.pickSide("b");
  phones[3] = replacement;
  await eventually(() => host.model.teams.b.length === 2);
  assert.equal(host.model.readyPlayerIds.length, 3);
  phones[3].model.setReady(true);
  await eventually(() => host.model.readyPlayerIds.length === 4);

  assert.equal(await host.model.openRoundVote(null), true);
  const retriedId = host.model.liveMatch.activeRoundId;
  await eventually(() => phones.every(phone => phone.model.liveMatch?.activeRoundId === retriedId));
  assert.equal(await phones[0].model.castVote(host.model.votedRound.choices.first), true);
  await phones[3].model.departRoom();
  await eventually(() => host.model.liveMatch?.phase === "results");
  assert.equal(host.model.liveMatch.activeRoundId, id);
  assert.equal(await host.model.openRoundVote(null), false);
  await host.model.departRoom();
  console.log("Complete ballot passed: waits for all four, reveals a 2–2 result, locks it, and cancels after a voter leaves.");
}

async function checkHostedRematch() {
  // The first vote has two fixed choices. The rematch uses the game's own draw.
  const host = client("rematch-tv", "rematch-tv", function rematchModesACB(preferred, rounds, force) {
    return rounds.length ? roundVoteChoices(preferred, rounds, force) : [DOUBLE_SNAKE, ORCHARD_SPRINT];
  });
  const phones = ["a1", "a2", "b1", "b2"].map(uid => client("rematch-" + uid));
  const game = makeDemoModel();
  await eventually(() => host.model.connected && phones.every(phone => phone.model.connected));
  await host.model.createRoom();
  const { code } = host.model;
  await eventually(() => host.model.room?.hostOnline);
  for (const [index, phone] of phones.entries()) {
    await phone.model.joinRoom(code);
    await eventually(() => phone.model.inputReady);
    const side = index < 2 ? "a" : "b";
    await phone.model.pickSide(side);
    await eventually(() => phone.model.side === side);
  }
  await eventually(() => host.model.canStart);
  assert.equal(await host.model.openRoundVote(null), true);
  await eventually(() => phones.every(phone => phone.model.canCastVote));
  await Promise.all(phones.map(async function voteCB(phone) { assert.equal(await phone.model.castVote(ORCHARD_SPRINT), true); }));
  await eventually(() => host.model.liveMatch?.phase === "playing");
  const completedId = host.model.liveMatch.activeRoundId;
  game.setMatchLength(1);
  assert.equal(game.startRound(ORCHARD_SPRINT, null, host.model, null, completedId), true);
  runInAction(function bLeadsACB() {
    game.round = { ...game.round, pickups: { a: 0, b: 2 } };
    game.deadline = 0;
  });
  game.tick();
  await eventually(() => host.model.canRematch);
  const seats = { ...host.model.room.seats };

  // #308: each seated phone saves its own "Play again?" answer on the results screen, and can change it.
  const choicesPath = "rooms/" + code + "/rematchChoices/";
  const thirdUid = phones[2].session.user.uid;
  await eventually(() => phones.every(phone => phone.model.canChooseRematch));
  assert.equal(await phones[0].model.chooseRematch("rematch"), true);
  assert.equal(await phones[1].model.chooseRematch("shuffle"), true);
  assert.equal(await phones[1].model.chooseRematch("rematch"), true);
  await assert.rejects(set(ref(phones[0].db, choicesPath + completedId + "/" + thirdUid), { choice: "leave" }), /permission.denied/i);
  await assert.rejects(set(ref(phones[2].db, choicesPath + completedId + "/" + thirdUid), { choice: "stay" }), /permission.denied/i);
  await assert.rejects(set(ref(phones[2].db, choicesPath + crypto.randomUUID() + "/" + thirdUid), { choice: "leave" }), /permission.denied/i);
  await eventually(() => host.model.rematchDisplay.options[0].voters.length === 2 && host.model.rematchDisplay.waiting.length === 2);
  await eventually(() => host.model.rematchWait?.seconds > 0 && phones[0].model.phoneRematchStatus.startsWith("Waiting for "));
  // #640: only the TV can close the finished match, never a phone.
  await assert.rejects(set(ref(phones[0].db, "rooms/" + code + "/match/phase"), "lobby"), /permission.denied/i);

  // #30: each phone gets a row for its own team, and only the TV can share a result, once.
  await eventually(() => phones.every(phone => phone.model.room.roundResults?.[completedId]));
  const rows = phones.map(phone => finishedRoundsFor(phone.model.room, phone.session.user.uid));
  assert.deepEqual(rows.map(([row]) => [row.modeId, row.team, row.outcome]),
    ["a", "a", "b", "b"].map(team => [ORCHARD_SPRINT, team, "b"]));
  const resultPath = "rooms/" + code + "/roundResults/";
  const result = { outcome: "a", finishedAt: serverTimestamp(), teams: { a: { apples: 1, cancellations: 0 }, b: { apples: 0, cancellations: 0 } } };
  await assert.rejects(set(ref(host.db, resultPath + completedId), result), /permission.denied/i);
  await assert.rejects(set(ref(host.db, resultPath + crypto.randomUUID()), result), /permission.denied/i);
  await assert.rejects(set(ref(phones[0].db, resultPath + completedId), result), /permission.denied/i);

  // A rematch must point at the finished match and start again from round 1. A phone can't open it.
  const matchPath = "rooms/" + code + "/match";
  const forged = openVote(host.model.liveMatch, {
    epoch: host.model.actionHostEpoch, id: crypto.randomUUID(), eligible: host.model.voteEligibleSeats,
    modeIds: [DOUBLE_SNAKE, WRAPAROUND], tieBreakChoice: "first",
    rematchOf: completedId, now: Date.now(), expiresAt: host.model.room.meta.expiresAt,
  });
  const forgedRound = forged.rounds[forged.activeRoundId];
  function withRound(fields) {
    return { ...forged, rounds: { ...forged.rounds, [forged.activeRoundId]: { ...forgedRound, ...fields } } };
  }
  await assert.rejects(set(ref(host.db, matchPath), withRound({ number: 2 })), /permission.denied/i);
  await assert.rejects(set(ref(host.db, matchPath), withRound({ rematchOf: crypto.randomUUID() })), /permission.denied/i);
  await assert.rejects(set(ref(phones[0].db, matchPath), forged), /permission.denied/i);

  // A TV outage or reload on the match end screen keeps the finished match for the TV and the phones (#640).
  const epochAtResults = host.model.actionHostEpoch;
  goOffline(host.db);
  await eventually(() => !host.model.connected);
  goOnline(host.db);
  await eventually(() => host.model.actionHostEpoch && host.model.actionHostEpoch !== epochAtResults && host.model.canRematch
    && phones.every(phone => phone.model.rematchResult && phone.model.canChooseRematch));
  assert.equal(host.model.liveMatch.activeRoundId, completedId);

  const first = game.rematch();
  assert.equal(game.rematch(), false);
  assert.equal(await first, true);
  await eventually(() => host.model.votedRound?.rematchOf === completedId);
  const cancelledId = host.model.liveMatch.activeRoundId;
  // Once the next match is starting, the podium's question is closed.
  await assert.rejects(set(ref(phones[2].db, choicesPath + completedId + "/" + thirdUid), { choice: "leave" }), /permission.denied/i);
  assert.equal(host.model.rematchDisplay, null);

  // TV and phones get the same three modes, without the one they just played. Waiting picks nothing.
  const choices = { ...host.model.votedRound.choices };
  assert.equal(new Set(Object.values(choices)).size, 3);
  assert.ok(!Object.values(choices).includes(ORCHARD_SPRINT));
  await eventually(() => phones.every(phone => phone.model.canCastVote));
  for (const phone of phones) assert.deepEqual(phone.model.playerBallot.choices.map(({ id }) => id), Object.values(choices));
  await delay(2_000);
  await host.model.advanceRoundVote();
  assert.equal(host.model.liveMatch.phase, "voting");
  await assert.rejects(set(ref(host.db, matchPath + "/phase"), "resolving"), /permission.denied/i);

  // A short TV outage keeps the open vote and the votes in it.
  assert.equal(await phones[0].model.castVote(choices.first), true);
  const epochBefore = host.model.actionHostEpoch;
  goOffline(host.db);
  await eventually(() => !host.model.connected);
  goOnline(host.db);
  await eventually(() => host.model.actionHostEpoch && host.model.actionHostEpoch !== epochBefore
    && host.model.liveMatch?.activeRoundId === cancelledId && host.model.voteDisplay?.waiting.length === 3);

  const departing = phones[3];
  await departing.model.departRoom();
  await eventually(() => host.model.liveMatch?.activeRoundId === completedId && !host.model.canRematch
    && phones[0].model.phoneRematchStatus === "Waiting for 1 more player on Team B…");
  assert.equal(game.rematch(), false);
  // The finished result is untouched, and the cancelled vote can't be voted in or opened again.
  assert.equal(host.model.votedRound.voteResult.modeId, ORCHARD_SPRINT);
  assert.equal(host.model.votedRound.matchComplete, true);
  assert.deepEqual(game.matchSeries.score, { a: 0, b: 1 });
  const oldBallots = "rooms/" + code + "/ballots/" + cancelledId + "/";
  await assert.rejects(set(ref(phones[1].db, oldBallots + phones[1].session.user.uid), { choice: "first" }), /permission.denied/i);
  const cancelledMatch = (await get(ref(host.db, matchPath))).val();
  await assert.rejects(set(ref(host.db, matchPath), { ...cancelledMatch, phase: "voting", activeRoundId: cancelledId }), /permission.denied/i);
  await departing.model.joinRoom(code);
  await eventually(() => departing.model.inputReady);
  await departing.model.pickSide("b");
  await eventually(() => host.model.canRematch);

  assert.equal(await game.rematch(), true);
  await eventually(() => host.model.votedRound?.rematchOf === completedId);
  const rematchId = host.model.liveMatch.activeRoundId;
  assert.notEqual(rematchId, cancelledId);
  assert.deepEqual({ ...host.model.room.seats }, seats);
  assert.deepEqual({ ...host.model.currentBallots }, {});
  const staleSteering = ref(phones[0].db, "rooms/" + code + "/inputs/" + phones[0].session.user.uid + "/stick");
  await set(staleSteering, "up");

  // Two votes against one and one: the mode with two votes starts.
  const { first: winner, second, third } = host.model.votedRound.choices;
  await eventually(() => phones.every(phone => phone.model.canCastVote));
  await Promise.all([winner, winner, second, third].map(async function splitVoteCB(modeId, index) {
    assert.equal(await phones[index].model.castVote(modeId), true, phones[index].model.ballotError);
  }));
  await when(() => host.model.liveMatch?.phase === "playing", { timeout: 12_000 });
  await eventually(() => phones[0].model.steeringRoundId === rematchId);
  assert.equal(host.model.votedRound.voteResult.modeId, winner);
  assert.deepEqual(host.model.steering, [null, null, null, null]);
  assert.equal(game.startRound(winner, null, host.model, null, rematchId), true);
  assert.equal(game.startRound(winner, null, host.model, null, rematchId), undefined);
  assert.deepEqual(game.round.score, { a: 0, b: 0 });
  assert.equal(game.roundNumber, 1);
  phones[0].model.setStick("up");
  await eventually(() => host.model.steering[0] === "up");

  // The new match's first win scores once, and both matches keep their own result.
  runInAction(function aWinsACB() { game.round = { ...game.round, outcome: "a" }; });
  game.showResults(performance.now());
  await eventually(() => host.model.canRematch && host.model.liveMatch.activeRoundId === rematchId);
  assert.deepEqual(game.matchSeries.score, { a: 1, b: 0 });
  assert.equal(game.matchSeries.results.length, 1);
  await eventually(() => host.model.room.roundResults?.[rematchId]?.outcome === "a");
  assert.equal(host.model.room.roundResults[completedId].outcome, "b");

  // #640: four votes for New teams take the room to the lobby, and every phone picks a side again.
  const disconnectVote = connectRematchVote(host.model, game);
  try {
    await eventually(() => phones.every(phone => phone.model.canChooseRematch));
    await Promise.all(phones.map(phone => phone.model.chooseRematch("shuffle")));
    await eventually(() => host.model.liveMatch?.phase === "lobby" && host.model.teams.center.length === 4);
    await eventually(() => phones.every(phone => phone.model.side === "center" && !phone.model.pendingSide));
    assert.equal(host.model.liveMatch.activeRoundId, rematchId);
    assert.equal(host.model.error, null);

    // The next match starts at round 1. While it is unfinished, the TV can't leave a round's results for the lobby.
    for (const [index, phone] of phones.entries()) {
      const side = index % 2 ? "a" : "b";
      await phone.model.pickSide(side);
      await eventually(() => phone.model.side === side);
    }
    await eventually(() => host.model.canOpenVote);
    assert.equal(await host.model.openRoundVote(null), true);
    assert.equal(host.model.votedRound.number, 1);
    const [modeId] = Object.values(host.model.votedRound.choices);
    await eventually(() => phones.every(phone => phone.model.canCastVote));
    await Promise.all(phones.map(phone => phone.model.castVote(modeId)));
    await when(() => host.model.liveMatch?.phase === "playing", { timeout: 12_000 });
    await host.model.finishVotedRound(host.model.liveMatch.activeRoundId, false, true);
    await eventually(() => host.model.liveMatch.phase === "results");
    await assert.rejects(set(ref(host.db, matchPath + "/phase"), "lobby"), /permission.denied/i);
    assert.equal(await host.model.endMatch(), false);
  } finally {
    disconnectVote();
  }
  await host.model.departRoom();
  console.log("Rematch passed: fresh three-mode vote, same seats, one request, TV outage, missing-seat recovery, score reset, fresh input and new teams.");
}

async function checkHostRemoval() {
  const host = client("remover", "remover");
  const kept = client("kept", "kept");
  const removed = client("removed", "removed");
  await eventually(() => [host, kept, removed].every(each => each.model.connected));
  await host.model.createRoom();
  const code = host.model.code;
  const path = "rooms/" + code;
  await eventually(() => host.model.room?.hostOnline === true);
  await kept.model.joinRoom(code);
  await removed.model.joinRoom(code);
  await eventually(() => kept.model.inputReady && removed.model.inputReady);
  const seat = host.model.room.players.removed.seat;

  // A guest can't remove another guest, in parts or all at once.
  await assert.rejects(set(ref(kept.db, path + "/players/removed"), null), /permission.denied/i);
  await assert.rejects(set(ref(kept.db, path + "/seats/" + seat), null), /permission.denied/i);
  await assert.rejects(set(ref(kept.db, path + "/inputs/removed"), null), /permission.denied/i);
  await assert.rejects(makeRoomSync(kept.db).removePlayer(code, "removed"), /permission.denied/i);
  // The host can't free a seat or clear an input while the player stays.
  await assert.rejects(set(ref(host.db, path + "/seats/" + seat), null), /permission.denied/i);
  await assert.rejects(set(ref(host.db, path + "/inputs/removed"), null), /permission.denied/i);

  await host.model.removeGuest("removed");
  assert.equal(host.model.error, null);
  await eventually(() => !host.model.room.players?.removed && !host.model.room.seats?.[seat] && !host.model.room.inputs?.removed);
  await eventually(() => removed.model.removedRoomCode === code && removed.model.code === null);
  assert.equal(removed.model.inputReady, false);
  assert.equal(kept.model.code, code);
  assert.equal(kept.model.joined, true);
  assert.equal(host.model.room.code, code);
  await assert.rejects(set(ref(removed.db, path + "/inputs/removed"), { stick: "left" }), /permission.denied/i);

  // Removing a guest who already left changes nothing, and the lobby stays usable.
  await host.model.removeGuest("removed");
  await makeRoomSync(host.db).removePlayer(code, "removed");
  assert.equal(host.model.error, null);

  // The removed phone can join again, and self-leave still works.
  await removed.model.joinRoom(code);
  assert.equal(removed.model.code, code, removed.model.error);
  await eventually(() => removed.model.joined);
  await removed.model.departRoom();
  assert.equal(removed.model.removedRoomCode, null);
  await eventually(() => !host.model.room.players?.removed);
  await kept.model.departRoom();
  await host.model.departRoom();
  console.log("Host removal passed: guests can't remove others, the seat frees, the phone leaves, self-leave still works.");
}

// #381: the host saves the match format to the room, and every phone reads it. Only the host may write it.
async function checkPracticeSession() {
  const host = client("practice-host");
  const phones = [client("practice-first"), client("practice-second")];
  await eventually(() => host.model.connected && phones.every(phone => phone.model.connected));
  await host.model.createRoom();
  await eventually(() => host.model.actionHostEpoch);
  const code = host.model.code;
  const path = "rooms/" + code + "/practiceHostEpoch";
  const epoch = host.model.actionHostEpoch;

  await host.model.setPracticeActive(true);
  assert.equal((await get(ref(host.db, path))).exists(), false);
  for (const phone of phones) {
    await phone.model.joinRoom(code);
    await eventually(() => phone.model.inputReady);
    await phone.model.pickSide("a");
  }
  await eventually(() => host.model.teams.a.length === 2);
  await assert.rejects(set(ref(phones[0].db, path), epoch), /permission.denied/i);
  await assert.rejects(set(ref(host.db, path), crypto.randomUUID()), /permission.denied/i);

  await host.model.setPracticeActive(true);
  await eventually(() => host.model.practiceActive && phones.every(phone => phone.model.practiceActive));
  await assert.rejects(set(ref(phones[1].db, path), null), /permission.denied/i);
  assert.equal(host.model.canStart, false);

  await host.model.setPracticeActive(false);
  await eventually(() => !host.model.practiceActive && phones.every(phone => !phone.model.practiceActive));
  assert.equal((await get(ref(host.db, path))).exists(), false);

  await host.model.setPracticeActive(true);
  await eventually(() => phones.every(phone => phone.model.practiceActive));
  await set(ref(host.db, "rooms/" + code + "/hostInputEpoch"), crypto.randomUUID());
  await eventually(() => !host.model.practiceActive && phones.every(phone => !phone.model.practiceActive));
  await host.model.departRoom();
  console.log("Steering practice passed: a full pair, owner-only start and stop, and host reconnect recovery.");
}

async function checkRoomDisplayName() {
  const host = client("room-name-host");
  const renamed = client("room-name-edited", "Google Ada");
  const defaultName = client("room-name-default", "Google Bo");
  await eventually(() => host.model.connected && renamed.model.connected && defaultName.model.connected);
  await host.model.createRoom();
  const { code } = host.model;
  await eventually(() => host.model.actionHostEpoch);
  runInAction(() => { renamed.session.profile = { displayName: "Ada Horizon" }; });
  await renamed.model.joinRoom(code);
  await defaultName.model.joinRoom(code);
  await eventually(() => host.model.teams.center.length === 2);
  assert.deepEqual(host.model.teams.center.map(player => player.name), ["Ada Horizon", "Google Bo"]);

  runInAction(() => { renamed.session.profile = { displayName: "Ada After Joining" }; });
  await renamed.model.joinRoom(code);
  const playerPath = "rooms/" + code + "/players/" + renamed.session.user.uid;
  assert.equal((await get(ref(host.db, playerPath))).val().name, "Ada Horizon");
  await host.model.departRoom();
  console.log("Room display names passed: profile name, Google fallback, and stable existing seats.");
}

async function checkMatchFormat() {
  const host = client("format-host", "format-host");
  const phone = client("format-phone", "format-phone");
  await eventually(() => host.model.connected && phone.model.connected);
  await host.model.createRoom();
  const code = host.model.code;
  const path = "rooms/" + code + "/matchFormat";
  await eventually(() => host.model.room?.hostOnline === true);
  await phone.model.joinRoom(code);
  await eventually(() => phone.model.inputReady);
  // A room without the node, like an older room, has no format to show.
  assert.equal(phone.model.matchFormat, null);

  host.model.publishMatchFormat(5, false);
  await eventually(() => phone.model.matchFormat?.bestOf === 5);
  assert.deepEqual(phone.model.matchFormat, { bestOf: 5, winsNeeded: 3 });
  host.model.publishMatchFormat(5, true);
  await eventually(() => phone.model.room?.matchFormat?.locked === true);
  assert.deepEqual(phone.model.matchFormat, { bestOf: 5, winsNeeded: 3 });

  // A phone can't change or remove the format, and the host can't save an invalid one.
  await assert.rejects(set(ref(phone.db, path), { bestOf: 3, locked: false }), /permission.denied/i);
  await assert.rejects(set(ref(phone.db, path + "/bestOf"), 1), /permission.denied/i);
  await assert.rejects(set(ref(phone.db, path), null), /permission.denied/i);
  await assert.rejects(set(ref(host.db, path), { bestOf: 4, locked: false }), /permission.denied/i);
  await assert.rejects(set(ref(host.db, path), { bestOf: "5", locked: false }), /permission.denied/i);
  await assert.rejects(set(ref(host.db, path), { bestOf: 5 }), /permission.denied/i);
  await assert.rejects(set(ref(host.db, path), { bestOf: 5, locked: false, extra: 1 }), /permission.denied/i);
  // The host may change the format but not delete it; closing the room removes the whole room instead.
  await assert.rejects(set(ref(host.db, path), null), /permission.denied/i);
  assert.equal((await get(ref(phone.db, path))).val().bestOf, 5);

  await phone.model.departRoom();
  await host.model.departRoom();
  console.log("Match format passed: phones read the host's format, only the host writes it, invalid formats are refused.");
}

try {
  await checkMatchFormat();
  await checkRoomDisplayName();
  await checkPracticeSession();
  await checkInSyncActions();
  await check();
  await checkRoundActions();
  await checkWraparoundActions();
  await checkCompleteBallot();
  await checkHostedRematch();
  await checkHostRemoval();
  await checkClosingWalls();
  await checkSilentPhone();
} finally {
  for (const room of models) room.dispose();
  await Promise.all(apps.map(app => deleteApp(app)));
}
