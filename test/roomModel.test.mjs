// Model tests: the lobby's team grouping and Start round rules, with a fake room service instead of Firebase.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeAutoObservable, runInAction, when } from "mobx";
import { makeRoomModel } from "../src/model/RoomModel.js";
import { makeControllerModel } from "../src/model/ControllerModel.js";
import { makeRoomSync, playerRoomStatus } from "../src/persistence/roomSync.js";
import { connectRematchVote, connectRoomProgress, makeDemoModel } from "../src/model/DemoModel.js";
import { buildPlaylist } from "../src/model/playlist.js";
import { MODE_INTRO_MS } from "../src/model/roomVoting.js";
import { DOUBLE_SNAKE, getRoundMode, ORCHARD_SPRINT, ORCHARD_SPRINT_CRATES } from "../src/model/roundModes.js";

// A stand-in for roomSync.js: always online, and the test hands the model room data itself.
// `saved` plays the browser tab's sessionStorage, and checkHostRoom answers with `roomStatus`.
function fakeSync() {
  return {
    available: true,
    saved: null,
    roomStatus: "open",
    checkCalls: 0,
    watchConnection(receive) { receive(true); return function stopCB() {}; },
    watchServerOffset(receive) { receive(this.offset ?? 0); return function stopCB() {}; },
    async createRoom() { return "K7M4"; },
    async serverOffset() { return 0; },
    async updateMatch() { return false; },
    watchRoom() { return function stopCB() {}; },
    trackInputDisconnect() { return Promise.resolve(); },
    clearInput() { return Promise.resolve(); },
    trackHostConnection() { return Promise.resolve(); },
    saveSnake() { return Promise.resolve(); },
    async checkHostRoom() {
      this.checkCalls += 1;
      if (this.roomStatus === "offline") throw new Error("Client is offline.");
      return this.roomStatus;
    },
    savedHostRoom() { return this.saved; },
    saveHostRoom(entry) { this.saved = entry; },
    forgetHostRoom() { this.saved = null; },
    savedPlayerRoom() { return this.savedPlayer; },
    savePlayerRoom(uid, code) { this.savedPlayer = { uid, code }; },
    forgetPlayerRoom() { this.savedPlayer = null; },
  };
}

// hostOnline is what the room records about the host screen being present, so a normal room has it set.
async function hostWithPlayers(players, hostOnline = true) {
  const session = makeAutoObservable({ user: { uid: "host", name: "Host" } });
  const { model } = makeRoomModel(fakeSync(), session);
  await model.createRoom();
  model.receiveRoom({
    code: "K7M4", meta: { hostUid: "host", expiresAt: Date.now() + 60_000 },
    hostOnline, hostInputEpoch: "host-epoch", players,
  });
  return model;
}

const FULL_TEAMS = {
  ada: player("Ada", "a", "s1"), max: player("Max", "a", "s2"),
  bo: player("Bo", "b", "s3"), kim: player("Kim", "b", "s4"),
};

function player(name, side, seat) {
  return { name, side, seat };
}

test("teams group players by side in seat order", async function () {
  const model = await hostWithPlayers({
    kim: player("Kim", "b", "s4"),
    ada: player("Ada", "a", "s1"),
    bo: player("Bo", "b", "s3"),
    max: player("Max", "center", "s2"),
  });
  assert.deepEqual(model.teams.a.map(function nameCB(p) { return p.name; }), ["Ada"]);
  assert.deepEqual(model.teams.b.map(function nameCB(p) { return p.name; }), ["Bo", "Kim"]);
  assert.deepEqual(model.teams.center.map(function nameCB(p) { return p.name; }), ["Max"]);
});

test("teams pass on each player's own snake, and null for a player without one", async function () {
  const model = await hostWithPlayers({
    ada: { ...player("Ada", "a", "s1"), snake: "cowboy.brown.plain,normal.ink,smile.ink,plain,none" },
    max: { ...player("Max", "a", "s2"), snake: "propeller.red.stripes,wink.ink,tongue.red,plain,none" },
    bo: player("Bo", "b", "s3"),
  });
  const [ada, max] = model.teams.a;
  assert.equal(ada.snake.hat.id, "cowboy");
  assert.equal(ada.snake.eyes.id, "normal");
  assert.equal(max.snake.hat.id, "propeller");
  assert.equal(max.snake.eyes.id, "wink");
  assert.equal(model.teams.b[0].snake, null);
});

test("Start round explains what is missing", async function () {
  const empty = await hostWithPlayers({});
  assert.equal(empty.startBlockedReason, "Waiting for 2 more players on Team A and 2 on Team B…");

  const oneShort = await hostWithPlayers({
    ada: player("Ada", "a", "s1"), max: player("Max", "a", "s2"), bo: player("Bo", "b", "s3"),
  });
  assert.equal(oneShort.startBlockedReason, "Waiting for 1 more player on Team B…");

  const crowded = await hostWithPlayers({
    ada: player("Ada", "a", "s1"), max: player("Max", "a", "s2"), kim: player("Kim", "a", "s4"), bo: player("Bo", "b", "s3"),
  });
  assert.equal(crowded.startBlockedReason, "Team A has 3 players. One of them needs to switch to Team B.");
});

test("Start round works only with two full teams", async function () {
  const notReady = await hostWithPlayers({ ada: player("Ada", "a", "s1") });
  notReady.openRoundVote(null);
  assert.equal(notReady.roundStarting, false);

  const ready = await hostWithPlayers(FULL_TEAMS);
  assert.equal(ready.startBlockedReason, null);
  const opening = ready.openRoundVote(null);
  assert.equal(ready.roundStarting, true);
  await opening;
});

test("Start round waits for the host screen to be back in the room", async function () {
  const offline = await hostWithPlayers(FULL_TEAMS, false);
  assert.equal(offline.startBlockedReason, "Reconnecting this screen to the room… Start works again once it is back.");
  offline.openRoundVote(null);
  assert.equal(offline.roundStarting, false);
});

test("canStart agrees with startBlockedReason", async function () {
  const ready = await hostWithPlayers(FULL_TEAMS);
  assert.equal(ready.canStart, true);

  const offline = await hostWithPlayers(FULL_TEAMS, false);
  assert.equal(offline.canStart, false);

  const notReady = await hostWithPlayers({ ada: player("Ada", "a", "s1") });
  assert.equal(notReady.canStart, false);
});

test("a room that is gone blocks Start round", async function () {
  const model = await hostWithPlayers({});
  model.receiveRoom(null);
  assert.equal(model.startBlockedReason, "Create a room first.");
});

test("a pending close keeps the host's room until Firebase accepts the deletion", async function () {
  const sync = fakeSync();
  let closeCalls = 0;
  let rejectClose;
  sync.trackHostConnection = async function trackHostConnectionACB() {};
  sync.closeRoom = function closeRoomACB() {
    closeCalls += 1;
    return new Promise(function holdCloseACB(resolve, reject) {
      rejectClose = reject;
    });
  };
  const session = makeAutoObservable({ user: { uid: "host" } });
  const { model, dispose } = makeRoomModel(sync, session);
  try {
    await model.createRoom();
    model.receiveRoom({ hostOnline: true, players: FULL_TEAMS });
    const closing = model.departRoom();
    model.receiveRoom(null);
    assert.equal(model.loading, true);
    assert.equal(model.canStart, false);
    assert.equal(model.code, "K7M4");
    assert.equal(model.teams.a.length, 2);

    await model.departRoom();
    assert.equal(closeCalls, 1);
    rejectClose(new Error("Close failed"));
    await closing;
    assert.equal(model.loading, false);
    assert.equal(model.canStart, true);
    assert.equal(model.error, "Close failed");
  } finally {
    dispose();
  }
});

// After a reload the TV tab has a saved room and a fresh model. Signing in should bring the room back.
async function reloadedHost(sync, uid = "host") {
  const session = makeAutoObservable({ user: null, authChecked: false });
  const room = makeRoomModel(sync, session);
  runInAction(function signInACB() {
    session.user = { uid, name: "Host" };
    session.authChecked = true;
  });
  // Let the room check finish.
  await new Promise(setImmediate);
  return room;
}

test("a reload reopens the room this tab hosted, with the same code", async function () {
  const sync = fakeSync();
  sync.saved = { uid: "host", code: "K7M4", progress: { code: "K7M4", score: { a: 1, b: 0 }, roundNumber: 1, interrupted: false } };
  const { model, dispose } = await reloadedHost(sync);
  try {
    assert.equal(model.code, "K7M4");
    assert.equal(model.role, "host");
    assert.equal(model.restoringCode, "K7M4");
    // The TV published its presence with a fresh input epoch. As after a lost connection (#92),
    // Start waits until no phone is still steering.
    assert.equal(model.hostRecovery, "clearing");
    assert.deepEqual(model.restoredProgress.score, { a: 1, b: 0 });
    // Opening the same room again keeps the saved progress.
    assert.deepEqual(sync.saved.progress.score, { a: 1, b: 0 });

    model.receiveRoom({ code: "K7M4", meta: { hostUid: "host" }, hostOnline: true, players: FULL_TEAMS });
    assert.equal(model.restoringCode, null);
    assert.equal(model.hostRecovery, null);
    assert.equal(model.teams.a.length, 2);
  } finally {
    dispose();
  }
});

test("a closed or expired room is forgotten and the TV asks for a new room", async function () {
  for (const [status, words] of [["closed", "has closed"], ["expired", "has expired"], ["otherHost", "another account"]]) {
    const sync = fakeSync();
    sync.saved = { uid: "host", code: "K7M4" };
    sync.roomStatus = status;
    const { model, dispose } = await reloadedHost(sync);
    try {
      assert.equal(model.code, null);
      assert.equal(model.loading, false);
      assert.equal(model.restoreFailed, false);
      assert.match(model.error, new RegExp(words));
      assert.equal(sync.saved, null);
    } finally {
      dispose();
    }
  }
});

