// Integration check: run profile persistence, access and account switch checks against the local Auth and Realtime Database emulators.
import assert from "node:assert/strict";
import { deleteApp, initializeApp } from "firebase/app";
import { GoogleAuthProvider, connectAuthEmulator, getAuth, onAuthStateChanged, signInWithCredential, signOut } from "firebase/auth";
import { connectDatabaseEmulator, get, getDatabase, goOffline, goOnline, ref, set } from "firebase/database";
import { autorun, makeAutoObservable, when } from "mobx";
import { model as appModel } from "../src/model/PushPullModel.js";
import { connectLeaderboardToModel, connectMatchHistoryToModel, connectProfileToModel, waitForProfileSave } from "../src/persistence/firebaseModel.js";

const clients = [];

function makeApp() {
  const projectId = "demo-pushpull";
  return initializeApp({
    apiKey: "demo",
    projectId,
    databaseURL: "https://" + projectId + "-default-rtdb.firebaseio.com",
  }, crypto.randomUUID());
}

function connectModel(app, db) {
  // Copy the getters too, so the stats follow this client's own history.
  const copy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(appModel));
  const model = makeAutoObservable(copy, {}, { autoBind: true });
  const disposeProfile = connectProfileToModel(model, db);
  const disposeHistory = connectMatchHistoryToModel(model, db);
  clients.push({ app, dispose() { disposeProfile(); disposeHistory(); } });
  return model;
}

// A device that the database always sees as the same account.
function client(uid) {
  const app = makeApp();
  const db = getDatabase(app);
  const token = uid ? { mockUserToken: { sub: uid } } : undefined;
  connectDatabaseEmulator(db, "127.0.0.1", 9000, token);
  return { db, model: connectModel(app, db) };
}

// A browser where players really sign in and out, so the database sees the account change too.
function browser() {
  const app = makeApp();
  const db = getDatabase(app);
  connectDatabaseEmulator(db, "127.0.0.1", 9000);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const model = connectModel(app, db);
  // The same listener as connectAuthToModel, which can't run here because its config needs Vite.
  onAuthStateChanged(auth, function authChangedACB(user) {
    model.setUser(user && { uid: user.uid, name: user.displayName, photoUrl: user.photoURL });
  });
  return { db, auth, model };
}

async function signIn({ auth, model }, account) {
  const token = JSON.stringify({ sub: account.id, email: account.id + "@example.test", email_verified: true, name: account.name });
  const { user } = await signInWithCredential(auth, GoogleAuthProvider.credential(token));
  await eventually(() => model.user?.uid === user.uid);
  return user.uid;
}

function accountLoaded(model) {
  return eventually(() => model.profileLoadStatus === "loaded" && model.matchHistoryStatus === "loaded");
}

function eventually(predicate) {
  return when(predicate, { timeout: 6000 });
}

