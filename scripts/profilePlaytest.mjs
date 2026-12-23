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

// A new player makes a snake first (#679). One tap is enough.
async function useFirstSnake(phone) {
  await phone.getByRole("heading", { name: "Make your snake" }).waitFor();
  await phone.getByRole("button", { name: "Use this snake" }).click();
  await profileSaved(phone);
}

async function profileSaved(phone) {
  await phone.waitForFunction(function savedACB() { return window.myModel.profileSaveStatus === "saved"; });
}

// The player's face at the top of the profile opens the maker, without scrolling.
function openSnakeMaker(phone) {
  return phone.getByRole("button", { name: /, change your name and snake$/ }).click();
}

async function saveName(phone, name) {
  await openSnakeMaker(phone);
  await phone.getByRole("textbox", { name: "Your name" }).fill(name);
  await phone.getByRole("button", { name: "Save snake" }).tap();
}

// The name in the snake maker is the saved one.
async function checkName(phone, expected) {
  await openSnakeMaker(phone);
  assert.equal(await phone.getByRole("textbox", { name: "Your name" }).inputValue(), expected);
  await phone.getByRole("button", { name: "Back to profile" }).tap();
}

function setDatabase(path, value) {
  return fetch(databaseEmulator + path + ".json?ns=demo-pushpull-default-rtdb", {
    method: value === null ? "DELETE" : "PUT",
    headers: { Authorization: "Bearer owner" },
    body: value === null ? undefined : JSON.stringify(value),
  });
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
  await checkName(phone, savedName);
  assert.equal(await phone.getByRole("checkbox", { name: "Left-handed layout" }).isChecked(), true);
  assert.equal(await phone.getByRole("checkbox", { name: "Controller vibration" }).isChecked(), false);
}

async function checkController(phone, leftHanded, vibration) {
  await phone.setViewportSize(landscape);
  await phone.getByRole("button", { name: "Open the controller" }).tap();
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
  await host.goto(url + "tv");
  await signIn(host, "host-" + playerEmail, "Host");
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
  await phone.getByRole("button", { name: "Team A", exact: true, pressed: true }).waitFor();
  const partner = await openPhone(browser);
  await partner.goto(url + "play/join");
  await signIn(partner, "partner-" + playerEmail, "Partner");
  await useFirstSnake(partner);
  await partner.getByText("Partner", { exact: true }).waitFor();
  await partner.goto(new URL(invite, url).href);
  await partner.getByRole("button", { name: "Join room" }).tap();
  await partner.getByRole("button", { name: "Team A", exact: true }).tap();
  await partner.getByRole("button", { name: "Team A", exact: true, pressed: true }).waitFor();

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
  // Simulate the account's profile being deleted while the profile is still open.
  const deleted = await setDatabase("/users/" + encodeURIComponent(uid) + "/profile", null);
  assert.equal(deleted.ok, true, "The emulator did not delete the test profile");
  await saveName(phone, "Stale edit");
  await phone.getByRole("alert").getByText("Couldn't load your profile.").waitFor();
  assert.equal(await phone.getByRole("button", { name: "Sign out" }).isEnabled(), true);
  // The join screen can't know if the player has a snake, so it offers the same retry instead of the code form.
  await phone.getByRole("link", { name: "Back to home" }).tap();
  await phone.getByRole("link", { name: "Join on phone" }).tap();
  await phone.getByRole("alert").getByText("Couldn't load your profile.").waitFor();
  assert.equal(await phone.getByRole("button", { name: "Join room" }).count(), 0);
  await phone.getByRole("button", { name: "Try again" }).tap();
  // Nothing is left of the old profile, so the account starts over with its Google name.
  await phone.getByRole("heading", { name: "Make your snake" }).waitFor();
  assert.equal(await phone.getByRole("textbox", { name: "Your name" }).inputValue(), "Ada");
}