test("an offline check keeps the saved room and Try again reopens it", async function () {
  const sync = fakeSync();
  sync.saved = { uid: "host", code: "K7M4" };
  sync.roomStatus = "offline";
  const { model, dispose } = await reloadedHost(sync);
  try {
    assert.equal(model.code, null);
    assert.equal(model.restoreFailed, true);
    assert.match(model.error, /Couldn't reach your room K7M4/);
    assert.equal(sync.saved.code, "K7M4");

    sync.roomStatus = "open";
    await model.retryRestore();
    assert.equal(model.code, "K7M4");
    assert.equal(model.restoreFailed, false);
    assert.equal(model.error, null);
  } finally {
    dispose();
  }
});

test("another account on the same tab does not reopen the saved room", async function () {
  const sync = fakeSync();
  sync.saved = { uid: "host", code: "K7M4" };
  const { model, dispose } = await reloadedHost(sync, "someone-else");
  try {
    assert.equal(model.code, null);
    assert.equal(sync.checkCalls, 0);
    assert.match(model.error, /another account/);
    // Kept, so the room comes back if its host signs in again.
    assert.equal(sync.saved.code, "K7M4");
  } finally {
    dispose();
  }
});

function phoneRestoreFixture(t, snapshot, profile) {
  const sync = fakeSync();
  const room = {
    code: "K7M4",
    meta: { hostUid: "host", expiresAt: Date.now() + 60_000 },
    hostOnline: true,
    hostInputEpoch: "host-epoch",
    seats: { s1: "ada", s2: "max", s3: "bo", s4: "kim" },
    players: FULL_TEAMS,
  };
  const checks = [];
  const watches = [];
  let claims = 0;
  sync.savedPlayer = { uid: "ada", code: room.code };
  sync.checkPlayerRoom = async function checkACB(code, uid) {
    checks.push({ code, uid });
    const savedSnapshot = snapshot === undefined ? room : snapshot;
    return playerRoomStatus(savedSnapshot, uid, Date.now());
  };
  sync.watchRoom = function watchRoomACB(code, receive) {
    watches.push(code);
    receive(room);
    return function stopCB() {};
  };
  sync.openInput = async function openInputACB() {};
  sync.joinRoom = async function claimACB() { claims += 1; return room.code; };
  const session = makeAutoObservable({ user: null, authChecked: false, profile });
  const { model, dispose } = makeRoomModel(sync, session);
  t.after(dispose);
  function signIn(uid = "ada") {
    runInAction(function signInACB() {
      session.user = { uid, name: "Player" };
      session.authChecked = true;
    });
  }
  return { model, sync, room, checks, watches, signIn, claimCount: () => claims };
}

test("phone reload waits for authentication and restores the same seat once in a full room", async function (t) {
  const { model, sync, checks, watches, signIn, claimCount } = phoneRestoreFixture(t);
  model.requestSeatRestore();
  assert.deepEqual(checks, []);
  signIn();
  model.requestSeatRestore();
  await when(() => model.joined);
  model.requestSeatRestore();

  assert.deepEqual(checks, [{ code: "K7M4", uid: "ada" }]);
  assert.deepEqual(watches, ["K7M4"]);
  assert.equal(claimCount(), 0);
  assert.equal(model.room.players.ada.seat, "s1");
  assert.equal(model.side, "a");
  assert.equal(Object.keys(model.room.seats).length, 4);
  assert.deepEqual(sync.savedPlayer, { uid: "ada", code: "K7M4" });
});

test("closed, expired and removed seats are forgotten without attempting to join", async function (t) {
  const cases = [
    ["closed", null],
    ["expired", { meta: { expiresAt: 0 } }],
    ["removed", { meta: { expiresAt: Infinity }, players: FULL_TEAMS, seats: { s1: "someone-else" } }],
  ];
  for (const [status, room] of cases) {
    const { model, sync, watches, signIn, claimCount } = phoneRestoreFixture(t, room);
    model.requestSeatRestore();
    signIn();
    await when(() => model.seatRestore === status);
    assert.equal(model.joined, false);
    assert.deepEqual(watches, []);
    assert.equal(claimCount(), 0);
    assert.equal(sync.savedPlayer, null);
  }
});

test("another signed-in account does not check or reclaim the remembered seat", function (t) {
  const { model, sync, checks, watches, signIn, claimCount } = phoneRestoreFixture(t);
  model.requestSeatRestore();
  signIn("bo");
  assert.equal(model.seatRestore, "account");
  assert.deepEqual(checks, []);
  assert.deepEqual(watches, []);
  assert.equal(claimCount(), 0);
  assert.equal(sync.savedPlayer, null);
});

test("a removal between membership check and subscription cannot restore a seat", async function (t) {
  const { model, sync, room, signIn } = phoneRestoreFixture(t);
  sync.watchRoom = function watchAfterRemovalACB(code, receive) {
    receive({ ...room, players: { max: FULL_TEAMS.max }, seats: { s2: "max" } });
    return function stopCB() {};
  };
  model.requestSeatRestore();
  signIn();
  await when(() => model.seatRestore === "removed");
  assert.equal(model.code, null);
  assert.equal(sync.savedPlayer, null);
});

test("a restored seat sends the player's current snake to be saved, or none without one", async function (t) {
  const snake = "crown.yellow.plain,wink.ink,grin.white,plain,none";
  for (const profile of [{ snake }, {}]) {
    const { model, sync, signIn } = phoneRestoreFixture(t, undefined, profile);
    const saved = [];
    sync.saveSnake = async function saveSnakeACB(code, uid, text) { saved.push({ code, uid, text }); };
    model.requestSeatRestore();
    signIn();
    await when(() => model.joined);
    assert.deepEqual(saved, [{ code: "K7M4", uid: "ada", text: profile.snake }]);
  }
});

test("explicit leave forgets the restored room before a later retry", async function (t) {
  const { model, sync, signIn, checks } = phoneRestoreFixture(t);
  sync.removePlayer = async function removePlayerACB() {};
  model.requestSeatRestore();
  signIn();
  await when(() => model.joined);
  await model.departRoom();
  await model.restoreSeat();
  assert.equal(model.code, null);
  assert.equal(sync.savedPlayer, null);
  assert.equal(checks.length, 1);
});

test("the reloaded phone registers neutral input before accepting a new direction", async function (t) {
  const { model, sync, signIn, watches } = phoneRestoreFixture(t);
  const writes = [];
  let clearOldInput;
  sync.openInput = function openInputACB(code, uid, epoch) {
    writes.push({ kind: "idle", code, uid, epoch });
    if (epoch) return Promise.resolve();
    return new Promise(function waitForIdleACB(resolve) { clearOldInput = resolve; });
  };
  sync.setStick = async function setStickACB(code, uid, direction) {
    writes.push({ kind: direction, code, uid });
  };
  model.requestSeatRestore();
  signIn();
  await new Promise(setImmediate);
  model.setStick("left");
  assert.deepEqual(writes, [{ kind: "idle", code: "K7M4", uid: "ada", epoch: undefined }]);
  assert.deepEqual(watches, []);

  clearOldInput();
  await when(() => model.inputReady);
  model.setStick("right");
  assert.deepEqual(writes.slice(1), [
    { kind: "idle", code: "K7M4", uid: "ada", epoch: "host-epoch" },
    { kind: "right", code: "K7M4", uid: "ada" },
  ]);
});

test("a fresh invite takes precedence over an in-flight phone restore", async function (t) {
  const { model, sync, signIn, watches, claimCount } = phoneRestoreFixture(t);
  let finishCheck;
  sync.checkPlayerRoom = function checkACB() {
    return new Promise(function waitACB(resolve) { finishCheck = resolve; });
  };
  model.requestSeatRestore();
  signIn();
  assert.equal(model.seatRestore, "checking");

  model.openJoinForm("D9X2");
  finishCheck("open");
  await new Promise(setImmediate);
  assert.equal(model.codeInput, "D9X2");
  assert.equal(model.code, null);
  assert.equal(sync.savedPlayer, null);
  assert.deepEqual(watches, []);
  assert.equal(claimCount(), 0);
});

test("a temporary phone read failure keeps the seat remembered and retries the lookup", async function (t) {
  const { model, sync, signIn, watches } = phoneRestoreFixture(t);
  const checkPlayerRoom = sync.checkPlayerRoom;
  sync.checkPlayerRoom = async function unavailableACB() { throw new Error("Offline"); };
  model.requestSeatRestore();
  signIn();
  await when(() => model.seatRestore === "retry");
  assert.deepEqual(sync.savedPlayer, { uid: "ada", code: "K7M4" });
  assert.equal(model.loading, false);

  sync.checkPlayerRoom = checkPlayerRoom;
  await model.restoreSeat();
  assert.equal(model.joined, true);
  assert.equal(model.seatRestore, null);
  assert.deepEqual(watches, ["K7M4"]);
});

test("closing the room forgets it, so a reload starts fresh", async function () {
  const sync = fakeSync();
  sync.closeRoom = async function closeRoomACB() {};
  const session = makeAutoObservable({ user: { uid: "host" } });
  const { model, dispose } = makeRoomModel(sync, session);
  try {
    await model.createRoom();
    assert.deepEqual(sync.saved, { uid: "host", code: "K7M4" });
    model.setMatchProgress({ code: "K7M4", score: { a: 0, b: 1 }, roundNumber: 1, interrupted: false });
    assert.deepEqual(sync.saved.progress.score, { a: 0, b: 1 });

    model.receiveRoom({ code: "K7M4", meta: { hostUid: "host" }, hostOnline: true, players: {} });
    await model.departRoom();
    assert.equal(sync.saved, null);
  } finally {
    dispose();
  }
});

test("the host removes a guest and the roster updates when Firebase confirms", async function () {
  const removed = [];
  let finish;
  const sync = fakeRemoval(removed, function holdACB(resolve) { finish = resolve; });
  const { model: host } = makeRoomModel(sync, makeAutoObservable({ user: { uid: "host", name: "Host" } }));
  await host.createRoom();
  host.receiveRoom({ code: "K7M4", hostOnline: true, players: FULL_TEAMS });
  const removing = host.removeGuest("max");
  assert.equal(host.removingUid, "max");
  host.removeGuest("bo");
  assert.deepEqual(removed, ["max"]);
  host.receiveRoom({ code: "K7M4", hostOnline: true, players: withoutPlayer("max") });
  finish();
  await removing;
  assert.equal(host.removingUid, null);
  assert.deepEqual(host.teams.a.map(p => p.name), ["Ada"]);
  assert.equal(host.startBlockedReason, "Waiting for 1 more player on Team A…");
  assert.equal(host.room.code, "K7M4");
});

test("a failed removal keeps the guest and explains what happened", async function () {
  const sync = fakeRemoval([], function failACB(resolve, reject) { reject(Object.assign(new Error("denied"), { code: "PERMISSION_DENIED" })); });
  const { model } = makeRoomModel(sync, makeAutoObservable({ user: { uid: "host", name: "Host" } }));
  await model.createRoom();
  model.receiveRoom({ code: "K7M4", hostOnline: true, players: FULL_TEAMS });
  await model.removeGuest("kim");
  assert.equal(model.removingUid, null);
  assert.match(model.error, /Couldn't remove Kim/);
  assert.equal(model.teams.b.length, 2);
  await model.removeGuest("nobody");
  assert.match(model.error, /Couldn't remove Kim/);
});

test("only the host can remove guests, and not once a round is starting", async function () {
  const removed = [];
  const sync = fakeRemoval(removed, function doneACB(resolve) { resolve(); });
  const { model } = makeRoomModel(sync, makeAutoObservable({ user: { uid: "host", name: "Host" } }));
  await model.createRoom();
  model.receiveRoom({ code: "K7M4", meta: { expiresAt: Date.now() + 60_000 },
    hostOnline: true, hostInputEpoch: "host-epoch", players: FULL_TEAMS });
  const opening = model.openRoundVote(null);
  await model.removeGuest("ada");
  await opening;
  assert.deepEqual(removed, []);

  const phone = await joinedPhone(fakeRemoval(removed, function doneACB(resolve) { resolve(); }));
  await phone.removeGuest("max");
  assert.deepEqual(removed, []);
});

test("a removed phone leaves the room and says the host removed it", async function () {
  const phone = await joinedPhone(fakeRemoval([], function doneACB(resolve) { resolve(); }));
  assert.equal(phone.joined, true);
  phone.receiveRoom({ code: "K7M4", hostOnline: true, players: withoutPlayer("ada") });
  assert.equal(phone.code, null);
  assert.equal(phone.room, null);
  assert.equal(phone.inputReady, false);
  assert.equal(phone.removedRoomCode, "K7M4");
  assert.equal(phone.codeInput, "");
  phone.setCodeInput("K7M4");
  await phone.joinRoom();
  assert.equal(phone.removedRoomCode, null);
});

test("a phone leaving on its own is not reported as removed", async function () {
  const sync = fakeRemoval([], function doneACB(resolve) { resolve(); });
  let phone;
  sync.removePlayer = async function removeSelfACB() {
    phone.receiveRoom({ code: "K7M4", hostOnline: true, players: withoutPlayer("ada") });
  };
  phone = await joinedPhone(sync);
  await phone.departRoom();
  assert.equal(phone.code, null);
  assert.equal(phone.removedRoomCode, null);
});

test("Start round waits while a removal is on its way", async function () {
  let finish;
  const sync = fakeRemoval([], function holdACB(resolve) { finish = resolve; });
  const { model } = makeRoomModel(sync, makeAutoObservable({ user: { uid: "host", name: "Host" } }));
  await model.createRoom();
  model.receiveRoom({ code: "K7M4", hostOnline: true, players: FULL_TEAMS });
  assert.equal(model.canStart, true);
  const removing = model.removeGuest("bo");
  assert.equal(model.startBlockedReason, "Removing Bo…");
  model.openRoundVote(null);
  assert.equal(model.roundStarting, false);
  model.receiveRoom({ code: "K7M4", hostOnline: true, players: withoutPlayer("bo") });
  finish();
  await removing;
  assert.equal(model.startBlockedReason, "Waiting for 1 more player on Team B…");
});

test("a failed Close room during a removal leaves the Remove buttons usable", async function () {
  let finish;
  const sync = fakeRemoval([], function holdACB(resolve) { finish = resolve; });
  sync.closeRoom = async function failCloseACB() { throw new Error("Couldn't close the room."); };
  const { model } = makeRoomModel(sync, makeAutoObservable({ user: { uid: "host", name: "Host" } }));
  await model.createRoom();
  model.receiveRoom({ code: "K7M4", hostOnline: true, players: FULL_TEAMS });
  const removing = model.removeGuest("bo");
  // Close room is not blocked by the removal. Here it fails, and the room stays open.
  await model.departRoom();
  assert.equal(model.code, "K7M4");
  assert.match(model.error, /Couldn't close/);
  finish();
  await removing;
  assert.equal(model.removingUid, null);
});

// The full teams after one player is gone.
function withoutPlayer(uid) {
  const players = { ...FULL_TEAMS };
  delete players[uid];
  return players;
}

// A fake room service whose removePlayer records the uid and settles the way `settle` says.
function fakeRemoval(removed, settle) {
  const sync = fakeSync();
  sync.trackHostConnection = async function trackHostConnectionACB() {};
  sync.joinRoom = async function joinRoomACB(code) { return code; };
  sync.removePlayer = function removePlayerACB(code, uid) {
    removed.push(uid);
    return new Promise(settle);
  };
  return sync;
}

// Ada's phone, joined to room K7M4 on Team A.
async function joinedPhone(sync) {
  const { model } = makeRoomModel(sync, makeAutoObservable({ user: { uid: "ada", name: "Ada" } }));
  await model.joinRoom("K7M4");
  model.receiveRoom({ code: "K7M4", hostOnline: true, players: FULL_TEAMS });
  return model;
}

test("the TV lobby records a join and a leave event once each", async function () {
  const model = await hostWithPlayers({ ada: player("Ada", "a", "s1") });
  // Ada was already there when the TV got the room, so nothing plays for her.
  assert.deepEqual(model.lobbyEvents, []);

  model.receiveRoom({ ...model.room, players: { ada: player("Ada", "a", "s1"), bo: player("Bo", "b", "s3") } });
  model.receiveRoom({ ...model.room, players: { bo: player("Bo", "b", "s3") } });
  // A room update that changes nobody's seat adds nothing.
  model.receiveRoom({ ...model.room, players: { bo: player("Bo", "b", "s3") } });

  assert.deepEqual(model.lobbyEvents, [
    { id: "lobby-1", kind: "join", team: "b" },
    { id: "lobby-2", kind: "leave", team: "a" },
  ]);
});

test("a phone records no lobby events", async function () {
  const session = makeAutoObservable({ user: { uid: "ada", name: "Ada" } });
  const { model } = makeRoomModel(fakeSync(), session);
  runInAction(function joinAsPlayerACB() {
    model.role = "player";
    model.code = "K7M4";
  });
  model.receiveRoom({ code: "K7M4", hostOnline: true, players: { ada: player("Ada", "a", "s1") } });
  model.receiveRoom({ code: "K7M4", hostOnline: true, players: { ada: player("Ada", "a", "s1"), bo: player("Bo", "b", "s3") } });

  assert.deepEqual(model.lobbyEvents, []);
});

const COUNTDOWN_ROOM = {
  code: "K7M4",
  hostOnline: true,
  hostInputEpoch: "host-epoch",
  players: FULL_TEAMS,
  inputs: { ada: { stick: "right", hostInputEpoch: "host-epoch" } },
};

async function hostWithMatch(t, match, modes, findMode) {
  const sync = fakeSync();
  const writes = [];
  const session = makeAutoObservable({ user: { uid: "host", name: "Host" } });
  const { model, dispose } = makeRoomModel(sync, session, modes, findMode);
  t.after(dispose);
  sync.updateMatch = async function updateMatchACB(code, change) {
    const match = change(model.room.match);
    if (!match) return false;
    writes.push(match);
    model.receiveRoom({ ...model.room, match });
    return true;
  };
  sync.readBallots = async function readBallotsACB() { return model.currentBallots; };
  sync.setRoundResult = async function setRoundResultACB(code, id, result) {
    model.receiveRoom({ ...model.room, roundResults: { ...model.room.roundResults, [id]: { ...result, finishedAt: Date.now() } } });
  };
  await model.createRoom();
  const seats = { s1: "ada", s2: "max", s3: "bo", s4: "kim" };
  // Ten minutes, so a three-round series with full mode intros and countdowns fits before the room expires.
  model.receiveRoom({ ...COUNTDOWN_ROOM, meta: { hostUid: "host", expiresAt: Date.now() + 10 * 60_000 }, seats, match });
  return { model, writes, seats, sync };
}

test("older database rules can still open the vote without the optional match length", async function (t) {
  const { model, sync, writes } = await hostWithMatch(t);
  const updateMatch = sync.updateMatch;
  sync.updateMatch = async function legacyUpdateACB(code, change) {
    const next = change(model.room.match);
    if (next?.rounds[next.activeRoundId].bestOf) {
      const error = new Error("Permission denied");
      error.code = "PERMISSION_DENIED";
      throw error;
    }
    return updateMatch(code, change);
  };

  const game = makeDemoModel();
  game.applyPreset("quick", model.code);
  assert.equal(await game.openMatchVote(model, null), true);
  assert.equal(writes.length, 1);
  assert.equal(model.votedRound.bestOf, undefined);
  assert.equal(game.matchSettingsFor(model.code).bestOf, 1);
});

test("retrying a failed next-round write still requires every seat to be ready", async function (t) {
  const id = "finished-round";
  const epoch = COUNTDOWN_ROOM.hostInputEpoch;
  const { model, sync, writes } = await hostWithMatch(t, {
    hostInputEpoch: epoch, phase: "results", activeRoundId: id,
    rounds: { [id]: { number: 1, awaitingReady: true, voteResult: { modeId: DOUBLE_SNAKE } } },
  });
  const ready = { stick: "idle", hostInputEpoch: epoch, readyRoundId: id };
  const three = { ada: ready, max: ready, bo: ready };
  model.receiveRoom({ ...model.room, inputs: { ...three, kim: ready } });
  const originalUpdate = sync.updateMatch;
  sync.updateMatch = async function unavailableACB() { throw new Error("Vote write unavailable."); };
  assert.equal(await model.openRoundVote(null), false);
  assert.equal(model.error, "Vote write unavailable.");
  assert.equal(writes.length, 0);
  assert.equal(model.liveMatch.phase, "results");

  sync.updateMatch = originalUpdate;
  model.receiveRoom({ ...model.room, inputs: { ...three, kim: { ...ready, hostInputEpoch: "old-tv" } } });
  assert.equal(await model.openRoundVote(null), false);
  model.receiveRoom({ ...model.room, inputs: { ...three, kim: ready } });
  const retry = model.openRoundVote(null);
  assert.equal(await model.openRoundVote(null), false);
  assert.equal(await retry, true);
  assert.equal(writes.length, 1);
  assert.equal(model.votedRound.readyAfter, id);
});

function hostAfterMatch(t) {
  return hostWithMatch(t, {
    hostInputEpoch: COUNTDOWN_ROOM.hostInputEpoch,
    phase: "results",
    activeRoundId: "completed-match",
    rounds: { "completed-match": { number: 2, matchComplete: true, voteResult: { modeId: "orchard-sprint" }, countdownEndsAt: 1_000 } },
  });
}

test("a double rematch request opens one fresh three-mode vote in the same room with the same seats", async function (t) {
  const { model, writes, seats } = await hostAfterMatch(t);
  const first = model.rematch(null);
  assert.equal(model.rematch(null), false);
  assert.equal(await first, true);
  assert.equal(model.rematch(null), false);

  assert.equal(writes.length, 1);
  assert.equal(model.code, "K7M4");
  assert.deepEqual({ ...model.room.seats }, seats);
  assert.deepEqual(model.teams.a.map(player => player.id), ["ada", "max"]);
  assert.deepEqual(model.teams.b.map(player => player.id), ["bo", "kim"]);
  assert.equal(model.liveMatch.phase, "voting");
  assert.notEqual(model.liveMatch.activeRoundId, "completed-match");
  assert.equal(model.votedRound.rematchOf, "completed-match");
  const offered = Object.values(model.votedRound.choices);
  assert.equal(new Set(offered).size, 3);
  assert.ok(!offered.includes("orchard-sprint"), "The mode they just played is left out");
  assert.equal(model.votedRound.voteResult, undefined);
  assert.equal(model.voteDisplay.roundId, model.liveMatch.activeRoundId, "Each vote has its own round ID");
  assert.equal(model.voteDisplay.choices.length, 3);
  assert.equal(model.voteDisplay.waiting.length, 4);

  // The TV draws each voter's own snake, and gets null for a player who joined without one.
  assert.equal(model.voteDisplay.waiting[0].snake, null);
  model.room.players[model.voteDisplay.waiting[0].id].snake = "propeller.red.stripes,normal.ink,tongue.red";
  assert.equal(model.voteDisplay.waiting[0].snake.hat.id, "propeller");

  // Nothing is picked while nobody votes.
  assert.equal(await model.advanceRoundVote(), false);
  assert.equal(model.liveMatch.phase, "voting");
});

test("a missing seat pauses rematch and a replacement can restart the same completed match", async function (t) {
  const { model, writes } = await hostAfterMatch(t);
  const fullRoom = model.room;
  const { s4: departed, ...remainingSeats } = fullRoom.seats;
  const shortRoom = { seats: remainingSeats, players: withoutPlayer(departed) };
  model.receiveRoom({ ...fullRoom, ...shortRoom });
  assert.equal(model.rematch(null), false);
  assert.equal(model.startBlockedReason, "Waiting for 1 more player on Team B…");
  assert.equal(model.phoneRematchStatus, model.startBlockedReason);
  assert.equal(writes.length, 0);

  model.receiveRoom(fullRoom);
  assert.equal(await model.rematch(null), true);
  const cancelledId = model.liveMatch.activeRoundId;
  model.receiveRoom({ ...model.room, ...shortRoom });
  assert.equal(await model.advanceRoundVote(), true);
  assert.equal(model.liveMatch.phase, "results");
  assert.equal(model.liveMatch.activeRoundId, "completed-match");
  assert.equal(model.phoneRematchStatus, "Waiting for 1 more player on Team B…");

  model.receiveRoom({
    ...model.room,
    seats: { ...remainingSeats, s4: "sam" },
    players: { ...shortRoom.players, sam: player("Sam", "b", "s4") },
  });
  assert.equal(model.phoneRematchStatus, "Tap one. It starts when everyone has voted.");
  assert.equal(await model.rematch(null), true);
  assert.notEqual(model.liveMatch.activeRoundId, cancelledId);
  assert.equal(model.votedRound.eligible.s4.uid, "sam");
  assert.ok(!Object.values(model.votedRound.choices).includes("orchard-sprint"));
});

test("a rematch cancelled after its vote still leaves out the last played mode, not the voted one", async function (t) {
  const { model } = await hostAfterMatch(t);
  const fullRoom = model.room;
  assert.equal(await model.rematch(null), true);
  const { activeRoundId: id } = model.liveMatch;
  const ballots = { [id]: Object.fromEntries(["ada", "max", "bo", "kim"].map(uid => [uid, { choice: "first" }])) };
  model.receiveRoom({ ...model.room, ballots });
  assert.equal(await model.advanceRoundVote(), true);
  assert.equal(await model.advanceRoundVote(), true);
  assert.equal(model.liveMatch.phase, "modeIntro");

  model.receiveRoom({ ...model.room, players: withoutPlayer("kim") });
  assert.equal(await model.advanceRoundVote(), true);
  assert.equal(model.liveMatch.activeRoundId, "completed-match");
  model.receiveRoom({ ...model.room, players: fullRoom.players });
  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.equal(await model.rematch(null), true);
    assert.ok(!Object.values(model.votedRound.choices).includes("orchard-sprint"));
    assert.deepEqual({ ...model.currentBallots }, {}, "Old votes don't count");
    model.receiveRoom({ ...model.room, players: withoutPlayer("kim") });
    await model.advanceRoundVote();
    model.receiveRoom({ ...model.room, players: fullRoom.players });
  }
});

// #308: a seated phone on the podium. The fake sync writes each choice straight back into the room, like Firebase would.
function phoneAfterMatch(t, uid) {
  const sync = fakeSync();
  const session = makeAutoObservable({ user: { uid, name: uid } });
  const { model, dispose } = makeRoomModel(sync, session);
  t.after(dispose);
  sync.setRematchChoice = async function setRematchChoiceACB(code, roundId, playerId, choice) {
    const round = { ...model.room.rematchChoices?.[roundId], [playerId]: { choice } };
    model.receiveRoom({ ...model.room, rematchChoices: { ...model.room.rematchChoices, [roundId]: round } });
  };
  runInAction(function joinAsPlayerACB() {
    model.role = "player";
    model.code = "K7M4";
  });
  model.receiveRoom({
    ...COUNTDOWN_ROOM,
    meta: { hostUid: "host", expiresAt: Date.now() + 60_000 },
    seats: { s1: "ada", s2: "max", s3: "bo", s4: "kim" },
    match: {
      hostInputEpoch: COUNTDOWN_ROOM.hostInputEpoch, phase: "results", activeRoundId: "completed-match",
      rounds: { "completed-match": { number: 2, matchComplete: true, voteResult: { modeId: "orchard-sprint" } } },
    },
  });
  return { model, sync };
}

function votersOf(display) {
  return display.options.map(function namesCB(option) {
    return option.voters.map(function nameCB(player) { return player.name; });
  });
}

function waitingNames(display) {
  return display.waiting.map(function nameCB(player) { return player.name; });
}

test("each player's Play again choice shows on its row and the rest are still deciding", async function (t) {
  const { model } = phoneAfterMatch(t, "ada");
  assert.deepEqual(votersOf(model.rematchDisplay), [[], []]);
  assert.deepEqual(waitingNames(model.rematchDisplay), ["Ada", "Max", "Bo", "Kim"]);

  assert.equal(await model.chooseRematch("rematch"), true);
  model.receiveRoom({ ...model.room, rematchChoices: { "completed-match": {
    ...model.room.rematchChoices["completed-match"], max: { choice: "rematch" }, bo: { choice: "shuffle" },
  } } });
  assert.deepEqual(votersOf(model.rematchDisplay), [["Ada", "Max"], ["Bo"]]);
  assert.deepEqual(waitingNames(model.rematchDisplay), ["Kim"]);
  assert.equal(model.playerRematch.savedChoice, "Rematch");
  assert.equal(model.phoneRematchStatus, "Waiting for Kim…");
});

test("a player can change their Play again choice but not resend the same one", async function (t) {
  const { model } = phoneAfterMatch(t, "ada");
  assert.equal(await model.chooseRematch("shuffle"), true);
  assert.equal(await model.chooseRematch("shuffle"), false);
  assert.equal(await model.chooseRematch("rematch"), true);
  assert.equal(model.rematchChoice, "rematch");
  assert.deepEqual(votersOf(model.rematchDisplay), [["Ada"], []]);
  assert.equal(await model.chooseRematch("leave"), false);
});

test("a failed Play again save says so and lets the player try again", async function (t) {
  const { model, sync } = phoneAfterMatch(t, "ada");
  const save = sync.setRematchChoice;
  sync.setRematchChoice = async function failACB() { throw new Error("offline"); };
  assert.equal(await model.chooseRematch("rematch"), false);
  assert.equal(model.playerRematch.error, "Couldn't save your vote. Tap again.");
  assert.equal(model.playerRematch.canChoose, true);
  sync.setRematchChoice = save;
  assert.equal(await model.chooseRematch("rematch"), true);
  assert.equal(model.playerRematch.error, null);
});

test("a Play again save that never settled on one podium doesn't block the next podium", async function (t) {
  const { model, sync } = phoneAfterMatch(t, "ada");
  const save = sync.setRematchChoice;
  sync.setRematchChoice = function hangACB() { return new Promise(function neverCB() {}); };
  model.chooseRematch("rematch");
  assert.equal(model.canChooseRematch, false);
  assert.equal(model.playerRematch.pending, true);

  // The next match ends while that save is still hanging.
  model.receiveRoom({ ...model.room, match: { ...model.room.match, activeRoundId: "next-match",
    rounds: { ...model.room.match.rounds, "next-match": { number: 3, matchComplete: true } } } });
  assert.equal(model.canChooseRematch, true);
  assert.equal(model.playerRematch.pending, false);
  sync.setRematchChoice = save;
  assert.equal(await model.chooseRematch("shuffle"), true);
});

test("the phone counts the rounds of the match that just ended, not the one before it (#641)", function (t) {
  const { model } = phoneAfterMatch(t, "ada");
  const rounds = {
    "old-match": { number: 2, matchComplete: true },
    ...Object.fromEntries(["r1", "r2", "r3", "r4"].map((id, index) => [id, { number: index + 1 }])),
    ...model.room.match.rounds,
  };
  // Firebase sorts by id, so the rounds arrive in another order than they were played.
  const roundResults = {
    r4: { outcome: "a", finishedAt: 50 }, r3: { outcome: "tie", finishedAt: 40 }, r2: { outcome: "b", finishedAt: 30 },
    r1: { outcome: "a", finishedAt: 20 }, "old-match": { outcome: "b", finishedAt: 10 },
  };
  model.receiveRoom({ ...model.room, roundResults, match: { ...model.room.match, rounds } });
  assert.equal(model.matchScore, null, "The last round's result hasn't arrived");

  const finished = { ...roundResults, "completed-match": { outcome: "a", finishedAt: 60 } };
  model.receiveRoom({ ...model.room, roundResults: finished });
  assert.deepEqual(model.matchScore, { own: 3, other: 1 });

  model.receiveRoom({ ...model.room, match: { ...model.room.match, phase: "lobby" } });
  assert.equal(model.matchScore, null);
});

test("the losing team reads the same score from its own side (#641)", function (t) {
  const { model } = phoneAfterMatch(t, "kim");
  model.receiveRoom({ ...model.room, roundResults: { "completed-match": { outcome: "a", finishedAt: 60 } } });
  assert.deepEqual(model.matchScore, { own: 0, other: 1 });
});

test("a player who leaves drops out of the Play again rows", async function (t) {
  const { model } = phoneAfterMatch(t, "ada");
  model.receiveRoom({ ...model.room, rematchChoices: { "completed-match": { kim: { choice: "shuffle" } } } });
  const { kim, ...players } = model.room.players;
  const { s4, ...seats } = model.room.seats;
  model.receiveRoom({ ...model.room, players, seats });
  assert.deepEqual(votersOf(model.rematchDisplay), [[], []]);
  assert.deepEqual(waitingNames(model.rematchDisplay), ["Ada", "Max", "Bo"]);
});

test("Play again choices reset when the next match starts", async function (t) {
  const { model } = phoneAfterMatch(t, "ada");
  assert.equal(await model.chooseRematch("rematch"), true);
  const completed = model.room.match;
  model.receiveRoom({ ...model.room, match: { ...completed, phase: "voting", activeRoundId: "next-match",
    rounds: { ...completed.rounds, "next-match": { number: 1, rematchOf: "completed-match", choices: { first: "orchard-sprint" }, eligible: {} } } } });
  assert.equal(model.rematchDisplay, null);
  assert.equal(model.playerRematch, null);
  assert.equal(await model.chooseRematch("shuffle"), false);

  // A later match ends under its own round id, so nobody has chosen yet.
  model.receiveRoom({ ...model.room, match: { ...model.room.match, phase: "results",
    rounds: { ...model.room.match.rounds, "next-match": { number: 3, matchComplete: true } } } });
  assert.equal(model.rematchChoice, null);
  assert.deepEqual(waitingNames(model.rematchDisplay), ["Ada", "Max", "Bo", "Kim"]);
});

// #640: the TV after a match, with the reaction that starts what the phones voted for.
async function hostWithVote(t) {
  const host = await hostAfterMatch(t);
  t.after(connectRematchVote(host.model, makeDemoModel()));
  return host;
}

function setVotes(model, votes) {
  const choices = Object.fromEntries(Object.entries(votes).map(([uid, choice]) => [uid, { choice }]));
  model.receiveRoom({ ...model.room, rematchChoices: { "completed-match": choices } });
}

function endVoteClock(model) {
  runInAction(function clockEndedACB() { model.rematchVoteClosesAt = Date.now() - 1; });
  model.updateCountdownTime();
}

// The start of the next match is asynchronous, so let its promises finish.
function settle() { return new Promise(function waitACB(resolve) { setTimeout(resolve, 20); }); }

test("the first vote after a match starts a 15 second clock and four votes for Rematch start one new ballot", async function (t) {
  const { model, writes } = await hostWithVote(t);
  assert.equal(model.rematchWait, null);
  assert.equal(model.rematchDecision, null);

  setVotes(model, { ada: "rematch" });
  assert.deepEqual({ ...model.rematchWait }, { names: "Max, Bo and Kim", seconds: 15 });
  setVotes(model, { ada: "rematch", max: "rematch", bo: "shuffle" });
  assert.equal(model.rematchDecision, null);
  setVotes(model, {});
  assert.equal(model.rematchVoteClosesAt, null, "The clock stops when the only vote is gone");

  setVotes(model, { ada: "rematch", max: "rematch", bo: "rematch", kim: "rematch" });
  assert.equal(model.rematchStarting, true);
  await settle();
  assert.equal(writes.length, 1);
  assert.equal(model.liveMatch.phase, "voting");
  assert.equal(model.votedRound.rematchOf, "completed-match");
  assert.equal(model.votedRound.number, 1);
});

test("when the clock ends the leading choice wins, and a tie starts the rematch", async function (t) {
  for (const [votes, phase] of [
    [{ ada: "shuffle", max: "shuffle", bo: "rematch" }, "lobby"],
    [{ ada: "rematch", max: "rematch", bo: "shuffle" }, "voting"],
    [{ ada: "shuffle", max: "rematch" }, "voting"],
  ]) {
    const { model } = await hostWithVote(t);
    setVotes(model, votes);
    await settle();
    assert.equal(model.liveMatch.phase, "results", "The clock is still running");
    endVoteClock(model);
    await settle();
    assert.equal(model.liveMatch.phase, phase);
  }
});

test("New teams takes the match to the lobby, and the next match there starts at round 1", async function (t) {
  const { model } = await hostWithVote(t);
  setVotes(model, { ada: "shuffle", max: "shuffle", bo: "shuffle", kim: "rematch" });
  await settle();
  assert.equal(model.liveMatch.phase, "lobby");
  assert.equal(await model.openRoundVote(null), true);
  assert.equal(model.votedRound.number, 1);
  assert.equal(model.votedRound.rematchOf, undefined);
});

test("a rematch with an open seat shows the room code and starts when the seat is filled", async function (t) {
  const { model, writes } = await hostWithVote(t);
  const fullRoom = model.room;
  const { s4, ...seats } = fullRoom.seats;
  model.receiveRoom({ ...fullRoom, seats, players: withoutPlayer("kim") });
  setVotes(model, { ada: "rematch", max: "rematch", bo: "rematch" });
  await settle();
  assert.equal(writes.length, 0);
  assert.equal(model.rematchBlockedReason, "Waiting for 1 more player on Team B. Join with code K7M4.");

  // The replacement doesn't have to vote on the match they never played.
  model.receiveRoom({ ...model.room, seats: { ...seats, s4: "sam" }, players: { ...withoutPlayer("kim"), sam: player("Sam", "b", "s4") } });
  await settle();
  assert.equal(writes.length, 1);
  assert.equal(model.liveMatch.phase, "voting");
});

test("a rematch that can't start waits for Try again", async function (t) {
  const { model, sync } = await hostWithVote(t);
  const save = sync.updateMatch;
  let attempts = 0;
  sync.updateMatch = async function offlineACB() { attempts += 1; throw new Error("offline"); };
  setVotes(model, { ada: "rematch", max: "rematch", bo: "rematch", kim: "rematch" });
  await settle();
  assert.equal(model.error, "Couldn't start the rematch. Check your internet.");
  await settle();
  assert.equal(attempts, 1);

  sync.updateMatch = save;
  assert.equal(await makeDemoModel().startVotedChoice(model), true);
  assert.equal(model.error, null);
  assert.equal(model.liveMatch.phase, "voting");
});

test("Try again during the vote only clears the error", async function (t) {
  const { model, writes } = await hostWithVote(t);
  setVotes(model, { ada: "shuffle" });
  model.setError(new Error("offline"));
  assert.equal(makeDemoModel().startVotedChoice(model), false);
  await settle();
  assert.equal(model.error, null);
  assert.equal(writes.length, 0);
  assert.equal(model.liveMatch.phase, "results");
});

test("Back to lobby ends the vote, so no rematch starts by itself", async function (t) {
  const { model, writes } = await hostWithVote(t);
  setVotes(model, { ada: "rematch" });
  assert.equal(await model.endMatch(), true);
  assert.equal(model.liveMatch.phase, "lobby");
  assert.equal(model.rematchVoteClosesAt, null);
  setVotes(model, { ada: "rematch", max: "rematch", bo: "rematch", kim: "rematch" });
  await settle();
  assert.equal(model.liveMatch.phase, "lobby");
  assert.equal(writes.length, 1);
  assert.equal(await model.endMatch(), false);
});

test("a phone leaves its team when New teams wins, but not after Back to lobby or a reload", async function (t) {
  async function sidesAfter(votes, reloaded = false) {
    const { model, sync } = phoneAfterMatch(t, "ada");
    const sides = [];
    sync.setSide = async function setSideACB(code, uid, side) { sides.push(side); };
    const lobby = { ...model.room, match: { ...model.room.match, phase: "lobby" },
      rematchChoices: { "completed-match": Object.fromEntries(Object.entries(votes).map(([uid, choice]) => [uid, { choice }])) } };
    if (reloaded) model.receiveRoom({ ...lobby, match: null });
    model.receiveRoom(lobby);
    await settle();
    return sides;
  }
  assert.deepEqual(await sidesAfter({ ada: "rematch", max: "shuffle", bo: "shuffle" }), ["center"]);
  assert.deepEqual(await sidesAfter({ ada: "rematch", max: "shuffle" }), []);
  assert.deepEqual(await sidesAfter({ max: "shuffle", bo: "shuffle" }, true), []);
});

test("the finished match and its vote come back after a TV reload", async function (t) {
  const { model } = await hostAfterMatch(t);
  const game = makeDemoModel();
  assert.equal(game.finishedMatchFor(model), null);
  game.restoreRoomProgress({ code: "K7M4", score: { a: 1, b: 0 }, roundNumber: 1,
    series: { bestOf: 1, results: [{ id: "completed-match", outcome: "a", modeId: ORCHARD_SPRINT }] } });
  assert.equal(game.finishedMatchFor(model).winner, "a");
  assert.equal(await game.rematch(model), true);
  assert.equal(model.votedRound.rematchOf, "completed-match");
});

function firstRoundMatch(phase, countdownEndsAt) {
  return {
    hostInputEpoch: COUNTDOWN_ROOM.hostInputEpoch,
    phase,
    activeRoundId: "first-round",
    rounds: { "first-round": { number: 1, countdownEndsAt, voteResult: { modeId: "double-snake" } } },
  };
}

function laterRoundMatch(phase, id = "second-round", number = 2) {
  return {
    hostInputEpoch: COUNTDOWN_ROOM.hostInputEpoch,
    phase,
    activeRoundId: id,
    rounds: { [id]: { number, countdownEndsAt: 13_000, voteResult: { modeId: ORCHARD_SPRINT } } },
  };
}

async function countdownPhone(t, presses = [], offset = 0, readyWrites = [], afterReadyWrite) {
  const sync = fakeSync();
  sync.offset = offset;
  sync.joinRoom = async function joinRoomACB(code) { return code; };
  sync.openInput = async function openInputACB() {};
  sync.setStick = async function setStickACB(code, uid, direction, roundId) { presses.push([direction, roundId]); };
  sync.keepStickHeld = async function keepStickHeldACB() {};
  sync.sendButton = async function sendButtonACB(code, uid, button) { presses.push(button); };
  sync.setReady = async function setReadyACB(code, uid, roundId) {
    readyWrites.push({ code, uid, roundId });
    afterReadyWrite?.();
  };
  const session = makeAutoObservable({ user: { uid: "ada", name: "Ada" } });
  const { model, dispose } = makeRoomModel(sync, session);
  t.after(dispose);
  await model.joinRoom(COUNTDOWN_ROOM.code);
  model.receiveRoom(COUNTDOWN_ROOM);
  model.setInputReady();
  return model;
}

test("the first countdown releases a held stick and ignores steering and actions before Go", async function (t) {
  t.mock.timers.enable({ apis: ["Date"], now: 10_000 });
  const presses = [];
  const phone = await countdownPhone(t, presses);
  phone.setStick("right");
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: firstRoundMatch("countdown", 13_000) });

  assert.equal(phone.roundCountdown, "3");
  assert.equal(phone.stick, "idle");
  assert.deepEqual(phone.steering, [null, null, null, null]);
  phone.setStick("up");
  phone.pressButton("dash");
  assert.deepEqual(presses, [["right", null], ["idle", null]]);

  t.mock.timers.tick(3100);
  phone.updateCountdownTime();
  assert.equal(phone.roundCountdown, "1");
  assert.equal(phone.countdownInputPaused, true);

  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: firstRoundMatch("playing", 13_000) });
  assert.equal(phone.roundCountdown, "Go!");
  assert.equal(phone.countdownInputPaused, false);
  assert.deepEqual(phone.steering, [null, null, null, null]);
  phone.setStick("up");
  assert.deepEqual(presses, [["right", null], ["idle", null], ["up", "first-round"]]);
  phone.receiveRoom({
    ...phone.room,
    inputs: { ada: { stick: "up", hostInputEpoch: "host-epoch", stickRoundId: "first-round" } },
  });
  assert.deepEqual(phone.steering, ["up", null, null, null]);
});

