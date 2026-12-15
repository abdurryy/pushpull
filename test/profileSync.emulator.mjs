// Integration check: run profile persistence and access checks against the local Realtime Database emulator.
import assert from "node:assert/strict";
import { deleteApp, initializeApp } from "firebase/app";
import { connectDatabaseEmulator, get, getDatabase, ref, set } from "firebase/database";
import { makeAutoObservable, when } from "mobx";
import { model as appModel } from "../src/model/PushPullModel.js";
import { connectProfileToModel } from "../src/persistence/firebaseModel.js";

const clients = [];

function client(uid) {
  const projectId = "demo-pushpull";
  const app = initializeApp({
    projectId,
    databaseURL: "https://" + projectId + "-default-rtdb.firebaseio.com",
  }, crypto.randomUUID());
  const db = getDatabase(app);
  const token = uid ? { mockUserToken: { sub: uid } } : undefined;
  connectDatabaseEmulator(db, "127.0.0.1", 9000, token);
  const model = makeAutoObservable({ ...appModel }, {}, { autoBind: true });
  clients.push({ app, dispose: connectProfileToModel(model, db) });
  return { db, model };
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
    displayName: "Ada", avatar: user.photoUrl, leftHanded: false, vibration: true, steeringStyle: "drag",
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
  assert.deepEqual({ ...fresh.model.profile }, { ...expected, steeringStyle: "drag" });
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
  assert.deepEqual({ ...first.model.profile }, { ...legacy, avatar: null, steeringStyle: "drag" });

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

try {
  await checkProfile();
  await checkSteeringPreference();
  console.log("Profile loading, concurrent saves, steering preference, deletion, account isolation and database rules passed.");
} finally {
  for (const { app, dispose } of clients) {
    dispose();
    await deleteApp(app);
  }
}