async function checkProfiles(browser, url, captures) {
  const first = await openPhone(browser);
  await first.goto(url + "profile");
  await signIn(first, playerEmail, "Ada");
  await useFirstSnake(first);
  await saveName(first, savedName);
  await first.getByRole("checkbox", { name: "Left-handed layout" }).check();
  await first.getByRole("checkbox", { name: "Controller vibration" }).uncheck();
  await profileSaved(first);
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
  const leftHanded = phone.getByRole("checkbox", { name: "Left-handed layout" });
  const signOut = phone.getByRole("button", { name: "Sign out" });
  const loading = phone.getByText("Loading your profile…", { exact: true });
  const adaEmail = "switch-ada-" + randomUUID() + "@example.test";
  const boEmail = "switch-bo-" + randomUUID() + "@example.test";

  await phone.goto(url + "profile");
  await signIn(phone, adaEmail, "Ada");
  await useFirstSnake(phone);
  await leftHanded.check();
  await profileSaved(phone);
  // Sign out while the new name is still on its way to Firebase.
  await saveName(phone, "Ada Last");
  await signOut.tap();

  await signIn(phone, boEmail, "Bo");
  await loading.waitFor();
  assert.equal(await phone.getByText(/Ada/).count(), 0);
  const firstName = phone.getByRole("textbox", { name: "Your name" });
  await firstName.waitFor();
  assert.equal(await firstName.inputValue(), "Bo");
  await useFirstSnake(phone);
  assert.equal(await leftHanded.isChecked(), false);
  await phone.getByText("No games yet. Your first one shows up here.").waitFor();
  await signOut.tap();

  await signIn(phone, adaEmail);
  await leftHanded.waitFor();
  await phone.reload();
  await loading.waitFor();
  assert.equal(await phone.getByText(/Bo/).count(), 0);
  await checkName(phone, "Ada Last");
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
  await useFirstSnake(phone);
  await pill.waitFor({ state: "detached", timeout: 5000 });
  await leftHanded.waitFor();
  await phone.getByText("No games yet. Your first one shows up here.").waitFor();
  assert.equal(await pill.count(), 0);
  // Measured inside the card, because the page scrolls down to the settings.
  const controller = phone.getByRole("region", { name: "Controller" });
  async function hintPosition() {
    return (await hint.boundingBox()).y - (await controller.boundingBox()).y;
  }
  const before = await hintPosition();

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
  assert.equal(await hintPosition(), before, "The settings moved during a save");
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

// #679: players without a snake make one first. An invite keeps its code, and nothing else stops a player.
async function checkFirstSnake(browser, url) {
  const email = "snake-" + randomUUID() + "@example.test";
  const invite = url + "play/join?code=K7M4";
  const phone = await openPhone(browser);
  const codeBoxes = phone.getByRole("textbox", { name: /^Character \d of 4$/ });
  const welcome = phone.getByRole("heading", { name: /^Welcome back, Ada\./ });
  async function checkInviteCode() {
    await codeBoxes.first().waitFor();
    assert.equal((await codeBoxes.evaluateAll(boxes => boxes.map(box => box.value))).join(""), "K7M4");
    await phone.getByRole("button", { name: "Join room", disabled: false }).waitFor();
  }

  // One tap after signing in, the join form is open with the code in it.
  await phone.goto(invite);
  await signIn(phone, email, "Ada");
  await useFirstSnake(phone);
  await checkInviteCode();
  const { uid, snake } = await phone.evaluate(() => ({ uid: window.myModel.user.uid, snake: window.myModel.profile.snake }));
  const profilePath = "/users/" + encodeURIComponent(uid) + "/profile";

  // Another phone gets the same snake and isn't asked again.
  const second = await openPhone(browser);
  await second.goto(invite);
  await signIn(second, email);
  await second.getByRole("button", { name: "Join room" }).waitFor();
  assert.equal(await second.evaluate(() => window.myModel.profile.snake), snake);
  await second.close();

  // An account from before the snakes: Welcome back stands in front of both screens, with two ways on.
  await setDatabase(profilePath, { displayName: "Ada", leftHanded: false, vibration: true });
  for (const path of ["profile", "play/join?code=K7M4"]) {
    await phone.goto(url + path);
    await welcome.waitFor();
    assert.deepEqual(await phone.getByRole("button").allInnerTexts(), ["Make my snake", "Not Ada? Sign out"]);
    assert.equal(await phone.getByRole("link").count(), 0);
  }
  await phone.getByRole("button", { name: "Make my snake" }).tap();
  await useFirstSnake(phone);
  await checkInviteCode();

  // Saved games without a saved profile count as having been here before.
  await setDatabase(profilePath, null);
  await setDatabase("/users/" + encodeURIComponent(uid) + "/matchHistory/" + randomUUID(), {
    modeId: "double-snake", team: "a", outcome: "a", finishedAt: Date.now() - 1000, teamApples: 1, teamCancellations: 0,
  });
  await phone.reload();
  await welcome.waitFor();

  // A save that the database refuses doesn't keep the player from joining.
  await phone.getByRole("button", { name: "Make my snake" }).tap();
  await phone.evaluate(function breakSnakeACB() { window.myModel.snakeDraft.hat.id = "x".repeat(200); });
  await phone.getByRole("button", { name: "Use this snake" }).tap();
  await phone.getByRole("alert").getByText("Couldn't save your changes. Check your connection.").waitFor();
  await checkInviteCode();
  await phone.close();
}

async function checkLeaderboard(browser, url, captures) {
  const first = await openPhone(browser);
  const second = await openPhone(browser);
  // Ten rounds give a score (#680). Ada wins all of them and Bo none, and nothing else tells the two apart.
  const players = [[first, "Ada Racer", "a"], [second, "Bo Racer", "b"]];
  for (const [phone, name, outcome] of players) {
    await phone.goto(url + "profile");
    await signIn(phone, randomUUID() + "@example.test", name);
    await useFirstSnake(phone);
    await phone.getByRole("heading", { name: "Play 10 rounds to get a score" }).waitFor();
    await phone.evaluate(function recordRoundsACB(result) {
      for (let round = 0; round < 10; round += 1) {
        window.myModel.addMatch({
          id: crypto.randomUUID(), modeId: "double-snake", team: "a", outcome: result,
          finishedAt: Date.now() - 1000, teamApples: 1, teamCancellations: 0, teammate: "max",
          counts: { pulls: 0, fixes: 0, scored: 0, teamScores: 0, landed: 0, wasted: 0, crashes: 0, lateScores: 0, turns: 0, followed: 0 },
        });
      }
    }, outcome);
  }
  for (const [phone, name] of players) {
    const leaderboard = phone.getByRole("region", { name: "Leaderboard" });
    const racers = leaderboard.getByRole("listitem").filter({ hasText: /Ada Racer|Bo Racer/ });
    await leaderboard.getByText(name + " (you)", { exact: true }).waitFor();
    await leaderboard.getByText(name === "Ada Racer" ? "Bo Racer" : "Ada Racer", { exact: true }).waitFor();
    assert.match(await racers.first().innerText(), /Ada Racer[\s\S]+525\s+points/);
    assert.match(await racers.last().innerText(), /Bo Racer[\s\S]+275\s+points/);
  }
  const leaderboard = first.getByRole("region", { name: "Leaderboard" });
  await leaderboard.screenshot({ path: join(captures, "profile-leaderboard.png") });
  await checkRoundPoints(first);
  await checkScoreHelp(first);
}

async function sumOfParts(modal) {
  const parts = await modal.locator(".points-amount strong").allInnerTexts();
  assert.equal(parts.length, 4);
  return parts.reduce(function addCB(sum, points) { return sum + Number(points); }, 0);
}

// #680: a round opens its points in a modal. The cross, Escape and a tap outside close it, and focus goes back.
async function checkRoundPoints(phone) {
  const round = phone.getByRole("button", { name: "525 points in Double Snake, see why" }).first();
  const modal = phone.getByRole("dialog", { name: "Double Snake" });
  await round.focus();
  for (const close of [
    () => modal.getByRole("button", { name: "Close" }).tap(),
    () => phone.keyboard.press("Escape"),
    () => phone.touchscreen.tap(195, 20),
  ]) {
    // Chromium drops an Enter that comes in the same moment as the tap that closed the modal.
    await phone.waitForTimeout(400);
    await phone.keyboard.press("Enter");
    await modal.getByText("Your team never scored, so you get half.").waitFor();
    assert.equal(await sumOfParts(modal), 525);
    await close();
    await modal.waitFor({ state: "hidden" });
    assert.equal(await round.evaluate(button => button === document.activeElement), true);
  }
}

// "How the score works" opens from the profile and on top of a round. Its parts add up to the player's own score.
async function checkScoreHelp(phone) {
  const help = phone.getByRole("dialog", { name: "Your score" });
  await phone.getByRole("button", { name: "How the score works", exact: true }).tap();
  await help.getByText("525", { exact: true }).waitFor();
  assert.equal(await sumOfParts(help), 525);
  assert.equal(await help.getByText("Your title", { exact: true }).count(), 1);
  await phone.keyboard.press("Escape");
  await help.waitFor({ state: "hidden" });

  await phone.getByRole("button", { name: "525 points in Double Snake, see why" }).first().tap();
  const round = phone.getByRole("dialog", { name: "Double Snake" });
  await round.getByRole("button", { name: "How the score works", exact: true }).tap();
  await help.waitFor();
  // Escape closes only the modal on top.
  await phone.keyboard.press("Escape");
  await help.waitFor({ state: "hidden" });
  assert.equal(await round.isVisible(), true);
  await phone.keyboard.press("Escape");
  await round.waitFor({ state: "hidden" });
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
  await checkFirstSnake(browser, server.resolvedUrls.local[0]);
  await checkLeaderboard(browser, server.resolvedUrls.local[0], captures);
  console.log("Profile edits, reload, second sign-in, both controller routes, sign-out, retry, account switch, save notification, first snake and leaderboard passed.");
  console.log("Screenshots saved to " + captures);
} finally {
  await browser?.close();
  await server.close();
}