test("between-round phases release the old stick and ignore new input until the shared Go", async function (t) {
  t.mock.timers.enable({ apis: ["Date"], now: 10_000 });
  const presses = [];
  const phone = await countdownPhone(t, presses);
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: firstRoundMatch("playing", 9_000) });
  phone.setStick("right");
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: firstRoundMatch("results", 9_000) });
  assert.equal(phone.phoneBetweenRounds.phase, "results");
  assert.equal(phone.stick, "idle");

  for (const phase of ["voting", "resolving", "modeIntro", "countdown"]) {
    phone.receiveRoom({ ...COUNTDOWN_ROOM, match: laterRoundMatch(phase) });
    phone.setStick("up");
    assert.equal(phone.pressButton("dash"), false);
    assert.deepEqual(phone.steering, [null, null, null, null]);
  }
  assert.equal(phone.phoneBetweenRounds.mode, "Orchard Sprint");
  assert.equal(phone.roundCountdown, "3");
  assert.deepEqual(presses, [["right", "first-round"], ["idle", null]]);

  t.mock.timers.tick(3000);
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: laterRoundMatch("playing") });
  assert.equal(phone.roundCountdown, "Go!");
  assert.equal(phone.phoneBetweenRounds, null);
  assert.equal(phone.stick, "idle");
  phone.setStick("left");
  assert.deepEqual(presses.at(-1), ["left", "second-round"]);
});

