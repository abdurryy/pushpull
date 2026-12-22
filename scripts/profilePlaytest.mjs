// Browser QA: check profile persistence, account switches and profile preferences on both controller routes.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

const authEmulator = "http://127.0.0.1:9099";
const databaseEmulator = "http://127.0.0.1:9000";
const playerEmail = "profile-" + randomUUID() + "@example.test";
const savedName = "Ada Horizon";
const portrait = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };

async function signIn(page, email, name) {
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("button", { name: "Continue with Google" }).click(),
  ]);
  await popup.waitForURL(authEmulator + "/**");
  if (name) {
    await popup.getByRole("button", { name: "Add new account" }).click();
    await popup.locator("#email-input").fill(email);
    await popup.locator("#display-name-input").fill(name);
    await popup.getByRole("button", { name: "Sign in with Google" }).click();
  } else {
    await popup.getByText(email, { exact: true }).click();
  }
}

async function openPhone(browser) {
  const phone = await browser.newPage({ viewport: portrait, hasTouch: true });
  await phone.addInitScript(function instrumentControllerACB() {
    Object.defineProperty(document, "fullscreenEnabled", { value: false });
    window.vibrationCalls = 0;
    navigator.vibrate = function vibrateACB() { window.vibrationCalls += 1; };
  });
  return phone;
}

async function checkProfile(phone) {
  const name = phone.getByRole("textbox", { name: "Display name" });
  await name.waitFor();
  assert.equal(await name.inputValue(), savedName);
  assert.equal(await phone.getByRole("checkbox", { name: "Left-handed layout" }).isChecked(), true);
  assert.equal(await phone.getByRole("checkbox", { name: "Controller vibration" }).isChecked(), false);
}

async function checkController(phone, leftHanded, vibration) {
  await phone.setViewportSize(landscape);
  await phone.getByRole("button", { name: "Enter controller" }).tap();
  await phone.getByRole("button", { name: "Continue in browser" }).tap();

  const stick = phone.getByRole("group", { name: "Joystick: idle" });
  const dash = phone.getByRole("button", { name: "Dash" });
  const actions = phone.getByRole("group", { name: "Actions" });
  await stick.waitFor();
  await phone.waitForFunction(function canTapACB() {
    return document.querySelector(".controller-action:enabled");
  });
  assert.equal((await stick.boundingBox()).x > (await actions.boundingBox()).x, leftHanded);
  const before = await phone.evaluate(function vibrationCountACB() { return window.vibrationCalls; });
  await dash.tap();
  await dash.evaluate(function assistiveClickACB(button) { button.click(); });
  const after = await phone.evaluate(function vibrationCountACB() { return window.vibrationCalls; });
  assert.equal(after - before, vibration ? 2 : 0);
}

async function checkRoomController(browser, phone, url) {
  const host = await browser.newPage();
  await host.goto(url + "tv/login");
  await signIn(host, "host-" + playerEmail, "Host");
  await host.getByRole("link", { name: "Continue to host a room" }).click();
  await host.getByRole("button", { name: "Create room" }).click();
  // The QR code is a canvas, so its label names the room (#632).
  const qrCode = host.getByRole("img", { name: /^QR code that opens the join screen for room / });
  await qrCode.waitFor({ state: "attached" });
  const code = (await qrCode.getAttribute("aria-label")).split(" ").at(-1);
  const invite = "/play/join?code=" + code;
  await phone.setViewportSize(portrait);
  await phone.goto(new URL(invite, url).href);
  await phone.getByRole("button", { name: "Join room" }).tap();
  await phone.getByRole("button", { name: "Team A", exact: true }).tap();
  await phone.getByText("You're on Team A.", { exact: true }).waitFor();
  const partner = await openPhone(browser);
  await partner.goto(url + "play/login");
  await signIn(partner, "partner-" + playerEmail, "Partner");
  await partner.getByText("Partner", { exact: true }).waitFor();
  await partner.goto(new URL(invite, url).href);
  await partner.getByRole("button", { name: "Join room" }).tap();
  await partner.getByRole("button", { name: "Team A", exact: true }).tap();
  await partner.getByText("You're on Team A.", { exact: true }).waitFor();

  await host.goto(url + "tv");
  const team = host.getByRole("region", { name: "Team A" });
  await team.getByText(savedName, { exact: true }).waitFor();
  await team.getByText("Partner", { exact: true }).waitFor();
  await phone.setViewportSize(landscape);
  // The lobby has no practice button since #632, so start practice through the room model to show the phone controller.
  await host.evaluate(function startPracticeACB() { return window.roomModel.setPracticeActive(true); });
  const stick = phone.getByRole("group", { name: "Joystick: idle" });
  const actions = phone.getByRole("group", { name: "Actions" });
  assert.equal((await stick.boundingBox()).x > (await actions.boundingBox()).x, true);
  assert.equal(await phone.getByRole("button", { name: "Dash" }).count(), 0);
  await partner.close();
}

