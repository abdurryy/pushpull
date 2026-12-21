// Test: one notification at a time, on screen for three seconds, and gone when the account changes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeAutoObservable } from "mobx";
import { model } from "../src/model/PushPullModel.js";
import { connectNotificationTimer, NOTIFICATION_LEAVE_MS, NOTIFICATION_READ_MS } from "../src/model/notificationTimer.js";

function connectModel(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const notified = makeAutoObservable({ ...model, authPromiseState: {} }, {}, { autoBind: true });
  t.after(connectNotificationTimer(notified));
  return notified;
}

test("a notification stays for three seconds, fades out and is removed", function dismissCB(t) {
  const notified = connectModel(t);
  notified.confirmProfileSaved();
  assert.equal(notified.profileSaveStatus, "saved");
  assert.deepEqual({ ...notified.notification }, { text: "Profile saved.", leaving: false });
  t.mock.timers.tick(NOTIFICATION_READ_MS - 1);
  assert.equal(notified.notification.leaving, false);
  t.mock.timers.tick(1);
  assert.equal(notified.notification.leaving, true);
  t.mock.timers.tick(NOTIFICATION_LEAVE_MS);
  assert.equal(notified.notification, null);
});

test("a newer notification gets its own three seconds", function replaceCB(t) {
  const notified = connectModel(t);
  notified.showNotification("First.");
  t.mock.timers.tick(NOTIFICATION_READ_MS - 100);
  notified.showNotification("Second.");
  t.mock.timers.tick(NOTIFICATION_READ_MS - 1);
  assert.deepEqual({ ...notified.notification }, { text: "Second.", leaving: false });
  t.mock.timers.tick(1);
  // A message that arrives while the old one fades out comes straight back.
  notified.showNotification("Second.");
  t.mock.timers.tick(NOTIFICATION_LEAVE_MS);
  assert.equal(notified.notification.leaving, false);
});

test("signing out or switching account removes the notification", function accountCB(t) {
  const notified = connectModel(t);
  notified.setUser({ uid: "ada", name: "Ada" });
  notified.showNotification("Profile saved.");
  notified.setUser({ uid: "ada", name: "Ada" });
  assert.equal(notified.notification.text, "Profile saved.");
  notified.setUser(null);
  assert.equal(notified.notification, null);
});