test("an interrupted touch returns the phone and the room to neutral, and a fresh press works", async function (t) {
  // The controller view calls clearInput on touch cancel, a hidden tab, blur and rotation (#95).
  const presses = [];
  const room = await countdownPhone(t, presses);
  const controller = makeControllerModel(room);
  controller.setStick("right");
  assert.equal(controller.setActionHeld("dash", true), true);

  controller.clearInput();
  assert.equal(controller.stick, "idle");
  assert.deepEqual(controller.heldActions, {});
  assert.equal(room.stick, "idle");
  assert.deepEqual(presses, [["right", null], "dash", ["idle", null]]);

  // A second interruption, such as blur right after visibilitychange, must not write again.
  controller.clearInput();
  assert.equal(presses.length, 3);

  // Dash was still marked as held before the interruption. After it, a new press must reach the room.
  assert.equal(controller.setActionHeld("dash", true), true);
  controller.setStick("up");
  assert.deepEqual(presses.slice(3), ["dash", ["up", null]]);
});

test("the TV lets go of a direction when the phone goes silent, until a new press (#208)", async function (t) {
  t.mock.timers.enable({ apis: ["Date"], now: 10_000 });
  const tv = await hostWithPlayers(FULL_TEAMS);
  // Leaving stops the timer that checks held directions.
  t.after(tv.leaveRoom);
  function receiveStick(stick, heldAt) {
    tv.receiveRoom({ ...tv.room, inputs: { ada: { stick, heldAt, hostInputEpoch: "host-epoch" } } });
  }

  receiveStick("right", 1);
  t.mock.timers.tick(2000);
  receiveStick("right", 2);
  t.mock.timers.tick(2000);
  tv.releaseSilentInputs();
  assert.equal(tv.steering[0], "right", "a confirmed hold keeps steering");

  t.mock.timers.tick(1000);
  tv.releaseSilentInputs();
  assert.equal(tv.steering[0], null, "three silent seconds let go");
  receiveStick("right", 3);
  assert.equal(tv.steering[0], null, "a late signal does not bring the old direction back");

  receiveStick("idle", 3);
  receiveStick("right", 3);
  assert.equal(tv.steering[0], "right", "a fresh press steers again");
});