async function checkProfile() {
  const uid = "profile-" + crypto.randomUUID();
  const otherUid = uid + "-other";
  const user = { uid, name: "  Ada  ", photoUrl: "https://example.test/ada.png" };
  const userPath = "users/" + uid;
  const profilePath = userPath + "/profile";
  const first = client(uid);
  const second = client(uid);
  first.model.setUser(user);
  second.model.setUser(user);
  first.model.setDisplayName("Edit before load");

  await eventually(() => first.model.profileLoadStatus === "loaded" && second.model.profileLoadStatus === "loaded");
  assert.deepEqual({ ...first.model.profile }, {
    displayName: "Ada", avatar: user.photoUrl, leftHanded: false, vibration: true, steeringStyle: "drag", snake: null,
  });
  assert.equal((await get(ref(first.db, profilePath))).exists(), false);

  // Two devices can edit different fields even when both started with no saved record.
  first.model.setDisplayName("  Ada Pilot  ");
  second.model.setLeftHanded(true);
  first.model.setVibration(false);
  await eventually(() => first.model.profileSaveStatus === "saved" && second.model.profileSaveStatus === "saved");

  const fresh = client(uid);
  fresh.model.setUser({ ...user, name: "New Google name", photoUrl: "https://example.test/new.png" });
  fresh.model.setDisplayName("Discard this edit");
  await eventually(() => fresh.model.profileLoadStatus === "loaded");
  const expected = { displayName: "Ada Pilot", avatar: user.photoUrl, leftHanded: true, vibration: false };
  assert.deepEqual({ ...fresh.model.profile }, { ...expected, steeringStyle: "drag", snake: null });
  assert.deepEqual((await get(ref(first.db, userPath))).val().profile, expected);
  assert.equal(fresh.model.profileSaveStatus, "idle");

  const switching = client(uid);
  switching.model.setUser(user);
  switching.model.setUser({ uid: otherUid });
  assert.equal(switching.model.profile, null);
  await eventually(() => switching.model.profileLoadStatus === "error");
  switching.model.setDisplayName("Can't edit a failed load");
  assert.equal(switching.model.profile, null);
  assert.equal(switching.model.profileSaveStatus, "idle");

  fresh.model.setUser(null);
  assert.equal(fresh.model.profile, null);
  assert.equal(fresh.model.profileLoadStatus, "idle");
  assert.equal(fresh.model.profileSaveStatus, "idle");

  const other = client(otherUid);
  const unsigned = client();
  for (const { db } of [other, unsigned]) {
    await assert.rejects(get(ref(db, userPath)), /permission.denied/i);
    await assert.rejects(set(ref(db, profilePath), expected), /permission.denied/i);
  }
  await assert.rejects(get(ref(first.db, "users")), /permission.denied/i);
  await assert.rejects(set(ref(first.db, userPath + "/matchHistory/round"), true), /permission.denied/i);
  await assert.rejects(set(ref(first.db, profilePath + "/displayName"), "   "), /permission.denied/i);
  await assert.rejects(set(ref(first.db, profilePath + "/displayName"), "x".repeat(81)), /permission.denied/i);
  await assert.rejects(set(ref(first.db, profilePath + "/avatar"), "http://example.test/ada.png"), /permission.denied/i);
  await assert.rejects(set(ref(first.db, profilePath + "/leftHanded"), "yes"), /permission.denied/i);
  await assert.rejects(set(ref(first.db, profilePath + "/vibration"), null), /permission.denied/i);
  await assert.rejects(set(ref(first.db, profilePath + "/other"), true), /permission.denied/i);
  assert.deepEqual((await get(ref(first.db, profilePath))).val(), expected);

  fresh.model.setUser(user);
  await eventually(() => fresh.model.profileLoadStatus === "loaded");
  fresh.model.setDisplayName("Ada Reloaded");
  await eventually(() => fresh.model.profileSaveStatus === "saved");
  assert.equal((await get(ref(second.db, profilePath))).val().displayName, "Ada Reloaded");
  fresh.model.setUser(null);
  fresh.model.setUser(user);
  await eventually(() => fresh.model.profileLoadStatus === "loaded");

  // Both a session that created the profile and one that loaded it can still be open.
  await set(ref(second.db, profilePath), null);
  first.model.setDisplayName("Stale name");
  fresh.model.setVibration(true);
  await eventually(() => first.model.profileSaveStatus !== "saving" && fresh.model.profileSaveStatus !== "saving");
  for (const { model } of [first, fresh]) {
    assert.equal(model.profileSaveStatus, "error");
    assert.equal(model.profileLoadStatus, "error");
    assert.equal(model.profile, null);
  }
  assert.equal((await get(ref(second.db, profilePath))).exists(), false);
}

async function checkSteeringPreference() {
  const uid = "steering-" + crypto.randomUUID();
  const user = { uid, name: "Ada" };
  const path = "users/" + uid + "/profile";
  const first = client(uid);
  const legacy = { displayName: "Ada", leftHanded: true, vibration: false };
  await set(ref(first.db, path), legacy);
  first.model.setUser(user);
  await eventually(() => first.model.profileLoadStatus === "loaded");
  assert.deepEqual({ ...first.model.profile }, { ...legacy, avatar: null, steeringStyle: "drag", snake: null });

  first.model.setSteeringStyle("invalid");
  assert.equal(first.model.profile.steeringStyle, "drag");
  assert.equal(first.model.profileSaveStatus, "idle");
  first.model.setSteeringStyle("buttons");
  await eventually(() => first.model.profileSaveStatus === "saved");
  assert.deepEqual((await get(ref(first.db, path))).val(), { ...legacy, steeringStyle: "buttons" });
  await assert.rejects(set(ref(first.db, path + "/steeringStyle"), "invalid"), /permission.denied/i);

  const reloaded = client(uid);
  reloaded.model.setUser(user);
  await eventually(() => reloaded.model.profileLoadStatus === "loaded");
  assert.equal(reloaded.model.profile.steeringStyle, "buttons");
  assert.equal(reloaded.model.profile.leftHanded, true);
  assert.equal(reloaded.model.profile.vibration, false);

  const otherUser = { uid: uid + "-other", name: "Bo" };
  const other = client(otherUser.uid);
  other.model.setUser(otherUser);
  await eventually(() => other.model.profileLoadStatus === "loaded");
  assert.equal(other.model.profile.steeringStyle, "drag");
  await assert.rejects(get(ref(other.db, path)), /permission.denied/i);

  reloaded.model.setUser(otherUser);
  assert.equal(reloaded.model.profile, null);
  await eventually(() => reloaded.model.profileLoadStatus === "error");
  reloaded.model.setUser(user);
  await eventually(() => reloaded.model.profileLoadStatus === "loaded");
  assert.equal(reloaded.model.profile.steeringStyle, "buttons");

  reloaded.model.setSteeringStyle("drag");
  await eventually(() => reloaded.model.profileSaveStatus === "saved");
  assert.equal((await get(ref(first.db, path + "/steeringStyle"))).val(), "drag");
}