async function checkProfileRecovery(phone) {
  const uid = await phone.evaluate(function signedInUidACB() { return window.myModel.user.uid; });
  const path = "/users/" + encodeURIComponent(uid) + "/profile.json?ns=demo-pushpull-default-rtdb";
  // Simulate the account's profile being deleted while the editor is still open.
  const deleted = await fetch(databaseEmulator + path, {
    method: "DELETE",
    headers: { Authorization: "Bearer owner" },
  });
  assert.equal(deleted.ok, true, "The emulator did not delete the test profile");
  const name = phone.getByRole("textbox", { name: "Display name" });
  await name.fill("Stale edit");
  await phone.getByRole("button", { name: "Save name" }).tap();
  await phone.getByRole("alert").getByText("Couldn't load your profile.").waitFor();
  assert.equal(await phone.getByRole("button", { name: "Sign out" }).isEnabled(), true);
  await phone.getByRole("button", { name: "Try again" }).tap();
  await name.waitFor();
  assert.equal(await name.inputValue(), "Ada");
}

async function checkProfiles(browser, url, captures) {
  const first = await openPhone(browser);
  await first.goto(url + "profile");
  await signIn(first, playerEmail, "Ada");
  const name = first.getByRole("textbox", { name: "Display name" });
  await name.fill(savedName);
  await first.getByRole("button", { name: "Save name" }).tap();
  await first.getByRole("checkbox", { name: "Left-handed layout" }).check();
  await first.getByRole("checkbox", { name: "Controller vibration" }).uncheck();
  await first.waitForFunction(() => window.myModel.profileSaveStatus === "saved");
  await first.reload();
  await checkProfile(first);
  await first.screenshot({ path: join(captures, "profile-portrait.png") });

  const second = await openPhone(browser);
  await second.goto(url + "profile");
  await signIn(second, playerEmail);
  await checkProfile(second);
  await second.goto(url + "play/controller");
  await checkController(second, true, false);
  await second.screenshot({ path: join(captures, "controller-left-handed.png") });
  await checkRoomController(browser, second, url);
  await second.screenshot({ path: join(captures, "room-controller-left-handed.png") });

  await second.setViewportSize(portrait);
  await second.goto(url + "profile");
  await second.getByRole("button", { name: "Sign out" }).tap();
  await second.getByRole("button", { name: "Continue with Google" }).waitFor();
  assert.equal(await second.getByText(savedName, { exact: true }).count(), 0);
  await second.goto(url + "play/controller");
  await checkController(second, false, true);
  await second.screenshot({ path: join(captures, "controller-default.png") });
  await checkProfileRecovery(first);
}

// #100: two accounts take turns on one phone, with every database answer held back so the loading state shows.
async function checkAccountSwitch(browser, url) {
  const phone = await openPhone(browser);
  await phone.routeWebSocket(/127\.0\.0\.1:9000/, function slowDatabaseACB(socket) {
    const server = socket.connectToServer();
    server.onMessage(function delayAnswerACB(message) {
      setTimeout(function answerACB() { socket.send(message); }, 500);
    });
  });
  const name = phone.getByRole("textbox", { name: "Display name" });
  const leftHanded = phone.getByRole("checkbox", { name: "Left-handed layout" });
  const signOut = phone.getByRole("button", { name: "Sign out" });
  const loading = phone.getByText("Loading your profile…", { exact: true });
  const adaEmail = "switch-ada-" + randomUUID() + "@example.test";
  const boEmail = "switch-bo-" + randomUUID() + "@example.test";

  await phone.goto(url + "profile");
  await signIn(phone, adaEmail, "Ada");
  await leftHanded.check();
  await phone.getByText("Profile saved.", { exact: true }).waitFor();
  // Sign out while the new name is still on its way to Firebase.
  await name.fill("Ada Last");
  await phone.getByRole("button", { name: "Save name" }).tap();
  await signOut.tap();

  await signIn(phone, boEmail, "Bo");
  await loading.waitFor();
  assert.equal(await phone.getByText(/Ada/).count(), 0);
  await name.waitFor();
  assert.equal(await name.inputValue(), "Bo");
  assert.equal(await leftHanded.isChecked(), false);
  await phone.getByText("No games yet. Join a room to play your first one.").waitFor();
  await signOut.tap();

  await signIn(phone, adaEmail);
  await name.waitFor();
  await phone.reload();
  await loading.waitFor();
  assert.equal(await phone.getByText(/Bo/).count(), 0);
  await name.waitFor();
  assert.equal(await name.inputValue(), "Ada Last");
  assert.equal(await leftHanded.isChecked(), true);
}