test("a phone on older rules, without hold signals, keeps steering (#208)", async function (t) {
  t.mock.timers.enable({ apis: ["Date"], now: 10_000 });
  const tv = await hostWithPlayers(FULL_TEAMS);
  // Leaving stops the timer that checks held directions.
  t.after(tv.leaveRoom);
  tv.receiveRoom({ ...tv.room, inputs: { ada: { stick: "right", hostInputEpoch: "host-epoch" } } });
  t.mock.timers.tick(10_000);
  tv.releaseSilentInputs();
  assert.equal(tv.steering[0], "right");
});

test("the scorecard uses each player's synced readiness and the next ballot clears it", async function (t) {
  const writes = [];
  const phone = await countdownPhone(t, [], 0, writes);
  const match = firstRoundMatch("results", 9_000);
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match });
  phone.setReady(true);
  assert.equal(writes.at(-1).roundId, match.activeRoundId);

  const inputs = { ada: { ...COUNTDOWN_ROOM.inputs.ada, readyRoundId: match.activeRoundId } };
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match, inputs });
  assert.equal(phone.phoneBetweenRounds.ready, true);
  assert.deepEqual([...phone.readyPlayerIds], ["ada"]);

  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: laterRoundMatch("voting"), inputs });
  assert.equal(phone.readyRoundId, null);
  assert.equal(writes.at(-1).roundId, null);
  assert.deepEqual([...phone.readyPlayerIds], []);
});