// #680: ten won rounds with counts, which is enough for a score.
function addScoredRounds(model, count = 10, fields = {}) {
  for (let round = 0; round < count; round += 1) {
    model.addMatch({
      id: crypto.randomUUID(), modeId: "double-snake", team: "a", outcome: "a",
      finishedAt: Date.now() - 1000, teamApples: 1, teamCancellations: 0, teammate: "max",
      counts: { pulls: 0, fixes: 1, scored: 1, teamScores: 1, landed: 3, wasted: 0, crashes: 0, lateScores: 0, turns: 4, followed: 1 },
      ...fields,
    });
  }
}

// #679: a player's own snake is saved with the profile and copied to their row on the leaderboard.
async function checkSnake() {
  const user = { uid: "snake-" + crypto.randomUUID(), name: "Ada" };
  const path = "users/" + user.uid + "/profile";
  const rowPath = "leaderboard/" + user.uid;
  const first = client(user.uid);
  const stopFirst = connectLeaderboardToModel(first.model, first.db);
  let stopReloaded;
  // An old profile without a snake still loads, and this player is returning.
  await set(ref(first.db, path), { displayName: "Ada", leftHanded: false, vibration: true });

  async function eventuallySaved(expected) {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      if ((await get(ref(first.db, rowPath + "/snake"))).val() === expected) return;
      await new Promise(function waitACB(resolve) { setTimeout(resolve, 50); });
    }
    throw new Error("Expected the snake " + expected + " on the leaderboard.");
  }

  try {
    first.model.setUser(user);
    await accountLoaded(first.model);
    assert.equal(first.model.needsSnake, true);
    assert.equal(first.model.isReturningPlayer, true);
    addScoredRounds(first.model);

    first.model.pickSnakePart("hat", "crown");
    first.model.saveSnake("Ada Pilot");
    assert.equal(first.model.needsSnake, false);
    await eventually(() => first.model.profileSaveStatus === "saved");
    const { snake } = first.model.profile;
    assert.match(snake, /^crown\.yellow\.plain,/);
    assert.deepEqual((await get(ref(first.db, path))).val(), {
      displayName: "Ada Pilot", leftHanded: false, vibration: true, snake,
    });
    await eventuallySaved(snake);

    // Another device gets the same snake, and doesn't ask for one.
    const reloaded = client(user.uid);
    stopReloaded = connectLeaderboardToModel(reloaded.model, reloaded.db);
    reloaded.model.setUser(user);
    await accountLoaded(reloaded.model);
    assert.equal(reloaded.model.profile.snake, snake);
    assert.equal(reloaded.model.needsSnake, false);
    await eventually(() => reloaded.model.leaderboard.some(row => row.id === user.uid && row.snake === snake));

    for (const place of [path, rowPath]) {
      await assert.rejects(set(ref(first.db, place + "/snake"), "x".repeat(121)), /permission.denied/i);
      await assert.rejects(set(ref(first.db, place + "/snake"), 7), /permission.denied/i);
      await assert.rejects(set(ref(first.db, place + "/snake"), { hat: "crown" }), /permission.denied/i);
    }
  } finally {
    stopFirst();
    stopReloaded?.();
  }
}