// #522: a save is confirmed by one pill that leaves again, and the settings never move while it happens.
async function checkSaveNotification(browser, url, captures) {
  const phone = await openPhone(browser);
  const pill = phone.locator(".notification");
  const saved = phone.getByText("Profile saved.", { exact: true });
  const hint = phone.getByText("These save as you change them.", { exact: true });
  const leftHanded = phone.getByRole("checkbox", { name: "Left-handed layout" });
  const vibration = phone.getByRole("checkbox", { name: "Controller vibration" });
  await phone.goto(url + "profile");
  await signIn(phone, "pill-" + randomUUID() + "@example.test", "Ada");
  await leftHanded.waitFor();
  await phone.getByText("No games yet. Join a room to play your first one.").waitFor();
  assert.equal(await pill.count(), 0);
  const before = await hint.boundingBox();

  await phone.evaluate(function countPillsACB() {
    window.pillsAdded = 0;
    new MutationObserver(function addedACB(changes) {
      for (const change of changes) window.pillsAdded += change.addedNodes.length;
    }).observe(document.querySelector(".notification-region"), { childList: true });
  });
  for (let press = 0; press < 3; press += 1) {
    await leftHanded.click();
    await vibration.click();
  }
  await phone.getByRole("checkbox", { name: "Use direction buttons" }).click();
  await saved.waitFor();
  assert.deepEqual(await hint.boundingBox(), before, "The settings moved during a save");
  await phone.waitForTimeout(300);
  await phone.screenshot({ path: join(captures, "profile-notification.png") });
  assert.equal(await phone.evaluate(function pillsAddedACB() { return window.pillsAdded; }), 1);
  await pill.waitFor({ state: "detached", timeout: 5000 });

  // Changing screen removes the pill at once.
  await leftHanded.click();
  await saved.waitFor();
  await phone.getByRole("link", { name: "Back to home" }).click();
  await phone.getByRole("link", { name: "Back to home" }).waitFor({ state: "detached" });
  assert.equal(await pill.count(), 0);
  await phone.close();
}

async function checkLeaderboard(browser, url, captures) {
  const first = await openPhone(browser);
  const second = await openPhone(browser);
  const players = [[first, "Ada Racer", 2], [second, "Bo Racer", 1]];
  for (const [phone, name, wins] of players) {
    await phone.goto(url + "profile");
    await signIn(phone, randomUUID() + "@example.test", name);
    await phone.getByRole("textbox", { name: "Display name" }).waitFor();
    await phone.evaluate(function recordWinsACB(count) {
      for (let win = 0; win < count; win += 1) {
        window.myModel.addMatch({
          id: crypto.randomUUID(), modeId: "double-snake", team: "a", outcome: "a",
          finishedAt: Date.now() - 1000, teamApples: 1, teamCancellations: 0,
        });
      }
    }, wins);
  }
  for (const [phone, name] of players) {
    const leaderboard = phone.getByRole("region", { name: "Global leaderboard" });
    const racers = leaderboard.getByRole("listitem").filter({ hasText: /Ada Racer|Bo Racer/ });
    await leaderboard.getByText(name + " (you)", { exact: true }).waitFor();
    await leaderboard.getByText(name === "Ada Racer" ? "Bo Racer" : "Ada Racer", { exact: true }).waitFor();
    assert.match(await racers.first().innerText(), /Ada Racer[\s\S]+2 wins/);
    assert.match(await racers.last().innerText(), /Bo Racer[\s\S]+1 win/);
  }
  const leaderboard = first.getByRole("region", { name: "Global leaderboard" });
  await leaderboard.screenshot({ path: join(captures, "profile-leaderboard.png") });
}

process.env.VITE_USE_FIREBASE_EMULATORS = "true";
const server = await createServer({ envDir: false, server: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  const captures = await mkdtemp(join(tmpdir(), "pushpull-profile-"));
  await checkProfiles(browser, server.resolvedUrls.local[0], captures);
  await checkAccountSwitch(browser, server.resolvedUrls.local[0]);
  await checkSaveNotification(browser, server.resolvedUrls.local[0], captures);
  await checkLeaderboard(browser, server.resolvedUrls.local[0], captures);
  console.log("Profile edits, reload, second sign-in, both controller routes, sign-out, retry, account switch, save notification and leaderboard passed.");
  console.log("Screenshots saved to " + captures);
} finally {
  await browser?.close();
  await server.close();
}