test("the phone knows which round is over and who it waits for (#641)", async function (t) {
  const phone = await countdownPhone(t);
  const match = laterRoundMatch("results");
  match.rounds["second-round"].awaitingReady = true;
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match });
  assert.equal(phone.phoneBetweenRounds.number, 2);
  assert.equal(phone.phoneBetweenRounds.waiting, "Ada, Max, Bo and Kim");

  const inputs = Object.fromEntries(["ada", "max", "bo"].map(function readyInputCB(uid) {
    return [uid, { hostInputEpoch: COUNTDOWN_ROOM.hostInputEpoch, readyRoundId: "second-round" }];
  }));
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match, inputs });
  assert.equal(phone.phoneBetweenRounds.waiting, "Kim");
});

test("a rejected readiness write can be retried on the same scorecard", async function (t) {
  const writes = [];
  const phone = await countdownPhone(t, [], 0, writes, function rejectFirstACB() {
    if (writes.length === 1) throw new Error("Could not save readiness");
  });
  const match = firstRoundMatch("results", 9_000);
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match });
  phone.setReady(true);
  await when(() => phone.error === "Could not save readiness", { timeout: 1000 });
  assert.equal(phone.readyRoundId, null);

  phone.setReady(true);
  assert.deepEqual(writes.map(function idCB(write) { return write.roundId; }), [match.activeRoundId, match.activeRoundId]);
  assert.equal(phone.error, null);
});

test("readiness belongs to one round and disconnecting or leaving the round clears it", async function (t) {
  const writes = [];
  const phone = await countdownPhone(t, [], 0, writes);
  phone.setReady(true);
  assert.equal(phone.readyRoundId, null);

  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: laterRoundMatch("modeIntro") });
  assert.equal(phone.phoneBetweenRounds.ready, false);
  phone.setReady(true);
  assert.equal(phone.phoneBetweenRounds.ready, false);
  const readyInputs = { ada: { ...COUNTDOWN_ROOM.inputs.ada, readyRoundId: "second-round" } };
  phone.receiveRoom({ ...COUNTDOWN_ROOM, inputs: readyInputs, match: laterRoundMatch("modeIntro") });
  assert.equal(phone.phoneBetweenRounds.ready, true);
  assert.deepEqual(writes, [{ code: COUNTDOWN_ROOM.code, uid: "ada", roundId: "second-round" }]);

  phone.receiveRoom({ ...COUNTDOWN_ROOM, inputs: readyInputs, match: laterRoundMatch("countdown") });
  assert.equal(phone.phoneBetweenRounds.ready, true);
  phone.setReady(false);
  assert.equal(phone.phoneBetweenRounds.ready, false);
  assert.equal(writes.at(-1).roundId, null);
  phone.setReady(true);
  phone.setConnected(false);
  assert.equal(phone.readyRoundId, null);
  phone.setReady(true);
  assert.equal(phone.phoneBetweenRounds.ready, false);

  phone.setConnected(true);
  phone.setInputReady();
  phone.setReady(true);
  assert.equal(phone.readyRoundId, "second-round");
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: laterRoundMatch("playing") });
  assert.equal(phone.readyRoundId, null);
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: laterRoundMatch("modeIntro", "third-round", 3) });
  assert.equal(phone.phoneBetweenRounds.ready, false);
  phone.setReady(true);
  assert.equal(phone.readyRoundId, "third-round");
});