// #30: a finished round is saved once, survives a reload and stays private.
async function checkMatchHistory() {
  const uid = "history-" + crypto.randomUUID();
  const user = { uid, name: "Ada" };
  const path = "users/" + uid + "/matchHistory";
  const row = { modeId: "double-snake", team: "a", outcome: "a", finishedAt: Date.now() - 1000, teamApples: 3, teamCancellations: 2 };
  const roundId = crypto.randomUUID();
  const first = client(uid);
  first.model.setUser(user);
  // The round ends before the empty history has loaded, and must still be saved.
  first.model.addMatch({ ...row, id: roundId });
  await eventually(() => first.model.matchHistoryStatus === "loaded");
  assert.deepEqual({ ...first.model.matchStats }, { wins: 1, apples: 3, cancels: 2 });

  async function savedRows(count) {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const rows = (await get(ref(first.db, path))).val() ?? {};
      if (Object.keys(rows).length === count) return rows;
      await new Promise(function waitACB(resolve) { setTimeout(resolve, 50); });
    }
    throw new Error("Expected " + count + " saved rounds.");
  }
  assert.deepEqual(await savedRows(1), { [roundId]: row });

  // A reload reads the row back. The room then delivers the same round again, and nothing changes.
  const reloaded = client(uid);
  reloaded.model.setUser(user);
  reloaded.model.addMatch({ ...row, id: roundId, teamApples: 9 });
  await eventually(() => reloaded.model.matchHistoryStatus === "loaded");
  assert.deepEqual({ ...reloaded.model.matchStats }, { wins: 1, apples: 3, cancels: 2 });

  // Two open devices can add the same round. The second write finds the row and reports no error.
  const shared = { ...row, id: crypto.randomUUID(), outcome: "b" };
  first.model.addMatch(shared);
  reloaded.model.addMatch(shared);
  await savedRows(2);
  reloaded.model.retryMatchHistory();
  await eventually(() => reloaded.model.matchHistoryStatus === "loaded" && reloaded.model.matchHistory.length === 2);
  assert.equal(first.model.matchHistoryStatus, "loaded");

  // #680: the counts are whole numbers from 0, each with a known name.
  const counts = { pulls: 1, fixes: 2, scored: 3, teamScores: 4, landed: 2, wasted: 1, crashes: 0, lateScores: 1, turns: 5, followed: 4 };
  const counted = { ...row, counts, teammate: "max" };
  for (const wrong of [{ pulls: -1 }, { pulls: 0.5 }, { pulls: null }, { luck: 3 }]) {
    await assert.rejects(set(ref(first.db, path + "/" + crypto.randomUUID()), { ...counted, counts: { ...counts, ...wrong } }), /permission.denied/i);
  }
  await assert.rejects(set(ref(first.db, path + "/" + crypto.randomUUID()), { ...counted, teammate: 7 }), /permission.denied/i);

  // The rules refuse a round from the future, so the model says it isn't saved.
  first.model.addMatch({ ...row, id: crypto.randomUUID(), finishedAt: Date.now() + 60_000 });
  await eventually(() => first.model.matchHistoryStatus === "unsaved");

  const roundRef = ref(first.db, path + "/" + roundId);
  await assert.rejects(set(roundRef, { ...row, teamApples: 99 }), /permission.denied/i);
  await assert.rejects(set(roundRef, null), /permission.denied/i);
  for (const bad of [{ team: "c" }, { outcome: "win" }, { teamApples: -1 }, { teamCancellations: 1.5 }, { modeId: "" }, { extra: true }]) {
    await assert.rejects(set(ref(first.db, path + "/" + crypto.randomUUID()), { ...row, ...bad }), /permission.denied/i);
  }
  const other = client(uid + "-other");
  await assert.rejects(get(ref(other.db, path)), /permission.denied/i);
  await assert.rejects(set(ref(other.db, path + "/" + crypto.randomUUID()), row), /permission.denied/i);

  // Switching account clears the list at once. The other account's id can't read this history.
  reloaded.model.setUser({ uid: uid + "-other", name: "Bo" });
  assert.equal(reloaded.model.matchHistory.length, 0);
  await eventually(() => reloaded.model.matchHistoryStatus === "error");
}