test("the phone shows the next mode before every round and counts the seconds down (#641)", async function (t) {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 10_000 });
  const phone = await countdownPhone(t);
  function roomInIntro(match) {
    const round = match.rounds[match.activeRoundId];
    const choices = { first: round.voteResult.modeId };
    const timed = { ...round, choices, eligible: {}, countdownEndsAt: Date.now() + 12_000 };
    return { ...COUNTDOWN_ROOM, match: { ...match, rounds: { [match.activeRoundId]: timed } } };
  }
  for (const match of [firstRoundMatch("modeIntro", 0), laterRoundMatch("modeIntro")]) {
    phone.receiveRoom(roomInIntro(match));
    assert.equal(phone.nextMode.label, getRoundMode(match.rounds[match.activeRoundId].voteResult.modeId).label);
    assert.ok(phone.nextMode.detail);
    assert.equal(phone.nextMode.timeLeft.seconds, 12);
    t.mock.timers.tick(1_000);
    assert.equal(phone.nextMode.timeLeft.seconds, 11);
  }
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: laterRoundMatch("countdown") });
  assert.equal(phone.nextMode, null);
});

test("a reconnecting phone uses the shared deadline and a late phone joins play without a countdown", async function (t) {
  t.mock.timers.enable({ apis: ["Date"], now: 12_500 });
  const phone = await countdownPhone(t, [], 4000);
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: firstRoundMatch("countdown", 17_000) });
  assert.equal(phone.roundCountdown, "1");
  phone.setConnected(false);
  assert.equal(phone.roundCountdown, null);

  t.mock.timers.tick(2000);
  phone.setConnected(true);
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: firstRoundMatch("playing", 17_000) });
  assert.equal(phone.roundCountdown, null);

  const latePhone = await countdownPhone(t);
  latePhone.receiveRoom({ ...COUNTDOWN_ROOM, match: firstRoundMatch("playing", 13_000) });
  assert.equal(latePhone.roundCountdown, null);
  assert.equal(latePhone.countdownInputPaused, false);
});

test("later rounds reset held directions and ignore steering from the previous round", async function (t) {
  const presses = [];
  const phone = await countdownPhone(t, presses);
  const first = firstRoundMatch("playing", 0);
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match: first });
  phone.setStick("up");
  assert.deepEqual(presses, [["up", "first-round"]]);

  const next = {
    ...first,
    phase: "playing",
    activeRoundId: "second-round",
    rounds: { ...first.rounds, "second-round": { number: 2 } },
  };
  const oldInput = { stick: "up", hostInputEpoch: COUNTDOWN_ROOM.hostInputEpoch, stickRoundId: "first-round" };
  phone.receiveRoom({ ...phone.room, match: next, inputs: { ada: oldInput } });

  assert.equal(phone.stick, "idle");
  assert.deepEqual(phone.steering, [null, null, null, null]);
  phone.setStick("up");
  assert.deepEqual(presses, [["up", "first-round"], ["idle", "second-round"], ["up", "second-round"]]);
  phone.receiveRoom({
    ...phone.room,
    inputs: { ada: { ...oldInput, stickRoundId: "second-round" } },
  });
  assert.deepEqual(phone.steering, ["up", null, null, null]);
});

test("an unavailable winner keeps its recorded result and opens a fresh ballot", async function (t) {
  let available = true;
  function findMode(id) {
    return id === ORCHARD_SPRINT && !available ? undefined : getRoundMode(id);
  }
  const { model, writes, seats } = await hostWithMatch(t, null, () => [DOUBLE_SNAKE, ORCHARD_SPRINT], findMode);
  const forecast = { temperature: 7 };
  assert.equal(await model.openRoundVote(forecast, undefined, null, null, 5), true);
  const lostId = model.liveMatch.activeRoundId;
  const ballots = ballotsFor("second");
  model.receiveRoom({ ...model.room, ballots: { [lostId]: ballots } });
  assert.equal(await model.advanceRoundVote(), true);
  assert.equal(await model.advanceRoundVote(), true);
  assert.equal(model.votedRound.voteResult.modeId, ORCHARD_SPRINT);

  available = false;
  assert.deepEqual(model.voteDisplay.choices.map(({ label }) => label), ["Double Snake", "Unavailable mode"]);
  await model.advanceRoundVote();
  assert.equal(model.liveMatch.phase, "voting");
  const freshId = model.liveMatch.activeRoundId;
  assert.notEqual(freshId, lostId);
  assert.equal(model.votedRound.number, 1);
  assert.equal(model.votedRound.bestOf, 5);
  assert.deepEqual({ ...model.votedRound.choices }, { first: DOUBLE_SNAKE });
  assert.equal(model.liveMatch.rounds[lostId].voteResult.modeId, ORCHARD_SPRINT);
  assert.equal(model.voteForecast.forecast.temperature, 7);
  assert.match(model.voteStatus, /winning mode is unavailable/i);
  assert.deepEqual({ ...model.room.seats }, seats);
  assert.equal(writes.filter(match => match.phase === "voting").length, 2);
});

function ballotsFor(choice) {
  return Object.fromEntries(Object.keys(FULL_TEAMS).map(uid => [uid, { choice }]));
}

test("three rounds keep their distinct vote winners and launch once with the same seats", async function (t) {
  t.mock.timers.enable({ apis: ["Date"], now: 10_000 });
  const winners = [DOUBLE_SNAKE, ORCHARD_SPRINT, ORCHARD_SPRINT_CRATES];
  // Use three catalogue modes, including the opt-in pilot only in this test.
  let choices = [DOUBLE_SNAKE, ORCHARD_SPRINT];
  const { model, writes, seats } = await hostWithMatch(t, null, () => choices);
  const phone = await countdownPhone(t);
  const game = makeDemoModel();
  game.setMatchLength(5);
  t.after(() => game.leaveDemo());
  const ids = [];
  for (const [index, winner] of winners.entries()) {
    if (index === 0) {
      assert.equal(await model.openRoundVote(null), true);
    } else {
      choices = [DOUBLE_SNAKE, winner];
      const id = ids[index - 1];
      const readyInput = { stick: "idle", hostInputEpoch: model.actionHostEpoch, readyRoundId: id };
      const threeReady = { ada: readyInput, max: readyInput, bo: readyInput };
      model.receiveRoom({ ...model.room, inputs: { ...threeReady, kim: { ...readyInput, readyRoundId: "old-round" } } });
      assert.deepEqual(model.readyPlayerIds, ["ada", "max", "bo"]);
      assert.equal(model.readyWait.names, "Kim");
      assert.equal(model.readyWait.text, "Waiting for Kim to press Ready.");
      assert.equal(model.startBlockedReason, model.readyWait.text);
      game.playNextRound();
      game.tick();
      assert.equal(model.voteRequest, null, "No vote is requested while Kim is waiting");
      assert.equal(model.liveMatch.phase, "results");

      t.mock.timers.tick(31_000);
      game.tick();
      assert.equal(model.liveMatch.phase, "results");
      model.receiveRoom({ ...model.room, inputs: { ...threeReady, kim: readyInput } });
      game.tick();
      game.tick();
      await when(() => model.liveMatch.phase === "voting", { timeout: 1000 });
    }
    const id = model.liveMatch.activeRoundId;
    assert.equal(model.liveMatch.phase, "voting");
    const slot = model.votedRound.choices.first === winner ? "first" : "second";
    assert.equal(model.votedRound.choices[slot], winner);
    model.receiveRoom({ ...model.room, ballots: { [id]: ballotsFor(slot) } });
    assert.equal(await model.advanceRoundVote(), true);
    assert.equal(await model.advanceRoundVote(), true);
    t.mock.timers.tick(MODE_INTRO_MS);
    assert.equal(await model.advanceRoundVote(), true);
    if (index === 1) {
      phone.setConnected(false);
      phone.setConnected(true);
      phone.receiveRoom(model.room);
      phone.setInputReady();
    }
    t.mock.timers.tick(3000);
    assert.equal(await model.advanceRoundVote(), true);
    assert.equal(game.startRound(winner, null, model, null, id), true);
    assert.deepEqual({ ...game.round.score }, { a: 0, b: index });
    assert.equal(model.canClaimVotedRound(id, winner), false);
    if (index > 0) assert.equal(await model.finishVotedRound(ids[index - 1]), false);
    phone.receiveRoom(model.room);
    assert.equal(phone.steeringRoundId, id);
    assert.deepEqual(phone.steering, [null, null, null, null]);
    assert.deepEqual({ ...model.room.seats }, seats);
    assert.equal(game.roundActions.id, id);
    ids.push(id);
    runInAction(function teamBLeadsAtTimeoutACB() {
      const { b } = game.round;
      game.round = { ...game.round, b: { ...b, growth: 1 }, pickups: { a: 0, b: 2 } };
      game.deadline = 0;
    });
    game.tick();
    assert.equal(model.liveMatch.phase, "results");
  }
  assert.equal(new Set(ids).size, 3);
  assert.equal(writes.filter(match => match.phase === "voting").length, 3);
  assert.deepEqual(ids.map(id => model.liveMatch.rounds[id].voteResult.modeId), winners);
  assert.equal(writes.filter(match => match.phase === "playing").length, 3);
  assert.deepEqual(ids.map(id => model.room.roundResults[id].outcome), ["b", "b", "b"]);
});