// #100: two players share one browser. Each gets their own data back and never sees the other's.
async function checkLeaderboard() {
  const firstUser = { uid: "rank-" + crypto.randomUUID(), name: "Ada" };
  const secondUser = { uid: firstUser.uid + "-other", name: "Bo" };
  const first = client(firstUser.uid);
  const second = client(secondUser.uid);
  const stopFirst = connectLeaderboardToModel(first.model, first.db);
  const stopSecond = connectLeaderboardToModel(second.model, second.db);

  try {
    first.model.setUser(firstUser);
    second.model.setUser(secondUser);
    await Promise.all([accountLoaded(first.model), accountLoaded(second.model)]);
    // #680: Bo has more wins, but no score until the tenth round. Then the lower score comes second.
    addScoredRounds(first.model, 10, { teamCancellations: 2 });
    addScoredRounds(second.model, 9, { counts: { pulls: 0, fixes: 0, scored: 0, teamScores: 1, landed: 0, wasted: 0, crashes: 2, lateScores: 0, turns: 0, followed: 0 } });
    for (let round = 0; round < 3; round += 1) {
      second.model.addMatch({
        id: crypto.randomUUID(), modeId: "double-snake", team: "a", outcome: "a",
        finishedAt: Date.now() - 1000, teamApples: 1, teamCancellations: 0,
      });
    }
    function expectedRows(model) {
      return model.leaderboard.filter(row => row.id === firstUser.uid || row.id === secondUser.uid);
    }
    async function savedRow(database, uid, wins) {
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const saved = (await get(ref(database, "leaderboard/" + uid))).val();
        if (saved?.wins === wins) return saved;
        await new Promise(function waitACB(resolve) { setTimeout(resolve, 50); });
      }
      throw new Error("Expected " + wins + " wins on the leaderboard.");
    }
    assert.deepEqual(await savedRow(second.db, secondUser.uid, 12), { displayName: "Bo", wins: 12 });
    await eventually(() => expectedRows(second.model).length === 1);
    addScoredRounds(second.model, 1, { outcome: "b", counts: { pulls: 0, fixes: 0, scored: 0, teamScores: 1, landed: 0, wasted: 0, crashes: 2, lateScores: 0, turns: 0, followed: 0 } });
    await eventually(() => expectedRows(second.model).length === 2);
    assert.deepEqual(expectedRows(second.model), [
      {
        id: firstUser.uid, displayName: "Ada", snake: null, score: 860,
        titleNumbers: { fixed: 0.5, landed: 3, crashes: 0, scored: 1, followed: 0.25, late: 0, teammates: 1 },
      },
      {
        id: secondUser.uid, displayName: "Bo", snake: null, score: 375,
        titleNumbers: { fixed: 0, landed: 0, crashes: 2, scored: 0, followed: 0, late: 0, teammates: 1 },
      },
    ]);
    const row = ref(second.db, "leaderboard/" + firstUser.uid);
    await assert.rejects(set(row, { displayName: "Bo", wins: 10 }), /permission.denied/i);
    // The database can only check that the numbers are possible.
    const ownRow = ref(first.db, "leaderboard/" + firstUser.uid);
    const saved = (await get(ownRow)).val();
    for (const score of [-1, 1001, 500.5, "900", null]) {
      await assert.rejects(set(ownRow, { ...saved, score }), /permission.denied/i);
    }
    for (const wrong of [{ fixed: -1 }, { landed: "3" }, { late: null }, { luck: 3 }]) {
      await assert.rejects(set(ownRow, { ...saved, titleNumbers: { ...saved.titleNumbers, ...wrong } }), /permission.denied/i);
    }
    await assert.rejects(set(ref(first.db, "leaderboard/" + firstUser.uid + "/email"), "private@example.test"), /permission.denied/i);

    first.model.setDisplayName("Ada Pilot");
    await eventually(() => expectedRows(second.model)[0]?.displayName === "Ada Pilot");
    second.model.setUser(null);
    assert.deepEqual(second.model.leaderboard, []);
  } finally {
    stopFirst();
    stopSecond();
  }
}

async function checkAccountSwitch() {
  const run = crypto.randomUUID();
  const ada = { id: "ada-" + run, name: "Ada" };
  const bo = { id: "bo-" + run, name: "Bo" };
  const shared = browser();
  const { db, auth, model } = shared;
  function round(modeId) {
    return { id: crypto.randomUUID(), modeId, team: "a", outcome: "a", finishedAt: Date.now() - 1000, teamApples: 3, teamCancellations: 2 };
  }
  function shownData(shownModel) {
    return { ...shownModel.profile, games: shownModel.matchHistory.map(match => match.modeId) };
  }
  async function savedData(uid) {
    return (await get(ref(db, "users/" + uid))).val();
  }

  // Write down everything the model ever shows, so data that flashes by while loading is caught too.
  const shown = [];
  const stopWatching = autorun(function rememberACB() {
    shown.push({ uid: model.user?.uid, text: JSON.stringify(shownData(model)) });
  });

  const adaUid = await signIn(shared, ada);
  await accountLoaded(model);
  model.setDisplayName("Ada Pilot");
  model.setLeftHanded(true);
  model.setSteeringStyle("buttons");
  model.addMatch(round("double-snake"));
  await eventually(() => model.profileSaveStatus === "saved");
  const adaShown = shownData(model);

  await signOut(auth);
  await eventually(() => model.user === null);
  assert.equal(model.profile, null);
  assert.equal(model.matchHistory.length, 0);

  // Bo is new: defaults and an empty history, and nothing is written before Bo changes something.
  const boUid = await signIn(shared, bo);
  await accountLoaded(model);
  assert.deepEqual(shownData(model), {
    displayName: "Bo", avatar: null, leftHanded: false, vibration: true, steeringStyle: "drag", snake: null, games: [],
  });
  assert.equal(await savedData(boUid), null);
  model.setDisplayName("Bo Racer");
  model.setVibration(false);
  model.addMatch(round("hot-apple"));
  await eventually(() => model.profileSaveStatus === "saved");
  const boShown = shownData(model);
  const boSaved = await savedData(boUid);
  assert.equal(Object.keys(boSaved.matchHistory).length, 1);

  // Ada's first read is held back by a lost connection. Bo takes over before it can answer.
  goOffline(db);
  await signIn(shared, ada);
  assert.equal(model.profileLoadStatus, "loading");
  assert.equal(model.matchHistoryStatus, "loading");
  model.setDisplayName("Edit before load");
  await signIn(shared, bo);
  assert.equal(model.profile, null);
  assert.equal(model.matchHistory.length, 0);
  goOnline(db);
  await accountLoaded(model);
  assert.deepEqual(shownData(model), boShown);
  assert.deepEqual(await savedData(boUid), boSaved);

  // Bo's unsent edit and round must not end up in Ada's account.
  goOffline(db);
  model.setDisplayName("Bo Offline");
  model.addMatch(round("wraparound"));
  await signIn(shared, ada);
  goOnline(db);
  await accountLoaded(model);
  assert.deepEqual(shownData(model), adaShown);
  const adaSaved = await savedData(adaUid);
  assert.equal(adaSaved.profile.displayName, "Ada Pilot");
  assert.equal(Object.keys(adaSaved.matchHistory).length, 1);

  // A reload starts with an empty model and reads the same data back.
  const reloaded = browser();
  await signIn(reloaded, ada);
  await accountLoaded(reloaded.model);
  assert.deepEqual(shownData(reloaded.model), adaShown);
  assert.equal(reloaded.model.profileSaveStatus, "idle");

  // An edit right before signing out is saved first, as in signOutUser.
  reloaded.model.setDisplayName("Ada Last");
  await waitForProfileSave(reloaded.model);
  await signOut(reloaded.auth);
  await signIn(reloaded, ada);
  await accountLoaded(reloaded.model);
  assert.equal(reloaded.model.profile.displayName, "Ada Last");

  // Without a connection the wait gives up, so the player can still sign out.
  goOffline(reloaded.db);
  reloaded.model.setDisplayName("Ada Offline");
  await waitForProfileSave(reloaded.model);
  assert.equal(reloaded.model.profileSaveStatus, "saving");

  // Signing out also stops the timers that renew the sign-in, which would keep this script running.
  await signOut(auth);
  await signOut(reloaded.auth);
  stopWatching();
  for (const { uid, text } of shown) {
    if (uid !== adaUid) assert.doesNotMatch(text, /Ada|double-snake/);
    if (uid !== boUid) assert.doesNotMatch(text, /Bo|hot-apple|wraparound/);
  }
}

try {
  await checkProfile();
  await checkSteeringPreference();
  await checkSnake();
  await checkMatchHistory();
  await checkAccountSwitch();
  await checkLeaderboard();
  console.log("Profile loading, concurrent saves, steering preference, own snakes, match history, deletion, account switches, account isolation, leaderboard and database rules passed.");
} finally {
  for (const { app, dispose } of clients) {
    dispose();
    await deleteApp(app);
  }
}