test("the hosted playlist advances and survives TV and phone reloads", async function (t) {
  t.mock.timers.enable({ apis: ["Date"], now: 10_000 });
  const options = { seed: 42, modeIds: [DOUBLE_SNAKE, ORCHARD_SPRINT, ORCHARD_SPRINT_CRATES] };
  const playlist = buildPlaylist(options);
  assert.deepEqual(new Set(playlist), new Set([DOUBLE_SNAKE, ORCHARD_SPRINT]));

  // Use the real host storage adapter with an in-memory stand-in for sessionStorage.
  const entries = new Map();
  const storage = {
    getItem(key) { return entries.get(key); },
    setItem(key, value) { entries.set(key, value); },
  };
  const persistence = makeRoomSync(null, storage);

  async function loadHost(progress) {
    const { model: room, sync } = await hostWithMatch(t);
    sync.saveHostRoom = persistence.saveHostRoom;
    sync.setMatchFormat = async function saveMatchFormatACB() {};
    const game = makeDemoModel();
    t.after(connectRoomProgress(room, game));
    if (progress) {
      room.finishRestore(room.code, progress);
      room.receiveRoom({ ...room.room, inputs: {} });
      room.hostPresenceRestored();
    }
    return { room, game };
  }

  async function startScheduledRound(room, game, modeId) {
    assert.equal(await game.openMatchVote(room, null), true);
    assert.deepEqual({ ...room.votedRound.choices }, { first: modeId });
    const id = room.liveMatch.activeRoundId;
    room.receiveRoom({ ...room.room, ballots: { [id]: ballotsFor("first") } });
    assert.equal(await room.advanceRoundVote(), true);
    assert.equal(await room.advanceRoundVote(), true);
    t.mock.timers.tick(MODE_INTRO_MS);
    assert.equal(await room.advanceRoundVote(), true);
    t.mock.timers.tick(3000);
    assert.equal(await room.advanceRoundVote(), true);
    assert.equal(game.startRound(modeId, null, room, null, id), true);
    return id;
  }

  function finishRound(game) {
    runInAction(function teamBLeadsAtTimeoutACB() {
      const { b } = game.round;
      game.round = { ...game.round, b: { ...b, growth: 1 }, pickups: { a: 0, b: 2 } };
      game.deadline = 0;
    });
    game.tick();
  }

  const original = await loadHost();
  original.game.setMatchLength(7, original.room.code);
  assert.equal(original.game.setMatchPlaylist(original.room.code, options), true);
  assert.equal(await original.game.openMatchVote(original.room, null), true);
  const openingSave = persistence.savedHostRoom().progress;
  assert.equal(openingSave.roundNumber, 0);
  assert.deepEqual(openingSave.series.playlist, playlist);

  const firstReload = await loadHost(openingSave);
  await startScheduledRound(firstReload.room, firstReload.game, playlist[0]);
  assert.equal(firstReload.game.roundNumber, 1);
  assert.equal(firstReload.game.setMatchPlaylist(firstReload.room.code, null), false);
  finishRound(firstReload.game);
  const finishedSave = persistence.savedHostRoom().progress;
  assert.equal(finishedSave.roundNumber, 1);
  assert.deepEqual(finishedSave.series.playlist, playlist);

  const betweenRounds = await loadHost(finishedSave);
  const interruptedId = await startScheduledRound(betweenRounds.room, betweenRounds.game, playlist[1]);
  const activeSave = persistence.savedHostRoom().progress;
  assert.equal(activeSave.interrupted, true);

  const duringRound = await loadHost(activeSave);
  const resumedId = await startScheduledRound(duringRound.room, duringRound.game, playlist[1]);
  assert.notEqual(resumedId, interruptedId);
  assert.equal(duringRound.game.roundNumber, 2);
  assert.deepEqual({ ...duringRound.game.round.score }, { a: 0, b: 1 });
  assert.deepEqual(duringRound.game.matchSeries.playlist, playlist);
  assert.deepEqual(duringRound.game.matchSeries.results.map(({ outcome }) => outcome), ["b", "interrupted"]);

  // A phone has no local copy of the queue. A fresh phone model sees the same scheduled room round.
  const phone = await countdownPhone(t);
  phone.receiveRoom(duringRound.room.room);
  assert.equal(phone.steeringRoundId, resumedId);
  assert.equal(phone.votedRound.voteResult.modeId, playlist[1]);
  finishRound(duringRound.game);
  const lastId = duringRound.room.liveMatch.activeRoundId;
  const ready = Object.fromEntries(Object.keys(FULL_TEAMS).map(uid => [uid, {
    stick: "idle", hostInputEpoch: duringRound.room.actionHostEpoch, readyRoundId: lastId,
  }]));
  duringRound.room.receiveRoom({ ...duringRound.room.room, inputs: ready });
  await startScheduledRound(duringRound.room, duringRound.game, playlist[0]);
  assert.equal(duringRound.game.roundNumber, 3);
  assert.deepEqual({ ...duringRound.game.round.score }, { a: 0, b: 2 });
});

async function phoneWithActions(t, send) {
  const sync = fakeSync();
  sync.joinRoom = async function joinRoomACB(code) { return code; };
  sync.openInput = async function openInputACB() {};
  sync.sendRoundAction = send;
  const session = makeAutoObservable({ user: { uid: "ada", name: "Ada" } });
  const { model, dispose } = makeRoomModel(sync, session);
  t.after(dispose);
  await model.joinRoom(COUNTDOWN_ROOM.code);
  model.receiveRoom({ ...COUNTDOWN_ROOM, match: firstRoundMatch("playing", 0) });
  model.setInputReady();
  return model;
}

function showAction(phone, state, { events, denied, id = "dash", cooldownProgress } = {}) {
  const slot = { id, slot: 0, label: id === "dash" ? "Dash" : "Quick turn", state, cooldownProgress };
  phone.receiveRoom({
    ...phone.room,
    roundActions: {
      id: "first-round", active: true, modeId: "double-snake", hostInputEpoch: COUNTDOWN_ROOM.hostInputEpoch,
      a: [slot], events, denied,
    },
  });
}

test("the phone waits for the TV to confirm, show cooldown progress and replace a slot", async function (t) {
  const sent = [];
  const phone = await phoneWithActions(t, async function sendACB(code, uid, request) { sent.push(request); });
  assert.equal(phone.phoneActions.loading, true);
  showAction(phone, "ready");
  assert.equal(phone.pressButton("dash"), true);
  assert.equal(sent.length, 1);
  assert.equal(phone.phoneActions.slots[0].state, "ready");
  assert.deepEqual(phone.actionFeedback, []);

  showAction(phone, "pending");
  assert.equal(phone.phoneActions.slots[0].state, "pending");
  const events = {
    21: { id: 21, actionId: "dash", team: "a" },
    22: { id: 22, actionId: "dash", team: "b" },
  };
  showAction(phone, "cooldown", { events, cooldownProgress: 0.25 });
  assert.deepEqual(phone.actionFeedback, [events[21]]);
  assert.equal(phone.phoneActions.slots[0].cooldownProgress, 0.25);
  assert.equal(phone.pressButton("dash"), false);
  assert.equal(sent.length, 1);
  assert.equal(phone.actionDenial.reason, "cooldown");

  showAction(phone, "ready", { events });
  assert.equal(phone.phoneActions.slots[0].state, "ready");
  const confirmation = phone.actionFeedback;
  showAction(phone, "spent", { events });
  assert.equal(phone.actionFeedback, confirmation);
  showAction(phone, "ready", { id: "quick-turn", events });
  assert.deepEqual(phone.phoneActions.slots.map(({ id, slot, state }) => [id, slot, state]), [["quick-turn", 0, "ready"]]);

  phone.setConnected(false);
  phone.setConnected(true);
  phone.setInputReady();
  showAction(phone, "spent", { events });
  assert.deepEqual(phone.actionFeedback, []);
});

test("the phone hides actions outside play and waits for the current round's mode and slots", async function (t) {
  const phone = await phoneWithActions(t, async function sendACB() {});
  showAction(phone, "ready");
  assert.equal(phone.phoneActions.slots[0].id, "dash");

  const stale = phone.room.roundActions;
  for (const phase of ["results", "voting", "modeIntro", "countdown"]) {
    phone.receiveRoom({ ...COUNTDOWN_ROOM, match: laterRoundMatch(phase), roundActions: stale });
    assert.equal(phone.phoneActions, null);
    assert.equal(phone.teamSelectionOpen, false);
  }
  const match = laterRoundMatch("playing");
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match, roundActions: stale });
  assert.equal(phone.phoneActions.loading, true);
  phone.receiveRoom({ ...COUNTDOWN_ROOM, match, roundActions: { ...stale, id: match.activeRoundId, modeId: "hot-apple" } });
  assert.equal(phone.phoneActions.loading, true);
  assert.deepEqual(phone.phoneActions.slots, []);
});

test("only the requesting phone reports a missed window or a stale write", async function (t) {
  let request;
  let rejectNext = false;
  const phone = await phoneWithActions(t, async function sendACB(code, uid, value) {
    request = value;
    if (rejectNext) throw new Error("Permission denied");
  });
  showAction(phone, "ready");
  phone.pressButton("dash");
  assert.equal(phone.pressButton("dash"), false);
  assert.equal(phone.actionDenial.reason, "waiting");
  const waiting = phone.actionDenial;
  showAction(phone, "pending");
  showAction(phone, "ready", { denied: { s2: { 0: request.id } } });
  assert.equal(phone.actionDenial, waiting);
  showAction(phone, "ready", { denied: { s1: { 0: request.id } } });
  assert.equal(phone.actionDenial.actionId, "dash");
  assert.equal(phone.actionDenial.reason, "missed");
  assert.deepEqual(phone.actionFeedback, []);
  const denied = phone.actionDenial;
  showAction(phone, "ready", { denied: { s1: { 0: request.id } } });
  assert.equal(phone.actionDenial, denied);

  rejectNext = true;
  assert.equal(phone.pressButton("dash"), true);
  await Promise.resolve();
  assert.notEqual(phone.actionDenial.id, denied.id);
  assert.equal(phone.actionDenial.reason, "unsent");
  assert.deepEqual(phone.actionFeedback, []);

  showAction(phone, "spent");
  assert.equal(phone.pressButton("dash"), false);
  assert.equal(phone.actionDenial.reason, "spent");
});

test("the TV shows the saved vote result and counts down with the room's clock", async function (t) {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 10_000 });
  const eligible = {
    s1: { uid: "ada", team: "a" }, s2: { uid: "max", team: "a" }, s3: { uid: "bo", team: "b" }, s4: { uid: "kim", team: "b" },
  };
  for (const tieBreakChoice of ["first", "second"]) {
    const choices = { first: DOUBLE_SNAKE, second: ORCHARD_SPRINT };
    const match = {
      hostInputEpoch: "host-epoch", phase: "modeIntro", activeRoundId: "tied-round",
      rounds: { "tied-round": {
        number: 1, choices, eligible, tieBreakChoice, voteClosesAt: 9_000,
        voteResult: { modeId: choices[tieBreakChoice], votesFirst: 2, votesSecond: 2 },
        modeIntroEndsAt: Date.now() + 2_000 + 9_000, countdownEndsAt: Date.now() + 2_000 + 12_000,
      } },
    };
    // The server's clock is two seconds ahead of the TV's.
    const { model } = await hostWithMatch(t, match);
    model.setVoteClockOffset(2_000);
    assert.equal(model.voteDisplay.winnerId, choices[tieBreakChoice]);
    assert.equal(model.voteDisplay.roundId, "tied-round");
    assert.deepEqual(model.voteDisplay.outcome, { votes: 2, total: 4, tied: true });
    assert.equal(model.voteDisplay.timeLeft.seconds, 12);
    t.mock.timers.tick(1_000);
    assert.equal(model.voteDisplay.timeLeft.seconds, 11);
  }
});
