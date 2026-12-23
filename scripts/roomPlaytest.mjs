// Browser QA: run a local scoreboard regression or drive four phones in an operator's room.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp } from "node:fs/promises";
import { createServer as createHttpServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { createServer } from "vite";
import { normalizeRoomCode, validRoomCode } from "../src/persistence/roomSync.js";
import { CHECKPOINT_CHASE, DOUBLE_SNAKE, HOT_APPLE, listRoundModes, ORCHARD_SPRINT, ORCHARD_SPRINT_CRATES, SWITCHEROO, WRAPAROUND } from "../src/model/roundModes.js";
import { modeBallot, pressReady, waitForCounted, waitForDenial } from "./modeScenarios/actionChecks.mjs";
import { checkControllerHead, expectPupils } from "./modeScenarios/controllerHead.mjs";
import { playWraparound } from "./modeScenarios/wraparound.mjs";
import { playHotApple } from "./modeScenarios/hotApple.mjs";
import { playDoubleSnake } from "./modeScenarios/doubleSnake.mjs";
import { playOrchardCrates, playOrchardSprint } from "./modeScenarios/orchardSprint.mjs";
import { playSwitcheroo } from "./modeScenarios/switcheroo.mjs";

import { playCheckpointChase } from "./modeScenarios/checkpointChase.mjs";
import { playClosingWalls } from "./modeScenarios/closingWalls.mjs";
import { CLOSING_WALLS } from "../src/model/closingWallsRules.js";
import { MODE_INTRO_MS } from "../src/model/roomVoting.js";
import { playerName } from "../src/model/playerName.js";
import { finishLengthRound, waitForWallRespawn } from "./modeScenarios/wallRespawnChecks.mjs";

const modeScenarios = new Map([
  [WRAPAROUND, playWraparound],
  [DOUBLE_SNAKE, playDoubleSnake],
  [HOT_APPLE, playHotApple],
  [ORCHARD_SPRINT, playOrchardSprint],
  [ORCHARD_SPRINT_CRATES, playOrchardCrates],
  [SWITCHEROO, playSwitcheroo],
  [CLOSING_WALLS, playClosingWalls],
  [CHECKPOINT_CHASE, playCheckpointChase],
]);

const LOGIN_RUN_ID = randomUUID();
const AUTH_EMULATOR = "http://127.0.0.1:9099";
const PLAYERS = [
  { name: "Ada", team: "A" },
  { name: "Max", team: "A" },
  { name: "Bo", team: "B" },
  { name: "Kim", team: "B" },
];
const STICK_OFFSETS = { left: [-40, 0], right: [40, 0], up: [0, -40], down: [0, 40] };
const joinCaptures = process.env.PUSHPULL_JOIN_CAPTURES;
const ACTIONS = { Dash: "dash", Hook: "hook" };
const USAGE = `Usage:
  npm run test:room
  npm run test:room -- --mode all
  npm run test:room -- --mode double-snake --seed 42
  npm run test:room -- --list-modes
  npm run test:room -- --input-timing
  npm run test:room -- --action-feedback
  npm run test:room -- --direction-buttons
  npm run test:room -- --pause-resume
  npm run test:room -- --seat-restore
  npm run test:room -- --tied-vote
  npm run test:room -- --team-choice
  npm run test:room -- --room CODE [--headed]
  npm run test:room -- --room CODE --preview-url https://YOUR_PREVIEW.web.app`;

async function step(description, runACB) {
  console.log(description);
  try {
    return await runACB();
  } catch (cause) {
    throw new Error(description, { cause });
  }
}

async function signInEmulator(page, baseUrl, route, name, existing = false) {
  await page.goto(new URL(route, baseUrl).href);
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("button", { name: "Continue with Google" }).click(),
  ]);
  await popup.waitForURL(AUTH_EMULATOR + "/**");
  const email = `${name.toLowerCase()}-${LOGIN_RUN_ID}@example.test`;
  if (existing) {
    await popup.getByText(email, { exact: true }).click();
  } else {
    await popup.getByRole("button", { name: "Add new account" }).click();
    await popup.locator("#email-input").fill(email);
    await popup.locator("#display-name-input").fill(name);
    await popup.getByRole("button", { name: "Sign in with Google" }).click();
  }
  await page.waitForFunction(function signedInACB(player) { return window.myModel.user?.name === player; }, name);
  if (route !== "/tv") await makeSnakeIfAsked(page);
}

// A player without a snake makes one before the join form opens (#679). The TV never asks.
async function makeSnakeIfAsked(page) {
  await page.waitForFunction(function profileLoadedACB() { return window.myModel.profileLoadStatus === "loaded"; });
  if (!await page.evaluate(function needsSnakeACB() { return window.myModel.needsSnake; })) return;
  // An account with saved games is greeted first.
  await page.waitForFunction(function gamesCheckedACB() { return window.myModel.isReturningPlayer !== null; });
  if (await page.evaluate(function returningACB() { return window.myModel.isReturningPlayer; })) {
    await page.getByRole("button", { name: "Make my snake" }).click();
  }
  await page.getByRole("button", { name: "Use this snake" }).click();
  await page.waitForFunction(function snakeSavedACB() { return window.myModel.profileSaveStatus === "saved"; });
}

async function openPhone(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  context.setDefaultTimeout(MODE_INTRO_MS + 10_000);
  return context.newPage();
}

async function expectRoomResult(phone, success) {
  const error = phone.getByRole("alert");
  await success.or(error).first().waitFor();
  if (await error.isVisible()) throw new Error(await error.innerText());
}

async function enterRoom(phone, baseUrl, invite, manual = false) {
  const inviteUrl = new URL(invite, baseUrl);
  if (manual) {
    await phone.goto(new URL(inviteUrl.pathname, baseUrl).href);
    for (const [index, character] of [...inviteUrl.searchParams.get("code")].entries()) {
      await phone.getByRole("textbox", { name: "Character " + (index + 1) + " of 4" }).fill(character);
    }
  } else {
    await phone.goto(inviteUrl.href);
  }
  await phone.getByRole("button", { name: "Join room" }).tap();
  await expectRoomResult(phone, phone.getByRole("heading", { name: "Pick a side" }));
  assert.equal(new URL(phone.url()).pathname, "/play/room-controller");
  await phone.locator(".controller-room-identity").getByText("Room " + inviteUrl.searchParams.get("code"), { exact: true }).waitFor();
}

async function joinTeam(phone, baseUrl, invite, player, manual = false) {
  await enterRoom(phone, baseUrl, invite, manual);
  const team = phone.getByRole("button", { name: `Team ${player.team}`, exact: true });
  // The last seat can fill between reading the roster and tapping the button.
  const fullTeam = team.and(phone.locator('[data-full="true"]'));
  const availableTeam = team.and(phone.locator(":enabled"));
  await expectRoomResult(phone, availableTeam.or(fullTeam));
  if (await fullTeam.isVisible()) throw new Error(`Team ${player.team} is full.`);
  try {
    await team.tap({ timeout: 3_000 });
  } catch (error) {
    if (await fullTeam.isVisible()) throw new Error(`Team ${player.team} is full.`);
    throw error;
  }
  await expectRoomResult(phone, phone.locator(".controller-room-identity").getByText(`Team ${player.team}`, { exact: true }));
}

async function rotateController(phone, player) {
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.locator(`.controller[data-team="${player.team.toLowerCase()}"]`).waitFor();
  assert.equal(await phone.getByRole("button", { name: "Open the controller" }).count(), 0);
}

function rotateControllerWithSeatCB(phone, index) {
  return rotateController(phone, PLAYERS[index]);
}

async function captureJoinScreen(phone, name) {
  if (!joinCaptures) return;
  await mkdir(joinCaptures, { recursive: true });
  await phone.screenshot({ path: join(joinCaptures, name + ".png") });
}


// #680: right after a round the phone shows its points, and "See why" adds up to the same number. Leaves the modal open.
async function openRoundPoints(phone, result) {
  const card = await phone.getByText(/^You got \d+ points?$/).innerText();
  await phone.getByRole("button", { name: "See why", exact: true }).tap();
  const modal = phone.getByRole("dialog");
  await modal.getByText(result, { exact: true }).waitFor();
  const parts = (await modal.locator(".points-amount strong").allInnerTexts()).map(Number);
  assert.equal(parts.length, 4);
  assert.equal(parts[0] + parts[1] + parts[2] + parts[3], Number(card.match(/\d+/)[0]));
}

async function holdStick(phone, direction) {
  const [dx, dy] = STICK_OFFSETS[direction];
  const stick = phone.getByRole("group", { name: "Joystick: idle" });
  const { x, y, width, height } = await stick.boundingBox();
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  await phone.mouse.move(centerX, centerY);
  await phone.mouse.down();
  await phone.mouse.move(centerX + dx, centerY + dy);
  await phone.getByRole("group", { name: `Joystick: ${direction}` }).waitFor();
}

// Mechanics checks intentionally replay a mode. Only a playlist can schedule consecutive repeats.
async function scheduleTestRounds(host, playlist) {
  if (!playlist.includes(ORCHARD_SPRINT_CRATES) && new Set(playlist).size === playlist.length) {
    const scheduled = await host.evaluate(async function planACB(modeIds) {
      const { demoModel } = await import("/src/model/DemoModel.js");
      demoModel.setMatchPlaylist(window.roomModel.code, { seed: 1000, modeIds });
      return demoModel.matchPlaylistSetup?.playlist.slice();
    }, playlist);
    assert.deepEqual(scheduled, playlist);
    return;
  }
  // The picker excludes pilots and duplicates. Only these fixtures need an explicit queue.
  await host.evaluate(async function scheduleACB(modes) {
    const { demoModel } = await import("/src/model/DemoModel.js");
    const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
    runInAction(function setFixtureACB() {
      demoModel.matchPlaylistSetup = { code: window.roomModel.code, format: "mixed", seed: 0, playlist: modes };
    });
  }, playlist);
}

async function voteForMode(phones, mode) {
  const [first, ...others] = phones;
  const ballot = modeBallot(first);
  await ballot.getByRole("button", { name: mode, exact: true }).click();
  await ballot.getByRole("button", { name: mode, exact: true, pressed: true }).waitFor();
  await Promise.all(others.map(function castVoteCB(phone) {
    return modeBallot(phone).getByRole("button", { name: mode, exact: true }).click();
  }));
}

async function openTestBallot(host, phones, button, draw = 0) {
  // The smoke test needs fixed choices. The room still opens and counts a real ballot.
  const original = await host.evaluateHandle(function setBallotDrawACB(value) {
    const random = Math.random;
    Math.random = function testDrawACB() { return value; };
    return random;
  }, draw);
  try {
    if (button) await button.click();
    else await pressReady(phones);
    await modeBallot(phones[0]).waitFor();
  } finally {
    await original.evaluate(function restoreDrawACB(random) { Math.random = random; });
    await original.dispose();
  }
}

async function checkActionCards(phone, count) {
  const group = phone.getByRole("group", { name: "Actions", exact: true });
  const cards = group.getByRole("button");
  await cards.nth(count - 1).waitFor();
  assert.equal(await cards.count(), count);
  const sizes = [];
  for (const card of await cards.all()) {
    const bounds = await card.boundingBox();
    assert.ok(bounds.width >= 72 && bounds.height >= 72, "The whole card is a 72px touch target");
    const viewport = phone.viewportSize();
    assert.ok(bounds.x >= 0 && bounds.y >= 0
      && bounds.x + bounds.width <= viewport.width && bounds.y + bounds.height <= viewport.height);
    const copy = await card.locator(".controller-action-face").boundingBox();
    assert.ok(copy.width <= bounds.width && copy.height <= bounds.height, "The card copy fits its touch zone");
    sizes.push(bounds);
  }
  if (count === 2) {
    assert.equal(sizes[0].width, sizes[1].width);
    assert.ok(Math.abs(sizes[0].height - sizes[1].height) < 1, "The two abilities share the panel evenly");
  }
}

async function checkDoubleSnakeFeedback(host, phones) {
  const [caller, partner] = phones;
  const actions = caller.getByRole("group", { name: "Actions", exact: true });
  const dash = actions.getByRole("button", { name: "Dash", exact: true });
  await dash.and(caller.locator('[data-action-state="ready"]')).waitFor();
  await Promise.all(phones.map(function checkCardsCB(phone) { return checkActionCards(phone, 2); }));
  await caller.setViewportSize({ width: 640, height: 320 });
  await checkActionCards(caller, 2);
  await captureJoinScreen(caller, "action-cards-two-compact");
  await caller.setViewportSize({ width: 844, height: 390 });
  await caller.evaluate(function recordVibrationACB() {
    window.actionVibrations = [];
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value(pattern) { window.actionVibrations.push(pattern); return true; },
    });
  });
  try {
    await caller.emulateMedia({ reducedMotion: "reduce" });
    await dash.click();
    await dash.and(caller.locator('[data-action-state="pending"]')).waitFor();
    await captureJoinScreen(caller, "action-cards-waiting");
    await Promise.all([caller, partner].map(async function checkMissCB(phone) {
      const button = phone.getByRole("button", { name: "Dash", exact: true });
      await button.and(phone.locator('[data-action-state="cooldown"]')).waitFor();
      await button.getByText("Missed. Aim together.", { exact: true }).waitFor();
      await waitForDenial(phone, "Dash");
      assert.equal(await button.getAttribute("data-look"), "missed");
      const hintFits = await button.locator(".controller-action-copy").evaluate(hint => hint.scrollWidth <= hint.clientWidth);
      assert.equal(hintFits, true);
    }));
    const pill = host.getByRole("status", { name: "Latest event" });
    await pill.getByText("Team A missed Dash", { exact: true }).waitFor();
    await caller.waitForFunction(function missedBuzzACB() {
      return window.actionVibrations.some(Number.isFinite);
    });
    await captureJoinScreen(caller, "dash-miss-phone");
    await captureJoinScreen(host, "dash-miss-tv");
    await host.emulateMedia({ reducedMotion: "reduce" });
    await captureJoinScreen(host, "dash-miss-tv-reduced-motion");
    await host.emulateMedia({ reducedMotion: "no-preference" });
  } finally {
    await caller.emulateMedia({ reducedMotion: "no-preference" });
    await caller.evaluate(function restoreVibrationACB() { delete navigator.vibrate; delete window.actionVibrations; });
  }

  // The red ring goes away by itself, also with reduced motion.
  await dash.and(caller.locator('[data-action-state="ready"][data-look="ready"]')).waitFor();
  await checkControllerHead(host, caller, { holdStick, waitForRoomSticks, capture: captureJoinScreen });
  const session = await caller.context().newCDPSession(caller);
  const center = await touchCenter(caller.getByRole("group", { name: "Joystick: idle" }), 1);
  const right = { ...center, x: center.x + STICK_OFFSETS.right[0] };
  try {
    await holdStick(partner, "right");
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [center] });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [right] });
    await waitForRoomSticks(host, ["right", "right", null, null]);
    await expectPupils(caller, "right");
    const action = await touchCenter(dash, 2);
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [right, action] });
    await Promise.all([waitForCounted(caller, "Dash"), waitForCounted(partner, "Dash")]);
    await dash.and(caller.locator('[data-action-state="spent"]')).waitFor();
    await waitForRoomSticks(host, ["right", "right", null, null]);
    await expectPupils(caller, "right");
    await captureJoinScreen(caller, "controller-head-dash-two-touches");
    console.log("The TV received all four directions. Dash counted while the stick was still held.");
  } finally {
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
    await partner.mouse.up();
  }
  await waitForRoomSticks(host, [null, null, null, null]);
}

async function checkOrchardFeedback(host, phones) {
  const [caller, partner] = phones;
  const actions = caller.getByRole("group", { name: "Actions", exact: true });
  const dash = actions.getByRole("button", { name: "Dash", exact: true });
  await dash.and(caller.locator('[data-action-state="ready"]')).waitFor();
  await Promise.all(phones.map(function checkCardsCB(phone) { return checkActionCards(phone, 2); }));
  await captureJoinScreen(caller, "action-cards-two");
  await phones[2].setViewportSize({ width: 640, height: 320 });
  await checkActionCards(phones[2], 2);
  await captureJoinScreen(phones[2], "action-cards-two-compact");
  await phones[2].setViewportSize({ width: 844, height: 390 });
  const hook = actions.getByRole("button", { name: "Hook", exact: true });
  await hook.press("Enter");
  await Promise.all([caller, partner].map(async function checkEmptyHookCB(phone) {
    const button = phone.getByRole("button", { name: "Hook", exact: true });
    await button.and(phone.locator('[data-action-state="cooldown"]')).waitFor();
    await button.getByText("Missed. Aim together.", { exact: true }).waitFor();
  }));
  await host.getByRole("status", { name: "Latest event" }).getByText("Team A missed Hook", { exact: true }).waitFor();
  await hook.and(caller.locator('[data-action-state="ready"]')).waitFor();

  const session = await caller.context().newCDPSession(caller);
  const stick = await caller.getByRole("group", { name: "Joystick: idle" }).boundingBox();
  const button = await dash.boundingBox();
  const center = { id: 1, x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
  const right = { ...center, x: center.x + STICK_OFFSETS.right[0] };
  const action = { id: 2, x: button.x + button.width / 2, y: button.y + button.height / 2 };
  try {
    await holdStick(partner, "right");
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [center] });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [right] });
    await waitForRoomSticks(host, ["right", "right", null, null]);
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [right, action] });
    await Promise.all([waitForCounted(caller, "Dash"), waitForCounted(partner, "Dash")]);
    await dash.and(caller.locator('[data-action-state="spent"]')).waitFor();
    await caller.getByRole("group", { name: "Joystick: right" }).waitFor();
  } finally {
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
    await partner.mouse.up();
  }
  await waitForRoomSticks(host, [null, null, null, null]);
}

async function checkInputTiming(host, phones) {
  await host.evaluate(async function watchTimingACB() {
    const { watchRoomInput } = await import("/scripts/roomInputTrace.mjs");
    window.roomInputTrace = watchRoomInput(window.roomModel);
  });
  try {
    await openTestBallot(host, phones, host.getByRole("button", { name: "Start round" }));
    await voteForMode(phones, "Double Snake");
    await roundLabel(host, 1).waitFor();

    const samples = [];
    for (const [index, seat] of [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3].entries()) {
      const phone = phones[seat];
      await phone.waitForTimeout(index * PRESS_SPREAD_MS);
      await phone.getByRole("group", { name: "Joystick: idle" }).evaluate(function watchMoveACB(stick) {
        stick.addEventListener("pointermove", function captureMoveACB(event) {
          if (event.buttons !== 1) return;
          window.steeringSentAt = performance.timeOrigin + event.timeStamp;
          stick.removeEventListener("pointermove", captureMoveACB);
        });
      });
      await holdStick(phone, "up");
      try {
        const pressedAt = await phone.evaluate(function readMoveACB() { return window.steeringSentAt; });
        const result = await host.waitForFunction(function readSampleACB(measurement) {
          return window.roomInputTrace.sample(measurement.seat, "up", measurement.pressedAt);
        }, { seat, pressedAt });
        const { receivedMs, appliedMs, paintedMs, visibleMs, tick } = await result.jsonValue();
        await result.dispose();
        samples.push({ receivedMs, appliedMs, visibleMs });
        console.log(`${PLAYERS[seat].name}: press to visible ${visibleMs} ms (phone to TV ${receivedMs} ms, TV to tick ${appliedMs} ms, tick to frame ${paintedMs} ms, tick ${tick})`);
      } finally {
        await phone.mouse.up();
      }
      await waitForRoomSticks(host, [null, null, null, null]);
    }

    console.log("Phone to TV: " + typicalAndWorst(samples.map(function receivedCB(sample) { return sample.receivedMs; })));
    console.log("TV to tick: " + typicalAndWorst(samples.map(function appliedCB(sample) { return sample.appliedMs; })));
    console.log("Press to visible: " + typicalAndWorst(samples.map(function visibleCB(sample) { return sample.visibleMs; })));

    await step("Turn Team A with two presses at nearly the same time", function checkTurnsACB() {
      return checkNearSimultaneousInput(host, phones);
    });
    await step("Confirm opposite directions stop the snake when one input arrives after a tick", function checkCancelACB() {
      return checkDelayedCancellation(host, phones);
    });
    await step("Verify in-round disconnect clears steering and reconnect needs fresh input", function checkReconnectACB() {
      return checkInRoundReconnect(host, phones[0], phones[1]);
    });
    await step("Verify touch release, cancellation, rotation and backgrounding with steering and Dash held", function checkRecoveryACB() {
      return checkInterruptedInput(host, phones[0]);
    });
    assert.equal(await host.getByRole("button", { name: "Play another round" }).count(), 0);
    await expectScore(host, 0, 0);
  } finally {
    await host.evaluate(function stopTimingACB() {
      window.roomInputTrace?.stop();
      delete window.roomInputTrace;
    });
  }
}

// Each press waits a little longer than the one before, so the presses land at different points between two ticks.
const PRESS_SPREAD_MS = 30;
const TEAMMATE_DELAY_MS = 80;

function typicalAndWorst(times) {
  const sorted = times.toSorted(function ascendingCB(first, second) { return first - second; });
  return `typical ${sorted[Math.floor(sorted.length / 2)]} ms, worst ${sorted.at(-1)} ms (${sorted.length} samples)`;
}

// Two thumbs never land at exactly the same time, so a game tick can fall between the two presses (#208).
async function checkNearSimultaneousInput(host, [first, second]) {
  const turnTimes = [];
  let splitTurns = 0;
  const pairs = [["up", "up"], ["up", "down"], ["right", "right"], ["left", "right"], ["down", "down"], ["down", "up"],
    ["right", "right"], ["right", "left"], ["up", "up"], ["up", "down"]];
  for (const [index, [firstStick, secondStick]] of pairs.entries()) {
    await first.waitForTimeout(index * PRESS_SPREAD_MS);
    const lastTick = await host.evaluate(function currentTickACB() { return window.roomInputTrace.latestTick(); });
    const pressedAt = Date.now();
    let applied;
    try {
      await holdStick(first, firstStick);
      await second.waitForTimeout(TEAMMATE_DELAY_MS);
      await holdStick(second, secondStick);
      applied = await waitForInputTick(host, lastTick, [firstStick, secondStick, null, null]);
    } finally {
      await Promise.all([first.mouse.up(), second.mouse.up()]);
    }
    await waitForRoomSticks(host, [null, null, null, null]);
    const ticks = await host.evaluate(function ticksSincePressACB(previousTick) {
      return window.roomInputTrace.ticksSince(previousTick);
    }, lastTick);
    assert.ok(ticks.every(function agreedCB(tick) { return !tick.teamAMoved || tick.inputs[0] === tick.inputs[1]; }),
      "The snake moved on a tick where the teammates did not agree");
    if (firstStick !== secondStick) continue;
    assert.equal(applied.teamAMoved, true, "Matching presses did not turn the snake");
    turnTimes.push(Math.round(applied.time - pressedAt));
    if (ticks.some(function splitCB(tick) { return tick.tick < applied.tick && tick.inputs.some(Boolean); })) splitTurns += 1;
  }
  console.log("Both presses to the turn: " + typicalAndWorst(turnTimes) + `. A tick fell between the presses in ${splitTurns} of them.`);
}

async function waitForInputTick(host, previousTick, inputs) {
  const result = await host.waitForFunction(function readTickACB(expected) {
    return window.roomInputTrace.tickAfter(expected.previousTick, expected.inputs);
  }, { previousTick, inputs });
  const tick = await result.jsonValue();
  await result.dispose();
  return tick;
}

async function checkDelayedCancellation(host, [first, second]) {
  const lastTick = await host.evaluate(function currentTickACB() { return window.roomInputTrace.latestTick(); });
  await holdStick(first, "right");
  try {
    const solo = await waitForInputTick(host, lastTick, ["right", null, null, null]);
    assert.equal(solo.teamAMoved, false, "Double Snake waits for both players to agree");

    await holdStick(second, "right");
    const agreed = await waitForInputTick(host, solo.tick, ["right", "right", null, null]);
    assert.equal(agreed.teamAMoved, true, "Matching directions should move the snake");

    // Keep the first stick down while the second phone changes to the opposite direction.
    await second.mouse.up();
    await holdStick(second, "left");
    const opposing = ["right", "left", null, null];
    const cancelled = await waitForInputTick(host, agreed.tick, opposing);
    assert.equal(cancelled.teamAMoved, false, "The snake moved with opposed directions");
    const stillCancelled = await waitForInputTick(host, cancelled.tick, opposing);
    assert.equal(stillCancelled.teamAMoved, false, "The snake kept moving while the directions remained opposed");
    console.log(`Matching input moved the snake on tick ${agreed.tick}. Opposed directions stopped it on ticks ${cancelled.tick} and ${stillCancelled.tick}.`);
  } finally {
    await Promise.all([first.mouse.up(), second.mouse.up()]);
  }
  await waitForRoomSticks(host, [null, null, null, null]);
}

async function checkInRoundReconnect(host, phone, teammate) {
  const neutral = [null, null, null, null];
  const matching = ["right", "right", null, null];
  const teammateOnly = [null, "right", null, null];
  const lastTick = await host.evaluate(function currentTickACB() { return window.roomInputTrace.latestTick(); });
  try {
    await holdStick(teammate, "right");
    await holdStick(phone, "right");
    const moving = await waitForInputTick(host, lastTick, matching);
    assert.equal(moving.teamAMoved, true, "Both phones must be steering before disconnecting");
    await phone.context().setOffline(true);
    let stopped;
    try {
      await phone.getByText("Reconnecting…", { exact: true }).and(phone.locator(":visible")).waitFor();
      stopped = await waitForInputTick(host, moving.tick, teammateOnly);
      assert.equal(stopped.teamAMoved, false, "The TV kept moving with the disconnected phone's input");
    } finally {
      await phone.context().setOffline(false);
    }

    await phone.getByRole("button", { name: "Dash" }).and(phone.locator(":enabled")).waitFor();
    const reconnectedAt = await host.evaluate(function currentTickACB() { return window.roomInputTrace.latestTick(); });
    const next = await waitForInputTick(host, reconnectedAt, teammateOnly);
    // Keep the original contact down and check every tick from the first idle tick through reconnect.
    const ticks = await host.evaluate(function ticksSinceDisconnectACB(previousTick) {
      return window.roomInputTrace.ticksSince(previousTick);
    }, stopped.tick);
    assert.ok(ticks.every(function stayedIdleCB(tick) { return tick.inputs[0] === null && !tick.teamAMoved; }),
      "The reconnect replayed steering before a fresh press");

    await phone.mouse.up();
    await holdStick(phone, "right");
    const fresh = await waitForInputTick(host, next.tick, matching);
    assert.equal(fresh.teamAMoved, true, "Fresh matching input did not steer after reconnect");
  } finally {
    await Promise.all([phone.mouse.up(), teammate.mouse.up()]);
  }
  await waitForRoomSticks(host, neutral);
}

// The TV rail names the round as "Round 2 of 3" in a match, or "Round 2" without one (#137).
function roundLabel(host, round) {
  return host.getByText(new RegExp("^Round " + round + "( of \\d+)?$"));
}

async function expectScore(host, scoreA, scoreB) {
  // Each score screen shows Team A's score first and Team B's last. Between rounds the snake race has no score bar,
  // so its two score cells are the only pair, and every Team A, Team B pair on screen must match.
  await host.waitForFunction(function scoresShownACB(expected) {
    const scores = document.querySelectorAll(".score-bar-score, .score-cell-number, .summary-score-number");
    const shown = [...scores].map(function textCB(score) { return score.textContent; });
    if (shown.length === 0 || shown.length % 2 !== 0) return false;
    for (let index = 0; index < shown.length; index += 2) {
      if (shown[index] + "," + shown[index + 1] !== expected) return false;
    }
    return true;
  }, `${scoreA},${scoreB}`);
}

function waitForRoomSticks(page, expected) {
  // The room's Firebase subscription receives every player's stick on the TV and phones.
  return page.waitForFunction(function sticksArrivedACB(directions) {
    return window.roomModel.steering.every(function matchesCB(stick, index) {
      return stick === directions[index];
    });
  }, expected);
}

async function touchCenter(locator, id) {
  const { x, y, width, height } = await locator.boundingBox();
  return { x: x + width / 2, y: y + height / 2, id };
}

function directionControl(phone, label) {
  return phone.getByRole("group", { name: "Direction buttons" }).getByRole("button", { name: label, exact: true });
}

async function checkDirectionKeys(phone, host = null) {
  for (const [label, key] of [["Up", "Space"], ["Left", "Enter"], ["Right", "Space"], ["Down", "Enter"]]) {
    const button = directionControl(phone, label);
    await button.focus();
    await phone.keyboard.down(key);
    await button.and(phone.locator('[aria-pressed="true"]')).waitFor();
    if (host) await waitForRoomSticks(host, [label.toLowerCase(), null, null, null]);
    await phone.keyboard.up(key);
    await button.and(phone.locator('[aria-pressed="false"]')).waitFor();
    if (host) await waitForRoomSticks(host, [null, null, null, null]);
  }
}

async function checkSteeringLayouts(host, phones) {
  const layouts = [
    { buttons: true, leftHanded: true },
    { buttons: true, leftHanded: false },
    { buttons: false, leftHanded: true },
    { buttons: false, leftHanded: false },
  ];
  const neutral = [null, null, null, null];
  for (const [index, { buttons, leftHanded }] of layouts.entries()) {
    const phone = phones[index];
    const pad = phone.getByRole("group", { name: buttons ? "Direction buttons" : "Joystick: idle" });
    const actions = phone.getByRole("group", { name: "Actions" });
    const actionX = (await actions.boundingBox()).x;
    assert.equal((await pad.boundingBox()).x > actionX, leftHanded);
    const head = phone.locator(".controller-head");
    assert.equal(await phone.locator(".controller-inputs").getAttribute("data-team"), index < 2 ? "a" : "b");
    const shape = await head.boundingBox();
    const eyes = await head.locator(".controller-eyes").boundingBox();
    assert.equal(eyes.x + eyes.width / 2 < shape.x + shape.width / 2, leftHanded);
    if (buttons) {
      const positions = await Promise.all(["Left", "Right"].map(label => directionControl(phone, label).boundingBox()));
      assert.ok(positions[0].x < positions[1].x, "Left remains on the left when the controls switch hands");
    }

    const session = await phone.context().newCDPSession(phone);
    try {
      for (const [direction, [dx, dy]] of Object.entries(STICK_OFFSETS)) {
        const label = direction[0].toUpperCase() + direction.slice(1);
        const control = buttons ? directionControl(phone, label) : pad;
        const center = await touchCenter(control, 1);
        if (buttons) {
          const bounds = await control.boundingBox();
          assert.ok(bounds.width >= 72 && bounds.height >= 72, "Direction button has a 72px touch target");
        }
        await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [center] });
        if (!buttons) {
          await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [
            { ...center, x: center.x + dx, y: center.y + dy },
          ] });
        }
        const expected = [...neutral];
        expected[index] = direction;
        await waitForRoomSticks(host, expected);
        await expectPupils(phone, direction);
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await waitForRoomSticks(host, neutral);
      }
    } finally {
      await session.detach();
    }
    await captureJoinScreen(phone, "steering-" + (buttons ? "buttons" : "stick") + (leftHanded ? "-left-handed" : "-right-handed"));
  }
  console.log("TV and pupils agreed on all four directions in each of the four controller layouts.");
}

async function checkDirectionProfile(phone, baseUrl, player) {
  const profile = new URL("/profile", baseUrl).href;
  const settings = phone.getByRole("checkbox", { name: "Use direction buttons" });
  // Opening the next page before the sign-out is saved would keep the old player signed in.
  async function signOut() {
    await phone.getByRole("button", { name: "Sign out", exact: true }).click();
    await phone.waitForFunction(() => !window.myModel.user);
  }
  await phone.goto(profile);
  await settings.waitFor();
  assert.equal(await settings.isChecked(), false);
  const leftHanded = phone.getByRole("checkbox", { name: "Left-handed layout" });
  await leftHanded.check();
  await phone.waitForFunction(() => window.myModel.profileSaveStatus === "saved" && window.myModel.profile.leftHanded);
  await settings.check();
  await phone.waitForFunction(() => window.myModel.profileSaveStatus === "saved" && window.myModel.profile.steeringStyle === "buttons");
  await phone.reload();
  await settings.and(phone.locator(":checked")).waitFor();
  await leftHanded.and(phone.locator(":checked")).waitFor();
  await captureJoinScreen(phone, "directions-profile");

  await signOut();
  await signInEmulator(phone, baseUrl, "/play/join", "Rita");
  await phone.goto(profile);
  await settings.waitFor();
  assert.equal(await settings.isChecked(), false);
  await signOut();
  await signInEmulator(phone, baseUrl, "/play/join", player.name, true);
  await phone.goto(profile);
  await settings.and(phone.locator(":checked")).waitFor();
  await phone.goto(new URL("/play/controller", profile).href);
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.getByRole("button", { name: "Open the controller" }).tap();
  await phone.getByRole("button", { name: "Continue in browser" }).tap();

  const pad = phone.getByRole("group", { name: "Direction buttons" });
  const actions = phone.getByRole("group", { name: "Actions" });
  assert.ok((await pad.boundingBox()).x > (await actions.boundingBox()).x, "Left-handed steering belongs on the right");
  await checkDirectionKeys(phone);
  const session = await phone.context().newCDPSession(phone);
  try {
    for (const label of ["Up", "Left", "Right", "Down"]) {
      const button = directionControl(phone, label);
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [await touchCenter(button, 1)] });
      await button.and(phone.locator('[aria-pressed="true"]')).waitFor();
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await button.and(phone.locator('[aria-pressed="false"]')).waitFor();
    }
  } finally {
    await session.detach();
  }
  const up = directionControl(phone, "Up");
  await up.focus();
  await phone.keyboard.down("Space");
  await up.and(phone.locator('[aria-pressed="true"]')).waitFor();
  assert.equal(await up.evaluate(button => getComputedStyle(button).outlineStyle), "solid");
  assert.equal(await up.evaluate(button => getComputedStyle(button).transitionProperty), "none");
  await captureJoinScreen(phone, "directions-preview-held");
  await phone.keyboard.up("Space");
  await up.and(phone.locator('[aria-pressed="false"]')).waitFor();
  await captureJoinScreen(phone, "directions-preview-released");
  await phone.emulateMedia({ reducedMotion: "reduce" });
  await phone.keyboard.down("Space");
  await up.and(phone.locator('[aria-pressed="true"]')).waitFor();
  assert.equal(await up.evaluate(button => getComputedStyle(button).transform), "none");
  await captureJoinScreen(phone, "directions-preview-reduced-motion");
  await phone.keyboard.up("Space");
  await phone.emulateMedia({ reducedMotion: null });
  await phone.setViewportSize({ width: 390, height: 844 });
}

async function checkInterruptedInput(host, phone, usingButtons = false) {
  const session = await phone.context().newCDPSession(phone);
  const stick = phone.getByRole("group", { name: "Joystick: idle" });
  const right = directionControl(phone, "Right");
  const actionButton = phone.getByRole("button", { name: "Dash", exact: true });
  const neutral = [null, null, null, null];
  const latencies = [];

  async function sendTouch(type, touchPoints = []) {
    await session.send("Input.dispatchTouchEvent", { type, touchPoints });
  }

  async function holdControllerInputs() {
    const center = await touchCenter(usingButtons ? right : stick, 1);
    const moved = usingButtons ? center : { ...center, x: center.x + STICK_OFFSETS.right[0] };
    let started = performance.now();
    await sendTouch("touchStart", [center]);
    if (!usingButtons) {
      started = performance.now();
      await sendTouch("touchMove", [moved]);
    }
    await waitForRoomSticks(host, ["right", null, null, null]);
    latencies.push(Math.round(performance.now() - started));
    const action = await touchCenter(actionButton, 2);
    await sendTouch("touchStart", [moved, action]);
    await actionButton.and(phone.locator('[data-held="true"]')).waitFor();
    await waitForRoomSticks(host, ["right", null, null, null]);
    return [moved, action];
  }

  async function expectReleased() {
    await waitForRoomSticks(host, neutral);
    if (usingButtons) await right.and(phone.locator('[aria-pressed="false"]')).waitFor();
    else await stick.waitFor();
    await actionButton.and(phone.locator('[data-held="false"]')).waitFor();
  }

  try {
    await holdControllerInputs();
    await sendTouch("touchEnd");
    await expectReleased();

    await holdControllerInputs();
    await sendTouch("touchCancel");
    await expectReleased();

    await holdControllerInputs();
    await phone.setViewportSize({ width: 390, height: 844 });
    await phone.getByText("Turn your phone sideways", { exact: true }).waitFor();
    await waitForRoomSticks(host, neutral);
    await phone.setViewportSize({ width: 844, height: 390 });
    await expectReleased();
    await sendTouch("touchEnd");

    await holdControllerInputs();
    await phone.evaluate(function simulateHiddenTabACB() {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    try {
      await expectReleased();
    } finally {
      await phone.evaluate(function showTabACB() { delete document.hidden; });
      await sendTouch("touchEnd");
    }

    const [steering, action] = await holdControllerInputs();
    await phone.context().setOffline(true);
    try {
      await phone.getByText("Reconnecting…", { exact: true }).and(phone.locator(":visible")).waitFor();
      await waitForRoomSticks(host, neutral);
    } finally {
      await phone.context().setOffline(false);
    }
    await actionButton.and(phone.locator(":enabled")).waitFor();
    await expectReleased();
    // The same contacts are still down after reconnect. Only fresh presses may steer.
    await sendTouch("touchMove", [{ ...steering, x: steering.x + STICK_OFFSETS.right[0] }, action]);
    await expectReleased();
    await sendTouch("touchEnd");
    await holdControllerInputs();
    await sendTouch("touchEnd");
    await expectReleased();

    console.log("Local steering input to TV room state (ms): " + latencies.join(", "));
  } finally {
    await session.detach();
  }
}

async function pausedRound(host) {
  return host.evaluate(async function readPausedRoundACB() {
    const { demoModel } = await import("/src/model/DemoModel.js");
    const { round, roundActions, seconds, modeId, ticks, pausedAt, deadline } = demoModel;
    return {
      id: roundActions.id, modeId, ticks, seconds, score: { ...round.score },
      remainingMs: deadline - pausedAt,
      heads: [round.a.body[0], round.b.body[0]],
    };
  });
}

async function checkPauseAndResume(host, phones, baseUrl) {
  const neutral = [null, null, null, null];
  const [first, reloaded] = phones;
  const pause = host.getByRole("button", { name: "Pause match", exact: true });
  const resume = host.getByRole("button", { name: "Resume match", exact: true });
  const pauseHeading = "Match paused";

  async function pauseACB() {
    await pause.click();
    await Promise.all(phones.map(function pausedCB(phone) {
      return phone.getByRole("heading", { name: pauseHeading, exact: true }).waitFor();
    }));
    await resume.and(host.locator(":enabled")).waitFor();
    await waitForRoomSticks(host, neutral);
  }

  await Promise.all(phones.map(function rotateCB(phone, index) { return rotateController(phone, PLAYERS[index]); }));
  await host.goto(new URL("/tv", baseUrl).href);
  await openTestBallot(host, phones, host.getByRole("button", { name: "Start match", exact: true }));
  await voteForMode(phones, "Double Snake");
  await roundLabel(host, 1).waitFor();
  await holdStick(first, "right");
  await waitForRoomSticks(host, ["right", null, null, null]);

  await pauseACB();
  const frozen = await pausedRound(host);
  await captureJoinScreen(host, "pause-tv");
  await captureJoinScreen(first, "pause-phone-landscape");
  await host.setViewportSize({ width: 1366, height: 635 });
  const resumeBounds = await resume.boundingBox();
  assert.ok(resumeBounds && resumeBounds.x + resumeBounds.width <= 1366);
  await captureJoinScreen(host, "pause-laptop");
  await reloaded.setViewportSize({ width: 390, height: 844 });
  await reloaded.reload();
  await reloaded.getByRole("heading", { name: pauseHeading, exact: true }).waitFor();
  await captureJoinScreen(reloaded, "pause-phone-reloaded");
  assert.equal(await reloaded.getByRole("group", { name: "Actions" }).count(), 0);
  await rotateController(reloaded, PLAYERS[1]);
  await delay(1100);
  assert.deepEqual(await pausedRound(host), frozen);

  await resume.click();
  await first.getByText("Ready to steer.", { exact: true }).and(first.locator(":visible")).waitFor();
  await Promise.all(phones.map(function resumedCB(phone) {
    return phone.getByRole("group", { name: "Joystick: idle" }).waitFor();
  }));
  assert.equal(await host.evaluate(() => window.roomModel.liveMatch.activeRoundId), frozen.id);
  // A contact held through the pause needs to lift and press again.
  await first.mouse.move(20, 200);
  await waitForRoomSticks(host, neutral);
  await first.mouse.up();
  await holdStick(first, "right");
  await waitForRoomSticks(host, ["right", null, null, null]);
  await first.mouse.up();
  await waitForRoomSticks(host, neutral);

  await host.evaluate(async function setNearExpiryACB() {
    const { demoModel } = await import("/src/model/DemoModel.js");
    const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
    runInAction(function adjustDeadlineACB() { demoModel.deadline = performance.now() + 2100; });
  });
  await pauseACB();
  const almostExpired = await pausedRound(host);
  assert.ok(almostExpired.remainingMs > 0 && almostExpired.remainingMs <= 2100);
  await delay(2300);
  assert.deepEqual(await pausedRound(host), almostExpired);

  // Losing the host during a deliberate pause still interrupts the round without a point.
  const roomCode = await host.evaluate(() => window.roomModel.code);
  await host.reload();
  await host.waitForFunction(function recoveredACB(code) {
    return window.roomModel.code === code && window.roomModel.canOpenVote;
  }, roomCode);
  await host.getByRole("button", { name: "Start round", exact: true }).waitFor();
  await expectScore(host, frozen.score.a, frozen.score.b);
  await waitForRoomSticks(host, neutral);
}

// The TV shows only the mode the tie-break drew, and says that the vote was a tie.
async function checkTiedResult(host, label) {
  await host.getByRole("heading", { name: label, level: 1, exact: true }).waitFor();
  await host.locator(".tv-result-badge", { hasText: "Tie vote" }).waitFor();
  await host.getByText("2–2 · Chosen at random", { exact: true }).waitFor();
  assert.equal(await host.locator(".vote-option, .vote-waiting").count(), 0);
}

async function checkVoteStartTiming(host, phones, { reconnect = false } = {}) {
  await host.locator(".tv-result-seconds").filter({ hasText: /^15s$/ }).waitFor();
  const readTiming = page => page.evaluate(() => {
    const { liveMatch, votedRound } = window.roomModel;
    return {
      id: liveMatch.activeRoundId,
      introEndsAt: votedRound.modeIntroEndsAt,
      startsAt: votedRound.countdownEndsAt,
    };
  });
  const timing = await readTiming(host);
  assert.equal(timing.startsAt - timing.introEndsAt, 3_000);
  for (const phone of phones) {
    await phone.getByText("You're set.", { exact: true }).waitFor();
    assert.deepEqual(await readTiming(phone), timing);
    assert.equal(await phone.getByRole("group", { name: "Joystick: idle" }).and(phone.locator('[aria-disabled="false"]')).count(), 0);
  }

  if (reconnect) {
    // At roughly the middle of the intro, reload one phone using its saved room seat.
    await host.locator(".tv-result-seconds").filter({ hasText: /^9s$/ }).waitFor();
    await phones[3].reload();
    await phones[3].getByText("You're set.", { exact: true }).waitFor();
    assert.deepEqual(await readTiming(phones[3]), timing);
    assert.equal(await phones[3].evaluate(() => window.roomModel.liveMatch.phase), "modeIntro");

    // Exercise the existing server-clock recovery without changing the saved round times.
    await host.evaluate(() => {
      const room = window.roomModel;
      room.setVoteClockOffset(room.voteClockOffset + 5_000);
    });
  }

  const screens = [host, ...phones];
  await Promise.all(screens.map(async function countdownACB(page) {
    const countdown = page.locator(".countdown *");
    for (const second of ["3", "2", "1"]) {
      await page.getByText(second, { exact: true }).and(countdown).waitFor();
    }
    await page.waitForFunction(() => window.roomModel.liveMatch?.phase === "playing");
    const observed = await page.evaluate(() => Date.now() + window.roomModel.voteClockOffset);
    assert.ok(observed >= timing.startsAt - 100 && observed < timing.startsAt + 1_500,
      "Playing arrived near the shared deadline, offset " + (observed - timing.startsAt) + " ms");
    assert.deepEqual(await readTiming(page), timing);
  }));
  await Promise.all(phones.map(function steeringReadyCB(phone) {
    return phone.getByRole("group", { name: "Joystick: idle" }).and(phone.locator('[aria-disabled="false"]')).waitFor();
  }));
  console.log("TV and four phones shared the 15-second start" + (reconnect ? " after the tie and phone reload" : " after the unanimous vote"));
}

// The TV has a section for each mode, and a phone has a button.
function ballotCards(page) {
  return page.locator(".vote-option:visible, .controller-choice-card:visible");
}

function ballotNames(page) {
  return ballotCards(page).evaluateAll(function readNamesCB(cards) {
    return cards.map(card => card.querySelector(".vote-option-title, .controller-choice-card-heading > :first-child").textContent);
  });
}

async function checkTiedVote(host, phones, baseUrl) {
  await Promise.all(phones.map(rotateControllerWithSeatCB));
  await host.goto(new URL("/tv", baseUrl).href);
  await openTestBallot(host, phones, host.getByRole("button", { name: "Start match", exact: true }));
  await host.waitForFunction(function ballotSyncedACB() {
    const match = window.roomModel.liveMatch;
    return match?.phase === "voting" && Boolean(match.rounds[match.activeRoundId]?.choices);
  });
  const { choices, winner } = await host.evaluate(function readBallotACB() {
    const match = window.roomModel.liveMatch;
    const round = match.rounds[match.activeRoundId];
    return {
      choices: { ...round.choices },
      winner: round.choices[round.tieBreakOrder.split(",").find(slot => slot !== "first")],
    };
  });
  assert.deepEqual(Object.keys(choices).sort(), ["first", "second", "third"]);
  assert.equal(new Set(Object.values(choices)).size, 3);

  const modes = listRoundModes();
  const ballotModes = [choices.first, choices.second, choices.third].map(id => modes.find(mode => mode.id === id));
  const labels = ballotModes.map(mode => mode.label);
  const screens = [host, ...phones];
  await Promise.all(screens.map(async function checkBallotOptionsCB(page, index) {
    const cards = ballotCards(page);
    await cards.first().waitFor();
    const screen = index === 0 ? "TV" : PLAYERS[index - 1].name + "'s phone";
    assert.deepEqual(await ballotNames(page), labels, screen + " shows the saved ballot choices in order");
    for (const [place, mode] of ballotModes.entries()) {
      await cards.nth(place).getByText(mode.rule, { exact: true }).first().waitFor();
    }
  }));
  const voteCaptureDir = process.env.PUSHPULL_VOTE_CAPTURE_DIR;
  if (voteCaptureDir) await mkdir(voteCaptureDir, { recursive: true });
  for (const [width, height] of [[1920, 1080], [1280, 720], [1366, 635]]) {
    await host.setViewportSize({ width, height });
    await host.locator(".tv-vote-preview canvas").last().waitFor();
    assert.equal(await host.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight
      && document.scrollingElement.scrollWidth <= innerWidth), true, "The TV ballot fits at " + width + "×" + height);
    if (voteCaptureDir) await host.screenshot({ path: join(voteCaptureDir, "vote-" + width + ".png") });
  }
  const previews = host.locator(".tv-vote-preview canvas");
  async function readPreviews() {
    return previews.evaluateAll(boards => boards.map(board => board.toDataURL()));
  }
  const moving = await readPreviews();
  assert.equal(moving.length, 3);
  await delay(800);
  const laterFrames = await readPreviews();
  assert.ok(moving.every((frame, index) => frame !== laterFrames[index]), "All three previews move");
  await host.emulateMedia({ reducedMotion: "reduce" });
  await delay(500);
  const still = await readPreviews();
  await delay(700);
  assert.deepEqual(await readPreviews(), still, "All three previews stop with reduced motion");
  await host.emulateMedia({ reducedMotion: "no-preference" });

  async function pick(phone, index) {
    await modeBallot(phone).getByRole("button", { name: labels[index % 2 + 1], exact: true }).click();
  }
  for (const [width, height] of [[844, 390], [390, 844]]) {
    await phones[0].setViewportSize({ width, height });
    const options = ballotCards(phones[0]);
    assert.equal(await options.count(), 3);
    const positions = await options.evaluateAll(nodes => nodes.map(node => {
      const { x, y } = node.getBoundingClientRect();
      return { x, y };
    }));
    assert.equal(new Set(positions.map(point => width > height ? point.y : point.x)).size, 1);
    if (voteCaptureDir && width > height) await phones[0].screenshot({ path: join(voteCaptureDir, "vote-phone.png") });
  }
  await phones[0].setViewportSize({ width: 844, height: 390 });
  await pick(phones[0], 0);
  await phones[0].getByRole("button", { name: labels[1], exact: true, pressed: true }).waitFor();
  await host.reload();
  // The TV shows the ballot, takes its host seat back and then shows it again.
  await host.waitForFunction(() => window.roomModel.votedRound?.choices
    && document.querySelector(".tv-vote-number")?.textContent === "1/4");
  assert.deepEqual(await host.evaluate(() => ({ ...window.roomModel.votedRound.choices })), choices);
  // A changed vote must move Max between cards without counting him twice.
  await pick(phones[1], 0);
  const oldCard = host.getByRole("region", { name: labels[1] + " votes" });
  await oldCard.getByText("Max", { exact: true }).waitFor();
  await pick(phones[1], 1);
  await host.getByRole("region", { name: labels[2] + " votes" }).getByText("Max", { exact: true }).waitFor();
  assert.equal(await oldCard.getByText("Max", { exact: true }).count(), 0);
  await pick(phones[2], 2);
  await host.waitForFunction(() => document.querySelector(".tv-vote-number")?.textContent === "3/4");
  const waiting = phones[0].getByText("Waiting for Kim…", { exact: true });
  await waiting.waitFor();
  assert.ok(await waiting.evaluate(node => node.getBoundingClientRect().bottom <= innerHeight));
  assert.ok(await phones[0].locator(".controller-room-identity").evaluate(node => node.getBoundingClientRect().top >= 0));
  if (voteCaptureDir) {
    for (const [width, height] of [[1920, 1080], [1280, 720], [1366, 635]]) {
      await host.setViewportSize({ width, height });
      await host.screenshot({ path: join(voteCaptureDir, "three-" + width + ".png") });
    }
    await phones[0].screenshot({ path: join(voteCaptureDir, "three-phone.png") });
  }
  await pick(phones[3], 3);
  const winnerLabel = modes.find(mode => mode.id === winner).label;
  await Promise.all(phones.map(function winnerVisibleCB(phone) {
    return phone.getByRole("heading", { name: winnerLabel, exact: true }).waitFor();
  }));
  await checkTiedResult(host, winnerLabel);
  assert.deepEqual(await host.evaluate(() => ({ ...window.roomModel.votedRound.voteResult })),
    { modeId: winner, votesFirst: 0, votesSecond: 2, votesThird: 2 });
  await checkVoteStartTiming(host, phones, { reconnect: true });
  await roundLabel(host, 1).waitFor();
  await host.getByRole("heading", { name: winnerLabel, exact: true }).waitFor();
  assert.equal(await host.evaluate(() => window.roomModel.liveMatch.phase), "playing");
  assert.equal(await host.evaluate(() => window.roomModel.error), null);
  await expectScore(host, 0, 0);

  // With the fixed draw above Orchard wins the tie. Give each team one point to reach a third vote.
  assert.equal(winner, ORCHARD_SPRINT);
  await host.evaluate(async function endRaceACB() {
    const { demoModel } = await import("/src/model/DemoModel.js");
    demoModel.round.pickups.a = 2;
    demoModel.deadline = 0;
    demoModel.tick();
  });
  const seen = new Set(Object.values(choices));
  let previous = winner;
  for (const number of [2, 3]) {
    await openTestBallot(host, phones, null);
    await host.locator(".tv-vote-card").last().waitFor();
    const ids = await host.evaluate(() => {
      const { first, second, third } = window.roomModel.votedRound.choices;
      return [first, second, third];
    });
    assert.equal(new Set(ids).size, 3);
    assert.ok(!ids.includes(previous));
    const names = ids.map(id => modes.find(mode => mode.id === id).label);
    console.log("Vote", number, names);
    for (const id of ids) seen.add(id);
    for (const screen of screens) {
      await ballotCards(screen).nth(2).waitFor();
      assert.deepEqual(await ballotNames(screen), names);
    }
    if (number === 3) break;
    assert.ok(ids.includes(SWITCHEROO));
    await voteForMode(phones, "Switcheroo");
    await checkVoteStartTiming(host, phones);
    await roundLabel(host, number).waitFor();
    await host.waitForFunction(() => window.roomModel.liveMatch?.phase === "playing");
    await finishLengthRound(host, "b");
    previous = SWITCHEROO;
  }
  assert.deepEqual(seen, new Set(modes.map(mode => mode.id)));
}

async function checkChoiceFits(phone, width, height) {
  await phone.setViewportSize({ width, height });
  const choice = phone.getByRole("region", { name: /Pick a side|You're in!/ });
  assert.equal(await choice.evaluate(panel => panel.scrollHeight <= panel.clientHeight + 1
    && panel.scrollWidth <= panel.clientWidth + 1), true, `Team choice fits at ${width}×${height}`);
}

async function slideBetweenTeams(phone, from, to) {
  const session = await phone.context().newCDPSession(phone);
  try {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [await touchCenter(from, 1)] });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [await touchCenter(to, 1)] });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } finally {
    await session.detach();
  }
}

async function checkTeamChoice(browser, host, baseUrl, invite) {
  const accountName = "MaximilianaOxenstierna";
  const longName = playerName(accountName);
  const names = [accountName, "Max", "Bo", "Kim"];
  const phones = [];
  for (const name of names) {
    const phone = await openPhone(browser);
    await signInEmulator(phone, baseUrl, "/play/join", name);
    await enterRoom(phone, baseUrl, invite);
    phones.push(phone);
  }

  function card(phone, side, pressed) {
    return phone.getByRole("button", { name: "Team " + side, exact: true, pressed });
  }

  const [first, second, third, fourth] = phones;
  const start = host.getByRole("button", { name: "Start match", exact: true });
  assert.equal(await start.isDisabled(), true);
  for (const phone of phones) {
    for (const side of ["A", "B"]) {
      await card(phone, side, false).getByText("2 open seats", { exact: true })
        .and(phone.locator(".controller-choice-card-note")).waitFor();
      assert.equal(await card(phone, side).isEnabled(), true);
    }
  }
  await checkChoiceFits(first, 390, 844);
  await captureJoinScreen(first, "team-choice-empty");
  await checkChoiceFits(first, 360, 640);
  await card(first, "A").tap();
  await card(first, "A", true).getByText("You", { exact: true }).and(first.locator(".controller-snake-name")).waitFor();
  await card(second, "A").getByText("1 open seat", { exact: true }).waitFor();
  const longLabel = card(second, "A").locator(".controller-snake-name").getByText(longName, { exact: true });
  assert.equal(await longLabel.evaluate(label => {
    const eyes = label.parentElement.querySelector(".controller-snake-eyes").getBoundingClientRect();
    return label.getBoundingClientRect().right <= eyes.left && getComputedStyle(label).textOverflow === "ellipsis";
  }), true, "The name ends before the eyes");
  const descriptionId = await card(second, "A").getAttribute("aria-describedby");
  assert.ok((await second.evaluate(id => document.getElementById(id)?.textContent, descriptionId)).includes(longName));
  await captureJoinScreen(second, "team-choice-long-name");
  await slideBetweenTeams(second, card(second, "B"), card(second, "A"));
  await card(second, "A", true).waitFor();
  await card(third, "A").and(third.locator('[data-full="true"]:disabled')).waitFor();
  await captureJoinScreen(third, "team-choice-full-opponent");

  await card(third, "B").press("Enter");
  await card(third, "B", true).waitFor();
  await first.getByText("Waiting for 1 more player on Team B…", { exact: true }).waitFor();
  await checkChoiceFits(first, 390, 844);
  await captureJoinScreen(first, "team-choice-waiting");
  assert.equal(await start.isDisabled(), true);
  await card(fourth, "B").tap();
  await card(fourth, "B", true).waitFor();
  await start.and(host.locator(":enabled")).waitFor();

  for (const phone of phones) {
    await phone.getByText("Everyone's in. The host starts the match on the TV.", { exact: true }).waitFor();
  }
  await captureJoinScreen(first, "team-choice-everyone");
  for (const [width, height] of [[360, 640], [844, 390], [667, 375], [640, 320]]) {
    await checkChoiceFits(first, width, height);
  }
  await captureJoinScreen(first, "team-choice-landscape");

  // Give the first player a free spot on Team B, then switch teams with a sideways swipe.
  await card(fourth, "B", true).waitFor();
  await fourth.getByRole("button", { name: "Leave the team", exact: true }).tap();
  await fourth.getByRole("heading", { name: "Pick a side" }).waitFor();
  await card(first, "B").getByText("1 open seat", { exact: true }).waitFor();
  await slideBetweenTeams(first, card(first, "A"), card(first, "B"));
  await card(first, "B", true).waitFor();
  const rosterB = host.getByRole("region", { name: "Team B" });
  await rosterB.getByText(longName, { exact: true }).waitFor();
  assert.equal(await start.isDisabled(), true);
  await card(fourth, "A").tap();
  await start.and(host.locator(":enabled")).waitFor();
}

async function playRoom(browser, baseUrl, options) {
  const host = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  host.setDefaultTimeout(MODE_INTRO_MS + 10_000);
  const rosterA = host.getByRole("region", { name: "Team A" });
  const rosterB = host.getByRole("region", { name: "Team B" });
  const lobbyStart = host.getByRole("button", { name: "Start match", exact: true });

  const invite = await step("Create a fresh room with both teams empty", async function createRoomACB() {
    await signInEmulator(host, baseUrl, "/tv", "Host");
    await host.getByRole("button", { name: "Create room" }).click();
    await rosterA.getByText("0 of 2").waitFor();
    await rosterB.getByText("0 of 2").waitFor();
    assert.equal(await lobbyStart.isDisabled(), true, "The board opened before any players joined");
    const href = await readPhoneInvite(host);
    assert.match(href, /^\/play\/join\?code=[A-Z2-9]{4}$/);
    assert.equal(await host.getByRole("button", { name: "Practice steering" }).count(), 0);
    return href;
  });
  const code = invite.slice(-4);

  if (options["team-choice"]) {
    await step("Pick, fill, leave and switch teams with four phones", function teamChoiceACB() {
      return checkTeamChoice(browser, host, baseUrl, invite);
    });
    await closeRoom(host);
    return;
  }

  const phones = [];
  for (const player of PLAYERS) {
    await step(`Join ${player.name} on Team ${player.team}`, async function joinACB() {
      const phone = await openPhone(browser);
      if (player === PLAYERS[0]) {
        await phone.addInitScript(function allowViewportRotationACB() {
          // Chromium cannot resize its fullscreen window to simulate physical rotation.
          Object.defineProperty(document, "fullscreenEnabled", { value: false });
        });
      }
      await signInEmulator(phone, baseUrl, "/play/join", player.name);
      if (options["direction-buttons"] && player === PLAYERS[0]) {
        await step("Switch accounts and check keyboard and touch in the steering preview", function previewACB() {
          return checkDirectionProfile(phone, baseUrl, player);
        });
      }
      if (options["direction-buttons"] && (player === PLAYERS[1] || player === PLAYERS[2])) {
        await phone.goto(new URL("/profile", baseUrl).href);
        const preference = player === PLAYERS[1] ? "Use direction buttons" : "Left-handed layout";
        const checkbox = phone.getByRole("checkbox", { name: preference });
        assert.equal(await checkbox.isChecked(), false);
        await checkbox.check();
        await phone.getByText("Profile saved.", { exact: true }).waitFor();
      }
      await joinTeam(phone, baseUrl, invite, player, player === PLAYERS[2]);
      phones.push(phone);
      const roster = player.team === "A" ? rosterA : rosterB;
      await roster.getByText(player.name, { exact: true }).waitFor();
      if (phones.length < PLAYERS.length) {
        assert.equal(await lobbyStart.isDisabled(), true, `The board opened with only ${phones.length} players`);
      }
    });
  }

  if (options["tied-vote"]) {
    await step("Resolve a 2–2 mode vote and start despite a stale TV clock", function tiedVoteACB() {
      return checkTiedVote(host, phones, baseUrl);
    });
    await host.evaluate(() => window.roomModel.departRoom());
    return;
  }

  if (options["direction-buttons"]) {
    await step("Verify direction buttons and a simultaneous action in a live match", async function liveDirectionsACB() {
      await Promise.all(phones.map(function rotateCB(phone, index) { return rotateController(phone, PLAYERS[index]); }));
      await host.goto(new URL("/tv", baseUrl).href);
      await openTestBallot(host, phones, host.getByRole("button", { name: "Start match", exact: true }));
      await voteForMode(phones, "Double Snake");
      await roundLabel(host, 1).waitFor();
      const [phone] = phones;
      const right = directionControl(phone, "Right");
      await right.and(phone.locator(":enabled")).waitFor();
      await phone.locator(".controller-head-message").getByText("Go!", { exact: true }).waitFor({ state: "hidden" });
      await captureJoinScreen(phone, "directions-live");
      await phone.setViewportSize({ width: 568, height: 320 });
      const down = await directionControl(phone, "Down").boundingBox();
      assert.ok(down && down.y + down.height <= 320, "The direction pad fits a short landscape phone");
      assert.equal(await phone.locator(".controller-eyes").isVisible(), false);
      for (const label of ["Up", "Left", "Right", "Down"]) {
        const target = await directionControl(phone, label).boundingBox();
        assert.ok(target.width >= 72 && target.height >= 72);
      }
      await captureJoinScreen(phone, "directions-live-short");
      await phone.setViewportSize({ width: 844, height: 390 });
      await checkSteeringLayouts(host, phones);
      await checkDirectionKeys(phone, host);
      await checkInterruptedInput(host, phone, true);

      await right.focus();
      await phone.keyboard.down("Enter");
      await waitForRoomSticks(host, ["right", null, null, null]);
      // Activate the leave control while the direction still has keyboard focus.
      await phone.getByRole("button", { name: "Leave room", exact: true }).evaluate(button => button.click());
      await waitForRoomSticks(host, [null, null, null, null]);
      await phone.keyboard.up("Enter");
      await phone.getByRole("link", { name: "Join a room", exact: true }).waitFor();
    });
    await host.goto(new URL("/tv", baseUrl).href);
    await closeRoom(host);
    return;
  }

  if (options["pause-resume"]) {
    await step("Pause and resume with four phones, then recover a paused host reload", function pauseResumeACB() {
      return checkPauseAndResume(host, phones, baseUrl);
    });
    await host.goto(new URL("/tv", baseUrl).href);
    await closeRoom(host);
    return;
  }

  await step("Open the game board and rotate all four phones", async function openBoardACB() {
    await rosterA.getByText("2 of 2").waitFor();
    await rosterB.getByText("2 of 2").waitFor();
    await host.goto(new URL("/tv/game?mode=double-snake", baseUrl).href);
    await host.getByRole("img", { name: "Empty game board" }).waitFor();
    await Promise.all(phones.map(rotateControllerWithSeatCB));
  });

  let finishForecast;
  if (options["input-timing"]) {
    await step("Measure steering from four phone sessions to the first board frame", function measureACB() {
      return checkInputTiming(host, phones);
    });
    await host.goto(new URL("/tv", baseUrl).href);
    await closeRoom(host);
    return;
  }

  if (options["action-feedback"]) {
    await step("Confirm missed and successful Double Snake calls on the phones", async function doubleSnakeACB() {
      await openTestBallot(host, phones, host.getByRole("button", { name: "Start round" }));
      await voteForMode(phones, "Double Snake");
      await Promise.all(phones.map(async function countdownACB(phone) {
        const panel = phone.getByRole("group", { name: "Actions", exact: true });
        await panel.getByText("Steer at Go!", { exact: true }).waitFor();
        assert.equal(await panel.getByRole("button").count(), 0);
      }));
      await captureJoinScreen(phones[0], "action-cards-countdown");
      await Promise.all(phones.map(function goCB(phone) {
        return phone.locator(".controller-head-message").getByText("Go!", { exact: true }).waitFor();
      }));
      await roundLabel(host, 1).waitFor();
      await checkDoubleSnakeFeedback(host, phones);
      await host.goto(new URL("/tv", baseUrl).href);
    });
    await checkOrchardRound(host, phones, baseUrl, checkOrchardFeedback);
    await closeRoom(host);
    return;
  }

  await step("Keep Start available for failed, unmatched and pending city searches", async function weatherFallbackACB() {
    const forecastReady = new Promise(function waitForForecastACB(resolve) { finishForecast = resolve; });
    let attempts = 0;
    await host.route("https://geocoding-api.open-meteo.com/**", function cityRouteACB(route) {
      const city = new URL(route.request().url()).searchParams.get("name");
      if (city === "Missing") return route.fulfill({ json: { results: [] } });
      if (++attempts === 1) return route.fulfill({ status: 503 });
      return route.fulfill({ json: { results: [{ id: 2673730, name: "Stockholm", feature_code: "PPLC", country: "Sweden", latitude: 59, longitude: 18 }] } });
    });
    await host.route("https://api.open-meteo.com/**", async function forecastRouteACB(route) {
      await forecastReady;
      return route.fulfill({ json: { current: { wind_speed_10m: 0, wind_direction_10m: 0, precipitation: 1, is_day: 0 } } });
    });
    await host.goto(new URL("/tv", baseUrl).href);
    const start = host.getByRole("button", { name: "Start match" });
    await start.and(host.locator(":enabled")).waitFor();
    // The city search lives in the weather panel, which the weather button in the top row opens (#632).
    await host.getByRole("button", { name: /^Weather: / }).click();
    for (const [city, message] of [
      ["Missing", /No city found/],
      ["Stockholm", /Couldn't search for cities/],
    ]) {
      await host.getByLabel("City", { exact: true }).fill(city);
      await host.getByRole("button", { name: "Check weather" }).click();
      await host.getByText(message).waitFor();
      assert.equal(await start.isEnabled(), true);
    }
    await host.getByRole("button", { name: "Try again" }).click();
    await host.getByText(/Checking the forecast/).waitFor();
    assert.equal(await start.isEnabled(), true);
    // Close the panel, or its backdrop blocks the Best of and Start match clicks in the next step.
    await host.getByRole("button", { name: "Done" }).click();
    await host.getByRole("heading", { name: "Weather" }).waitFor({ state: "hidden" });
  });

  await step("Start at 0–0 in clear conditions and keep them when the forecast arrives", async function startRoundACB() {
    // A new room offers the default best-of-three before the first round (#121).
    const bestOf = host.getByRole("group", { name: "Best of" });
    assert.equal(await bestOf.getByRole("button", { name: "3" }).getAttribute("aria-pressed"), "true");
    await host.getByText("First to 2 wins.", { exact: true }).waitFor();
    // Pressing another length changes the wins needed. Back to three, so the rest of the run is a best-of-three.
    await bestOf.getByRole("button", { name: "5" }).click();
    await host.getByText("First to 3 wins.", { exact: true }).waitFor();
    await bestOf.getByRole("button", { name: "3" }).click();
    await host.getByText("First to 2 wins.", { exact: true }).waitFor();
    await scheduleTestRounds(host, [DOUBLE_SNAKE]);
    await openTestBallot(host, phones, host.getByRole("button", { name: "Start match" }));
    await host.getByRole("heading", { name: "Confirm the next mode", exact: true }).waitFor();
    await voteForMode(phones, "Double Snake");
    await host.getByText(/^Double Snake won the vote/).waitFor();
    await Promise.all(phones.map(function winnerCB(phone) {
      return phone.getByRole("heading", { name: "Double Snake", exact: true }).waitFor();
    }));
    await Promise.all([host, ...phones].map(function countdownCB(page) {
      return page.getByText("Double Snake starts in a moment…", { exact: true }).and(page.locator(":visible")).waitFor();
    }));
    const screens = [host, ...phones];
    function countdownValue(page, value) {
      return page.locator(".countdown, .controller-head-message").getByText(value, { exact: true });
    }
    await Promise.all(phones.map(function waitForLockCB(phone) {
      return phone.getByRole("group", { name: "Joystick: idle" }).and(phone.locator('[aria-disabled="true"]')).waitFor();
    }));
    for (const phone of phones) assert.equal(await phone.getByRole("button", { name: "Dash" }).count(), 0);
    await waitForRoomSticks(host, [null, null, null, null]);
    await phones[0].evaluate(function simulateHiddenTabACB() {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    try {
      await Promise.all(screens.map(function lastCountCB(page) { return countdownValue(page, "1").waitFor(); }));
      await Promise.all(screens.map(function goCB(page) { return countdownValue(page, "Go!").waitFor(); }));
    } finally {
      await phones[0].evaluate(function showTabACB() { delete document.hidden; });
    }
    await roundLabel(host, 1).waitFor();
    await phones[0].getByRole("button", { name: "Dash" }).and(phones[0].locator(":enabled")).waitFor();
    // The original contacts are still down. Moving one after Go must not resume steering.
    await phones[0].mouse.move(20, 200);
    await phones[0].getByRole("group", { name: "Joystick: idle" }).waitFor();
    await waitForRoomSticks(host, [null, null, null, null]);
    await Promise.all(phones.map(function releaseCB(phone) { return phone.mouse.up(); }));
    await step("Check touch release, cancellation, rotation, backgrounding and reconnect", function recoverInputACB() {
      return checkInterruptedInput(host, phones[0]);
    });
    await holdStick(phones[1], "right");
    await Promise.all([holdStick(phones[0], "left"), holdStick(phones[2], "up"), holdStick(phones[3], "down")]);
    await expectScore(host, 0, 0);
    finishForecast();
    await host.waitForFunction(function weatherReadyACB() {
      return window.myModel.weatherPromiseState.data?.city?.name === "Stockholm";
    });
    // Round 1 keeps its clear weather. Clear weather changes nothing, so the board names no weather (#137).
    assert.equal(await host.getByRole("img", { name: /Rain|Night/ }).count(), 0);
    // The board shows each teammate's push by the snake's head. The room model has the same four sticks.
    await waitForRoomSticks(host, ["left", "right", "up", "down"]);
  });

  await step("Respawn Team A and check that Team B wins on length at timeout", async function finishRoundACB() {
    // Drive Team A into the top wall on an agreed turn.
    await Promise.all([phones[0].mouse.up(), phones[1].mouse.up()]);
    await Promise.all([holdStick(phones[0], "up"), holdStick(phones[1], "up")]);

    await waitForWallRespawn(host, "a");
    await finishLengthRound(host, "b");
    await host.getByRole("heading", { name: "Team B wins round 1", exact: true }).waitFor();
    // The winner screen comes first (#639): why Team B won and the rounds won, without a clock.
    await host.getByText("Rounds won", { exact: true }).waitFor();
    await host.getByText("Longest snake when time ran out.", { exact: true }).waitFor();
    assert.equal(await host.getByRole("timer").count(), 0);
    await expectScore(host, 0, 1);
    // Five seconds later the race to the trophy takes over, with the same score.
    await host.getByText("One more win takes the match.", { exact: true }).waitFor({ timeout: 10_000 });
    assert.equal(await host.getByText("Rounds won", { exact: true }).count(), 0);
    await expectScore(host, 0, 1);
    await phones[1].mouse.up();
  });

  await step("Replay and check that the 0–1 score carries into Round 2", async function replayACB() {
    await Promise.all([phones[0].mouse.up(), phones[2].mouse.up(), phones[3].mouse.up()]);
    await waitForRoomSticks(host, [null, null, null, null]);
    const firstVoteId = await host.evaluate(function voteIdACB() { return window.roomModel.liveMatch.activeRoundId; });
    await pressReady(phones.slice(0, 3));
    await host.getByText("Waiting for Kim to press Ready.", { exact: true }).waitFor();
    await captureJoinScreen(host, "ready-waiting-for-kim");
    assert.equal(await host.getByRole("button", { name: "Continue now" }).count(), 0);
    assert.equal(await host.getByRole("timer").count(), 0);
    const previousCount = await host.evaluate(() => Object.keys(window.roomModel.liveMatch.rounds).length);
    await delay(31_000);
    assert.equal(await host.evaluate(() => window.roomModel.liveMatch.phase), "results");
    assert.equal(await host.evaluate(() => window.roomModel.readyPlayerIds.length), 3);
    await host.getByText("Waiting for Kim to press Ready.", { exact: true }).waitFor();
    for (const phone of phones) assert.equal(await modeBallot(phone).count(), 0);

    await phones[3].reload();
    await phones[3].waitForFunction(() => window.roomModel.inputReady && window.roomModel.phoneBetweenRounds?.phase === "results");
    assert.equal(await host.evaluate(() => window.roomModel.liveMatch.phase), "results");
    await captureJoinScreen(phones[3], "ready-phone-wait");
    // Kim's points are still there after the reload. Ada leaves her modal open until the vote takes over.
    await openRoundPoints(phones[3], "Your team won.");
    await captureJoinScreen(phones[3], "round-points");
    await phones[3].getByRole("button", { name: "Close", exact: true }).tap();
    await openRoundPoints(phones[0], "Your team lost.");
    const latest = phones[3].getByRole("button", { name: "I'm ready", exact: true });
    await latest.evaluate(button => { button.click(); button.click(); });
    await Promise.all(phones.map(phone => modeBallot(phone).waitFor()));
    assert.equal(await phones[0].getByRole("dialog").count(), 0);
    const nextId = await host.evaluate(() => window.roomModel.liveMatch.activeRoundId);
    await delay(750);
    assert.deepEqual(await host.evaluate(() => ({
      id: window.roomModel.liveMatch.activeRoundId,
      rounds: Object.keys(window.roomModel.liveMatch.rounds).length,
    })), { id: nextId, rounds: previousCount + 1 });
    await host.getByRole("heading", { name: "Confirm the next mode", exact: true }).waitFor();
    assert.notEqual(await host.evaluate(function voteIdACB() { return window.roomModel.liveMatch.activeRoundId; }), firstVoteId);
    await voteForMode(phones, "Double Snake");
    await host.getByText(/^Double Snake won the vote/).waitFor();
    await host.getByText("Double Snake starts in a moment…", { exact: true }).waitFor();
    await roundLabel(host, 2).waitFor();
    // The Stockholm forecast arrived during Round 1, so Round 2 plays in its rain at night.
    await host.getByRole("img", { name: /Rain.*Night/ }).waitFor();
    await expectScore(host, 0, 1);
    // Hold opposite directions for the reload check. The first direction follows the snake's heading.
    await holdStick(phones[1], "right");
    await holdStick(phones[0], "left");
    await waitForRoomSticks(host, ["left", "right", null, null]);
  });

  await step("Reload the TV during Round 2 and check that the room, the 0–1 score and the round order are kept", async function reloadMidRoundACB() {
    // Both phones keep holding their opposite sticks through the reload.
    await host.reload();
    await host.waitForFunction(function roomBackACB(expected) { return window.roomModel.code === expected; }, code);
    await host.waitForFunction(function hostBackACB() {
      return window.roomModel.room?.hostOnline === true && !window.roomModel.reconnectingHost;
    });
    // The phones still hold their sticks, but nothing from before the reload may steer.
    await waitForRoomSticks(host, [null, null, null, null]);
    await expectScore(host, 0, 1);
    for (const [index, player] of PLAYERS.entries()) {
      await phones[index].locator(`.controller[data-team="${player.team.toLowerCase()}"]`).waitFor();
    }
    await Promise.all([phones[0].mouse.up(), phones[1].mouse.up()]);
    // The interrupted round gave no point, so the replay is Round 2 again at 0–1.
    await openTestBallot(host, phones, host.getByRole("button", { name: "Start round" }));
    await voteForMode(phones, "Double Snake");
    await roundLabel(host, 2).waitFor();
    await expectScore(host, 0, 1);
  });

  await step("Reload the TV lobby and check that the same code and teams come back", async function reloadLobbyACB() {
    await host.goto(new URL("/tv", baseUrl).href);
    await host.getByRole("img", { name: `QR code that opens the join screen for room ${code}` }).waitFor();
    for (const player of PLAYERS) {
      await (player.team === "A" ? rosterA : rosterB).getByText(player.name, { exact: true }).waitFor();
    }
    // The match is under way, so its format is locked and the lobby continues it (#121).
    await host.getByText("First to 2 wins. Locked until this match ends.", { exact: true }).waitFor();
    assert.equal(await host.getByRole("group", { name: "Best of" }).getByRole("button", { name: "5" }).isDisabled(), true);
    await host.getByRole("button", { name: "Continue match" }).waitFor();
    await host.goto(new URL("/tv", baseUrl).href);
    assert.equal(await readPhoneInvite(host), invite);
  });

  await step("Continue the match from the TV lobby, finish the best-of-three and start a fresh match at 0–0", async function finishMatchACB() {
    // Continue match opens the game board and replays the interrupted Round 2 at 0–1 (#121).
    await host.goto(new URL("/tv", baseUrl).href);
    await openTestBallot(host, phones, host.getByRole("button", { name: "Continue match" }).and(host.locator(":enabled")));
    await voteForMode(phones, "Double Snake");
    await host.waitForURL(/\/tv\/game/);
    await roundLabel(host, 2).waitFor();
    await expectScore(host, 0, 1);
    await host.waitForFunction(() => window.roomModel.liveMatch?.phase === "playing");
    await host.getByRole("img", { name: /Team A has/ }).waitFor();
    await finishLengthRound(host, "b");
    await host.getByRole("heading", { name: "Team B wins!", exact: true }).waitFor();
    await expectScore(host, 0, 2);
    assert.equal(await host.getByRole("timer").count(), 0);
    await waitForRoomSticks(host, [null, null, null, null]);
    // The phones decide what happens next (#640), so the TV has no Rematch button.
    assert.equal(await host.getByRole("button", { name: "Rematch", exact: true }).count(), 0);
    await host.getByText("Vote on your phone. The first vote starts the clock.", { exact: true }).waitFor();
    for (const [width, height] of [[1920, 1080], [1536, 864], [1366, 635], [1280, 720]]) {
      await host.setViewportSize({ width, height });
      const roomForSummary = await host.locator(".summary").evaluate(async function summaryFitsACB(summary) {
        await document.fonts.ready;
        const bounds = summary.querySelector(".summary-bottom").getBoundingClientRect();
        const page = document.scrollingElement;
        return page.scrollWidth <= innerWidth && page.scrollHeight <= innerHeight && bounds.bottom <= innerHeight;
      });
      assert.ok(roomForSummary, `Match summary must fit on the TV at ${width}×${height}`);
    }
    await host.setViewportSize({ width: 1920, height: 1080 });
    await phones[0].getByText("Tap one. It starts when everyone has voted.", { exact: true }).waitFor();
    // Each phone says the TV's score from its own side, with the winner's rounds first.
    await phones[0].getByRole("heading", { name: "You lost 2–0", exact: true }).waitFor();
    await phones[3].getByRole("heading", { name: "You won 2–0!", exact: true }).waitFor();
    await host.getByRole("button", { name: "Back to lobby" }).and(host.locator(":enabled")).waitFor();
    const completed = await host.evaluate(function readCompletedMatchACB() {
      return { id: window.roomModel.liveMatch.activeRoundId, seats: { ...window.roomModel.room.seats } };
    });
    await phones[0].getByRole("button", { name: "Rematch", exact: true }).click();
    await host.getByText("Vote on your phone. Waiting for Max, Bo and Kim…", { exact: true }).waitFor();
    await host.getByRole("timer", { name: /^Vote ends in/ }).waitFor();
    await phones[1].getByRole("button", { name: "New teams", exact: true }).click();
    await captureJoinScreen(host, "match-end-vote-tv");
    await captureJoinScreen(phones[1], "match-end-vote-phone");
    const departingPhone = phones[3];
    const departingUid = await departingPhone.evaluate(function uidACB() { return window.roomModel.user.uid; });
    await leavePlayer({ phone: departingPhone, uid: departingUid }, new URL(invite, baseUrl).href, code);
    // The last vote is in, but the rematch waits for the open seat.
    await phones[2].getByRole("button", { name: "Rematch", exact: true }).click();
    await host.getByText("Waiting for 1 more player on Team B. Join with code " + code + ".", { exact: true }).waitFor();
    await phones[0].getByText(/Waiting for 1 more player on Team B…$/).waitFor();
    assert.equal(await host.evaluate(() => window.roomModel.liveMatch.phase), "results");
    assert.equal(await phones[0].getByRole("button", { name: "Dash" }).count(), 0);
    // The filled seat starts the rematch by itself. Nobody touches the TV.
    const fillSeat = { click() { return joinTeam(departingPhone, baseUrl, invite, PLAYERS[3]); } };
    await openTestBallot(host, phones, fillSeat, 0.99);
    await rotateController(departingPhone, PLAYERS[3]);
    const winner = await voteInRematch(host, phones, "Double Snake");
    await host.getByText(new RegExp("^" + winner + " won the vote")).first().waitFor();
    await Promise.all(phones.map(function winnerCB(phone) {
      return phone.getByRole("heading", { name: winner, exact: true }).waitFor();
    }));
    assert.equal(await host.evaluate(() => window.roomModel.votedRound.number), 1);
    await Promise.all([host, ...phones].map(function countdownCB(page) {
      return page.locator(".countdown").getByText("1", { exact: true }).waitFor();
    }));
    await host.waitForFunction(() => window.roomModel.liveMatch?.phase === "playing");
    await roundLabel(host, 1).waitFor();
    await host.getByRole("heading", { name: winner, exact: true }).waitFor();
    await expectScore(host, 0, 0);
    const replay = await host.evaluate(function readRematchACB(id) {
      return {
        seats: { ...window.roomModel.room.seats },
        attempts: Object.values(window.roomModel.liveMatch.rounds).filter(round => round.rematchOf === id).length,
      };
    }, completed.id);
    assert.deepEqual(replay, { seats: completed.seats, attempts: 1 });
    // The TV board has no "Back to lobby" link during play (#137), so the host goes there by address.
    await host.goto(new URL("/tv", host.url()).href);
  });

  await checkOrchardRound(host, phones, baseUrl);
  await step("Play a Wraparound crossing with two phones in the same room", async function wraparoundACB() {
    await host.goto(new URL("/tv/game?mode=wraparound", baseUrl).href);
    await host.getByRole("heading", { name: "Wraparound", exact: true }).waitFor();
    await openTestBallot(host, phones, host.getByRole("button", { name: "Start round" }), 0.99);
    await voteForMode(phones, "Wraparound");
    await host.getByText("Wraparound starts in a moment…", { exact: true }).waitFor();
    await host.getByRole("img", { name: /Team A has/ }).waitFor();
    await phones[0].getByText("Wraparound", { exact: true }).and(phones[0].locator(":visible")).waitFor();
    await host.evaluate(async function observeSeamACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      window.wraparoundCrossed = function wrappedACB() {
        const [head, neck] = demoModel.round.a.body;
        return head.y === demoModel.mode.rows - 1 && neck.y === 0;
      };
      window.readHead = function headACB() {
        return { tick: demoModel.ticks, head: { ...demoModel.round.a.body[0] } };
      };
    });
    try {
      // One stick alone never moves the snake. It starts once the teammate pushes the same way.
      await holdStick(phones[0], "up");
      await host.waitForFunction(() => window.roomModel.steering[0] === "up");
      const before = await host.evaluate(() => window.readHead());
      await host.waitForFunction(tick => window.readHead().tick > tick, before.tick);
      assert.deepEqual(await host.evaluate(() => window.readHead().head), before.head);
      await holdStick(phones[1], "up");
      await host.waitForFunction(function wrappedACB() { return window.wraparoundCrossed(); });
    } finally {
      await Promise.all(phones.slice(0, 2).map(phone => phone.mouse.up()));
    }
    // The TV board has no "Back to lobby" link during play (#137), so the host goes there by address.
    await host.goto(new URL("/tv", host.url()).href);
  });
  await closeRoom(host);
  console.log(`Room ${code} passed. Team B won 0–2, both TV reloads kept the room, and a fresh match started at 0–0.`);
}

// A rematch opens a fresh vote (#648). Waiting picks nothing, and the mode with two of the four votes wins.
async function voteInRematch(host, phones, lastPlayed) {
  const labels = await host.evaluate(() => window.roomModel.voteDisplay.choices.map(choice => choice.label));
  assert.equal(new Set(labels).size, 3);
  assert.ok(!labels.includes(lastPlayed), "The rematch vote leaves out " + lastPlayed);
  for (const screen of [host, ...phones]) {
    await ballotCards(screen).nth(2).waitFor();
    assert.deepEqual(await ballotNames(screen), labels);
  }
  await captureJoinScreen(host, "rematch-vote-tv");
  await captureJoinScreen(phones[0], "rematch-vote-phone");
  await delay(2_500);
  assert.equal(await host.evaluate(() => window.roomModel.liveMatch.phase), "voting", "Nothing starts without votes");
  const picks = [labels[1], labels[1], labels[0], labels[2]];
  await Promise.all(phones.map(function pickCB(phone, index) {
    return modeBallot(phone).getByRole("button", { name: picks[index], exact: true }).click();
  }));
  return labels[1];
}

async function checkOrchardRound(host, phones, baseUrl, checkFeedback) {
  await step("Open Orchard Sprint and check that its vote launches the apple race", async function orchardVoteACB() {
    await readPhoneInvite(host);
    await host.goto(new URL("/tv/game?mode=orchard-sprint", baseUrl).href);
    await host.getByRole("heading", { name: "Orchard Sprint", exact: true }).waitFor();
    await openTestBallot(host, phones, host.getByRole("button", { name: "Start round" }));
    await host.getByRole("heading", { name: "Pick the next mode", exact: true }).waitFor();
    await voteForMode(phones, "Orchard Sprint");
    await host.getByText(/^Orchard Sprint won the vote/).waitFor();
    await host.getByText("Orchard Sprint starts in a moment…", { exact: true }).waitFor();
    await host.getByText("0 of 5 apples", { exact: true }).first().waitFor();
    await phones[0].getByText("Orchard Sprint", { exact: true }).and(phones[0].locator(":visible")).waitFor();
    await checkFeedback?.(host, phones);
    // The TV board has no "Back to lobby" link during play (#137), so the host goes there by address.
    await host.goto(new URL("/tv", host.url()).href);
  });
}

async function readPhoneInvite(host) {
  // The QR code is a canvas, so its label names the room (#632).
  const qrCode = host.getByRole("img", { name: /^QR code that opens the join screen for room / });
  await qrCode.waitFor({ state: "attached" });
  const code = (await qrCode.getAttribute("aria-label")).split(" ").at(-1);
  assert.ok(validRoomCode(code), "The TV QR code has a room code");
  return "/play/join?code=" + code;
}

async function closeRoom(host) {
  await step("Close the test room", async function closeRoomACB() {
    await host.getByRole("button", { name: "Close room" }).click();
    await host.getByRole("dialog", { name: "Close this room?" }).getByRole("button", { name: "Close room" }).click();
    await host.getByRole("button", { name: "Create room" }).waitFor();
  });
}

function playerStep(player, description, runACB) {
  const elapsed = ((performance.now() - player.startedAt) / 1000).toFixed(1);
  return step(`[${elapsed}s] ${player.name} (Team ${player.team}) · ${description}`, runACB);
}

async function runForPhones(players, descriptionCB, runACB) {
  // Let every in-flight action settle before cleanup moves any phone off its controller.
  const results = await Promise.allSettled(players.map(function runPlayerCB(player, index) {
    return playerStep(player, descriptionCB(index), function actACB() { return runACB(player.phone, index); });
  }));
  const errors = results.filter(function failedCB(result) { return result.status === "rejected"; });
  if (errors.length) throw new AggregateError(errors.map(function reasonCB(result) { return result.reason; }), "Phone actions failed.");
}

async function releaseStick(phone) {
  await phone.mouse.up();
  await phone.getByRole("group", { name: "Joystick: idle" }).waitFor();
}

function holdSticks(players, directions) {
  return runForPhones(players, function directionCB(index) { return `Hold ${directions[index]}`; },
    function holdACB(phone, index) { return holdStick(phone, directions[index]); });
}

function releaseSticks(players) {
  return runForPhones(players, function releaseCB() { return "Release to idle"; }, releaseStick);
}

async function playOnPhones(players, signal) {
  const [ada, max, bo, kim] = players;
  const first = [ada, bo];
  const second = [max, kim];
  const upOnly = ["up", null, "up", null];
  const idle = [null, null, null, null];

  // Both snakes start sideways. Apply up first and release down first so the only
  // possible solo input is up, even if Firebase delivers the two inputs on different ticks.
  signal.throwIfAborted();
  await holdSticks(first, ["up", "up"]);
  await waitForRoomSticks(max.phone, upOnly);
  signal.throwIfAborted();
  await holdSticks(second, ["down", "down"]);
  await waitForRoomSticks(ada.phone, ["up", "down", "up", "down"]);
  await delay(1_500, undefined, { signal });
  await releaseSticks(second);
  await waitForRoomSticks(ada.phone, upOnly);
  await releaseSticks(first);
  await waitForRoomSticks(max.phone, idle);

  signal.throwIfAborted();
  const matching = ["right", "right", "left", "left"];
  await holdSticks(players, matching);
  await waitForRoomSticks(ada.phone, matching);
  // Pulse the matching directions so the snakes stop before reaching one another.
  await delay(500, undefined, { signal });
  await releaseSticks(players);
  await waitForRoomSticks(ada.phone, idle);

  signal.throwIfAborted();
  const labels = Object.keys(ACTIONS);
  await runForPhones(players, function actionCB(index) { return `Tap ${labels[index % labels.length]}`; }, async function tapACB(phone, index) {
    const label = labels[index % labels.length];
    await phone.getByRole("button", { name: label, exact: true }).tap();
    // Read the action on the next phone. Its snapshot only holds writes the server accepted,
    // while the tapping phone also shows its own writes before the server answers.
    const observer = players[(index + 1) % players.length].phone;
    await observer.waitForFunction(function buttonArrivedACB({ uid, button }) {
      return window.roomModel.room?.inputs?.[uid]?.button === button;
    }, { uid: players[index].uid, button: ACTIONS[label] });
  });
}

async function confirmRoundStayedActive(ask) {
  // The phones cannot see the TV's round, so the operator confirms it did not end during the taps.
  const answer = await ask("Was the round still running on the TV after the four action taps? Type y and press Enter, or n if it ended: ");
  if (answer.trim().toLowerCase() !== "y") {
    throw new Error("The operator reported that the round ended before the action taps finished.");
  }
}

async function confirmPhoneAccount(phone, uid) {
  await phone.waitForFunction(function checkedACB() { return window.myModel?.authChecked === true; });
  const currentUid = await phone.evaluate(function accountACB() { return window.roomModel.user?.uid; });
  assert.equal(currentUid, uid, "The original test account must be signed in to release its seat.");
}

async function leavePlayer({ phone, uid }, inviteUrl, code) {
  await phone.mouse.up();
  const leave = phone.getByRole("button", { name: "Leave room" });
  await confirmPhoneAccount(phone, uid);
  if (!(await leave.isVisible())) {
    // A reload can hide the controller while Firebase still holds the seat.
    await phone.goto(inviteUrl);
    await confirmPhoneAccount(phone, uid);
    await phone.getByRole("button", { name: "Join room", exact: true }).tap();
    const error = phone.getByRole("alert");
    await leave.or(error).first().waitFor();
    if (!(await leave.isVisible())) {
      const reason = await error.innerText();
      // The server checks existing membership before rejecting a full or reserved room.
      if (reason.startsWith(`No room with code ${code}.`) || reason.startsWith("This room is full.")
        || reason.startsWith("The host is testing this room.")) return;
      throw new Error(`Could not confirm the test seat was released. ${reason}`);
    }
  }
  await leave.tap();
  await expectRoomResult(phone, phone.getByRole("link", { name: "Join a room", exact: true }));
}

async function saveFailure(players) {
  const recorded = players.filter(function tracedCB(player) { return player.tracing; });
  if (!recorded.length) return;
  const folder = await mkdtemp(join(tmpdir(), "pushpull-room-"));
  console.error(`Failure screenshots and traces: ${folder}`);
  await Promise.all(recorded.map(async function savePlayerCB({ name, phone }) {
    const results = await Promise.allSettled([
      phone.screenshot({ path: join(folder, `${name}.png`), timeout: 3_000 }),
      phone.context().tracing.stop({ path: join(folder, `${name}.zip`) }),
    ]);
    for (const result of results) {
      if (result.status === "rejected") console.error(`Could not save a diagnostic for ${name}: ${result.reason.message}`);
    }
  }));
}

async function signInPhones(browser, baseUrl, hosted, startedAt, ask) {
  const players = [];
  const usedAccounts = new Set();
  for (const seat of PLAYERS) {
    const phone = await openPhone(browser);
    const player = { ...seat, phone, startedAt, tracing: false };
    await playerStep(player, "Sign in", async function signInACB() {
      if (hosted) {
        await phone.goto(new URL("/play/join", baseUrl).href);
        await phone.bringToFront();
        await ask(`In the browser, sign in with the designated ${player.name} test account using Continue with Google, then press Enter. `);
        await makeSnakeIfAsked(phone);
        await expectRoomResult(phone, phone.getByRole("heading", { name: "Join a room" }));
      } else {
        await signInEmulator(phone, baseUrl, "/play/join", player.name);
      }
      const uid = await phone.evaluate(function accountACB() { return window.roomModel.user?.uid; });
      assert.ok(uid && !usedAccounts.has(uid), "Each seat needs its own signed-in test account.");
      usedAccounts.add(uid);
      player.uid = uid;
    });
    players.push(player);
  }
  return players;
}

async function playOperatorRoom(browser, baseUrl, { code, hosted, headed }, signal, ask) {
  const startedAt = performance.now();
  const invite = `/play/join?code=${code}`;
  const players = await signInPhones(browser, baseUrl, hosted, startedAt, ask);
  const attemptingJoin = [];
  let failure;
  try {
    for (const player of players) {
      signal.throwIfAborted();
      await player.phone.context().tracing.start({ screenshots: true, snapshots: true });
      player.tracing = true;
      attemptingJoin.push(player);
      await playerStep(player, `Join room ${code} and pick Team ${player.team}`,
        function joinACB() { return joinTeam(player.phone, baseUrl, invite, player); });
    }
    for (const player of players) {
      signal.throwIfAborted();
      await playerStep(player, "Open controller", async function openACB() {
        if (headed) {
          // The controller releases input on blur. Keep the four simulated phones independently focused.
          const session = await player.phone.context().newCDPSession(player.phone);
          await session.send("Emulation.setFocusEmulationEnabled", { enabled: true });
        }
        await rotateController(player.phone, player);
      });
    }
    const phones = players.map(function phoneCB(player) { return player.phone; });
    await Promise.all([
      ask(`Open the room vote on your TV for ${code}, then press Enter to send inputs. `),
      voteForMode(phones, "Double Snake"),
    ]);
    await phones[0].getByRole("group", { name: "Joystick: idle" }).and(phones[0].locator('[aria-disabled="false"]')).waitFor();
    await playOnPhones(players, signal);
    await confirmRoundStayedActive(ask);
    signal.throwIfAborted();
  } catch (error) {
    failure = error;
    await Promise.allSettled(attemptingJoin.map(function releaseCB({ phone }) { return phone.mouse.up(); }));
    await saveFailure(players).catch(function reportACB(diagnosticError) { console.error(diagnosticError.message); });
  }

  try {
    const inviteUrl = new URL(invite, baseUrl).href;
    await runForPhones(attemptingJoin, function leaveCB() { return "Release input and leave room"; },
      function leaveACB(phone, index) { return leavePlayer(attemptingJoin[index], inviteUrl, code); });
  } catch (error) {
    if (!failure) await saveFailure(players).catch(function reportACB(diagnosticError) { console.error(diagnosticError.message); });
    throw new AggregateError([failure, error].filter(Boolean), `Could not confirm that every test player left room ${code}.`);
  }
  if (failure) throw failure;
  signal.throwIfAborted();
  console.log(`Room ${code} completed the controller scenario. All four test seats were released.`);
}

async function checkSeatRestore(host, phones, baseUrl, startRound, capture) {
  const [first, second, third, fourth] = phones;
  const controllerUrl = new URL("/play/room-controller", baseUrl).href;
  const neutral = [null, null, null, null];
  const savedKey = "pushpull.playerRoom";
  const roster = () => host.evaluate(() => ({ ...window.roomModel.room.seats }));
  const phoneUid = phone => phone.evaluate(() => window.roomModel.user.uid);
  const remembered = phone => phone.evaluate(key => JSON.parse(sessionStorage.getItem(key)), savedKey);
  const waitForInput = phone => phone.waitForFunction(() => window.roomModel?.inputReady);

  await step("Reload a steering phone without changing its seat or replaying the old direction", async function reloadACB() {
    await startRound();
    const seats = await roster();
    const entry = await remembered(first);
    assert.equal(entry.uid, seats.s1);
    await holdStick(first, "right");
    await waitForRoomSticks(host, ["right", null, null, null]);
    await Promise.all([first.reload(), waitForRoomSticks(host, neutral)]);
    await waitForInput(first);
    assert.deepEqual(await roster(), seats);
    assert.deepEqual(await remembered(first), entry);
    await first.locator('.controller[data-team="a"]').waitFor();
    await first.getByRole("group", { name: "Joystick: idle" }).and(first.locator('[aria-disabled="false"]')).waitFor();
    await first.mouse.move(260, 145);
    await waitForRoomSticks(host, neutral);
    await first.mouse.up();
    await holdStick(first, "left");
    await waitForRoomSticks(host, ["left", null, null, null]);
    await first.mouse.up();
    await waitForRoomSticks(host, neutral);

    await Promise.all([holdStick(first, "up"), holdStick(second, "up")]);
    await waitForWallRespawn(host, "a");
    await finishLengthRound(host, "b");
    await host.getByRole("heading", { name: "Team B wins round 1", exact: true }).waitFor();
    await Promise.all([first.mouse.up(), second.mouse.up()]);
    // Leave the scoreboard so its automatic next vote doesn't run during the recovery checks.
    await host.goto(new URL("/tv", baseUrl).href);
    await readPhoneInvite(host);
    assert.deepEqual(await roster(), seats);
  });

  await step("Retry a phone restore after its Firebase connection was unavailable", async function retryACB() {
    const entry = await remembered(second);
    const seats = await roster();
    let blocked = true;
    function databaseTrafficCB(url) { return url.hostname === "127.0.0.1" && url.port === "9000"; }
    await second.route(databaseTrafficCB, route => blocked ? route.abort() : route.continue());
    await second.routeWebSocket(databaseTrafficCB, socket => {
      if (blocked) return socket.close();
      socket.connectToServer();
    });
    await second.reload();
    await second.getByRole("heading", { name: "Finding your seat…" }).waitFor();
    await capture(second, "seat-restoring");
    await second.getByRole("heading", { name: "Couldn't get your seat back" }).waitFor();
    await capture(second, "seat-retry");
    assert.deepEqual(await remembered(second), entry);
    blocked = false;
    await second.waitForFunction(() => window.roomModel?.connected);
    await second.getByRole("button", { name: "Try again", exact: true }).tap();
    await waitForInput(second);
    assert.deepEqual(await roster(), seats);
  });

  await step("Removal and explicit leave prevent silent re-entry", async function staleSeatACB() {
    const uid = await phoneUid(fourth);
    await fourth.goto(baseUrl);
    await host.evaluate(uid => window.roomModel.removeGuest(uid), uid);
    await host.waitForFunction(uid => !window.roomModel.room?.players?.[uid], uid);
    await fourth.goto(controllerUrl);
    await fourth.getByRole("heading", { name: "Seat no longer available" }).waitFor();
    await capture(fourth, "seat-removed");
    assert.equal(await remembered(fourth), null);

    const leavingUid = await phoneUid(second);
    await second.getByRole("button", { name: "Leave room", exact: true }).tap();
    await host.waitForFunction(uid => !window.roomModel.room?.players?.[uid], leavingUid);
    await second.reload();
    await second.getByRole("heading", { name: "Controller unavailable" }).waitFor();
    assert.equal(await remembered(second), null);
    assert.equal(Object.keys(await roster()).length, 2);
  });

  await step("A different signed-in account cannot use the saved seat", async function accountACB() {
    const entry = await remembered(first);
    await first.goto(new URL("/profile", baseUrl).href);
    await first.getByRole("button", { name: "Sign out", exact: true }).tap();
    await first.waitForFunction(() => !window.myModel.user);
    await signInEmulator(first, baseUrl, "/play/join", "Other player");
    const otherUid = await phoneUid(first);
    assert.notEqual(otherUid, entry.uid);
    // Simulate older tab state left behind by an account switch while this page was closed.
    await first.evaluate(({ key, entry }) => sessionStorage.setItem(key, JSON.stringify(entry)), { key: savedKey, entry });
    await first.goto(controllerUrl);
    await first.getByRole("heading", { name: "Different account" }).waitFor();
    assert.equal(await remembered(first), null);
    assert.deepEqual(Object.values(await roster()).sort(), [entry.uid, await phoneUid(third)].sort());
  });

  await third.goto(baseUrl);
  return third;
}

async function playModeRoom(browser, baseUrl, mode, seed, seatRestore = false) {
  const host = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const sessions = [{ name: "TV", phone: host }];
  const phones = [];
  host.setDefaultTimeout(MODE_INTRO_MS + 10_000);
  console.log(`Mode: ${mode.label} (${mode.id}) · seed: ${seed}`);

  function captureModeACB(page, name) { return captureJoinScreen(page, mode.id + "-" + name); }

  async function trace(session) {
    await session.phone.context().tracing.start({ screenshots: true, snapshots: true });
    session.tracing = true;
  }

  try {
    await trace(sessions[0]);
    // The test TV uses a repeatable random sequence. Account IDs and room codes still use crypto.
    await host.addInitScript(function seedTVACB(value) {
      if (!["/tv", "/tv/game"].includes(location.pathname)) return;
      Math.random = function nextRandomACB() {
        value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
        return value / 2 ** 32;
      };
    }, seed);

    await step("Create an emulator room", async function createModeRoomACB() {
      await signInEmulator(host, baseUrl, "/tv", "Host");
      await host.goto(new URL("/tv", baseUrl).href);
      await host.getByRole("button", { name: "Create room" }).click();
      await readPhoneInvite(host);
    });
    const invite = await readPhoneInvite(host);
    for (const player of PLAYERS) {
      await step(`Seat ${player.name} on Team ${player.team}`, async function seatACB() {
        const phone = await openPhone(browser);
        const session = { name: player.name, phone };
        sessions.push(session);
        phones.push(phone);
        await trace(session);
        await signInEmulator(phone, baseUrl, "/play/join", player.name);
        await joinTeam(phone, baseUrl, invite, player, player === PLAYERS[2]);
        if (phones.length === 2) {
          await captureModeACB(phone, "full-team-portrait");
          const other = phone.getByRole("button", { name: "Team B", exact: true });
          await other.tap();
          await phone.getByRole("button", { name: "Team B", exact: true, pressed: true }).waitFor();
          await phone.getByRole("button", { name: "Team A", exact: true }).tap();
          await phone.getByRole("button", { name: "Team A", exact: true, pressed: true }).waitFor();
          await phone.context().setOffline(true);
          try {
            await phone.getByRole("heading", { name: "Reconnecting…" }).waitFor();
          } finally {
            await phone.context().setOffline(false);
          }
          await phone.waitForFunction(() => window.roomModel.inputReady && window.roomModel.side === "a");
        }
        await rotateController(phone, player);
      });
    }

    if (mode.id === CLOSING_WALLS) {
      await step("Select a rainy city in the TV lobby", async function chooseRainACB() {
        await host.route("https://geocoding-api.open-meteo.com/**", route => route.fulfill({
          json: { results: [{ id: 2673730, name: "Stockholm", feature_code: "PPLC", country: "Sweden", latitude: 59, longitude: 18 }] },
        }));
        await host.route("https://api.open-meteo.com/**", route => route.fulfill({
          json: { current: { wind_speed_10m: 8, wind_direction_10m: 90, precipitation: 1, is_day: 0 } },
        }));
        await host.getByRole("button", { name: /^Weather: / }).click();
        await host.getByLabel("City", { exact: true }).fill("Stockholm");
        await host.getByRole("button", { name: "Check weather" }).click();
        await host.waitForFunction(() => window.myModel.chosenWeatherState.data?.city?.name === "Stockholm");
        await host.getByRole("button", { name: "Done" }).click();
      });
    }

    async function startRound(initial = mode) {
      // Keep the forecast selected in the lobby in the same page that opens the vote.
      const fromWeatherLobby = initial.id === CLOSING_WALLS;
      if (!fromWeatherLobby) {
        await host.goto(new URL("/tv/game?mode=" + initial.id, baseUrl).href);
        await host.getByRole("heading", { name: initial.label, exact: true }).waitFor();
      }
      const start = host.getByRole("button", { name: fromWeatherLobby ? "Start match" : "Start round", exact: true });
      const sequences = {
        [ORCHARD_SPRINT]: [DOUBLE_SNAKE, ORCHARD_SPRINT, ORCHARD_SPRINT],
        [SWITCHEROO]: [SWITCHEROO, SWITCHEROO, DOUBLE_SNAKE],
      };
      await scheduleTestRounds(host, sequences[mode.id] ?? [initial.id]);
      if (initial.id === ORCHARD_SPRINT_CRATES) await openTestBallot(host, phones, start);
      else await start.click();
      await modeBallot(phones[0]).waitFor();
      await captureModeACB(phones[0], "vote-landscape");
      await voteForMode(phones, initial.label);
      await phones[0].getByText("You're set.", { exact: true }).waitFor();
      assert.equal(await phones[0].locator(".controller-action").count(), 0);
      await captureModeACB(phones[0], "intro-landscape");
      await roundLabel(host, 1).waitFor();
      await phones[0].locator(".controller-action:enabled").first().waitFor();
      await captureModeACB(phones[0], "playing-landscape");
    }

    let awayPhone;
    if (seatRestore) {
      awayPhone = await checkSeatRestore(host, phones, baseUrl, startRound, captureModeACB);
    } else {
      await modeScenarios.get(mode.id)({
        host, phones, step, holdStick, waitForRoomSticks, expectScore, startRound, voteForMode, openTestBallot, capture: captureModeACB,
      });
    }
    await host.goto(new URL("/tv", baseUrl).href);
    await closeRoom(host);
    if (awayPhone) {
      await awayPhone.goto(new URL("/play/room-controller", baseUrl).href);
      await awayPhone.getByRole("heading", { name: "Room closed", exact: true }).waitFor();
      assert.equal(await awayPhone.evaluate(() => sessionStorage.getItem("pushpull.playerRoom")), null);
    }
  } catch (error) {
    console.error(`Failed mode: ${mode.id} · seed: ${seed} · step: ${error.message}`);
    if (error.cause) console.error(error.cause.message);
    await saveFailure(sessions).catch(function reportACB(cause) { console.error(cause.message); });
    await host.evaluate(async function closeAfterFailureACB() {
      if (window.roomModel?.role === "host") await window.roomModel.departRoom();
    }).catch(function cleanupACB(cause) { console.error(cause.message); });
    throw error;
  } finally {
    await Promise.allSettled(sessions.map(function closeACB(session) { return session.phone.context().close(); }));
  }
}

async function checkEmulators() {
  const hub = process.env.FIREBASE_EMULATOR_HUB || "127.0.0.1:4400";
  const response = await fetch(`http://${hub}/emulators`, { signal: AbortSignal.timeout(3000) });
  assert.equal(response.ok, true);
  const { auth, database } = await response.json();
  assert.equal(auth?.port, 9099, "Start the Firebase Auth emulator on port 9099");
  assert.equal(database?.port, 9000, "Start the Realtime Database emulator on port 9000");
}

async function startEmulatorSite() {
  await step("Check that the local Firebase emulators are running", checkEmulators);
  process.env.VITE_USE_FIREBASE_EMULATORS = "true";
  // Vite's standalone server exits on SIGTERM or stdin EOF. Keep it serving while phones leave.
  const vite = await createServer({
    envDir: false,
    server: { middlewareMode: true, ws: false },
  });
  const server = createHttpServer(vite.middlewares);
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
  } catch (error) {
    await vite.close();
    throw error;
  }
  return {
    url: `http://127.0.0.1:${server.address().port}/`,
    async close() {
      server.close();
      await vite.close();
    },
  };
}

async function main() {
  const { values } = parseArgs({ options: {
    room: { type: "string" },
    mode: { type: "string" },
    seed: { type: "string" },
    "list-modes": { type: "boolean" },
    "include-pilots": { type: "boolean" },
    "input-timing": { type: "boolean" },
    "action-feedback": { type: "boolean" },
    "direction-buttons": { type: "boolean" },
    "pause-resume": { type: "boolean" },
    "seat-restore": { type: "boolean" },
    "tied-vote": { type: "boolean" },
    "team-choice": { type: "boolean" },
    "preview-url": { type: "string" },
    headed: { type: "boolean" },
    help: { type: "boolean", short: "h" },
  } });
  if (values.help) {
    console.log(USAGE);
    return;
  }
  const code = values.room === undefined ? null : normalizeRoomCode(values.room);
  if (code !== null && !validRoomCode(code)) throw new Error("Enter a valid four-character room code with --room.");
  const hosted = values["preview-url"] !== undefined;
  assert.ok(!values["seat-restore"] || (!code && !hosted && !values.mode && !values["input-timing"] && !values["action-feedback"]),
    "--seat-restore starts its own emulator room.");
  assert.ok(!values["input-timing"] || (!code && !hosted), "--input-timing starts its own emulator room.");
  assert.ok(!values["action-feedback"] || (!code && !hosted && !values["input-timing"]),
    "--action-feedback starts its own emulator room.");
  assert.ok(!values["direction-buttons"] || (!code && !hosted && !values.mode
    && !values["seat-restore"] && !values["input-timing"] && !values["action-feedback"]),
  "--direction-buttons starts its own emulator room.");
  assert.ok(!values["pause-resume"] || (!code && !hosted && !values.mode
    && !values["seat-restore"] && !values["input-timing"] && !values["action-feedback"] && !values["direction-buttons"]),
  "--pause-resume starts its own emulator room.");
  assert.ok(!values["tied-vote"] || (!code && !hosted && !values.mode
    && !values["seat-restore"] && !values["input-timing"] && !values["action-feedback"]
    && !values["direction-buttons"] && !values["pause-resume"]),
  "--tied-vote starts its own emulator room.");
  assert.ok(!values["team-choice"] || (!code && !hosted && !values.mode
    && !values["seat-restore"] && !values["input-timing"] && !values["action-feedback"]
    && !values["direction-buttons"] && !values["pause-resume"] && !values["tied-vote"]),
  "--team-choice starts its own emulator room.");
  let previewUrl;
  if (hosted) {
    assert.ok(code, "--preview-url requires --room.");
    const url = new URL(values["preview-url"]);
    assert.ok(url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash,
      "Use the HTTPS preview URL without credentials, query parameters, or a hash route.");
    previewUrl = url.href;
  }
  const specificMode = values.mode !== undefined && values.mode !== "all";
  const modes = listRoundModes({ includePilots: values["include-pilots"] || specificMode });
  if (values["list-modes"]) {
    for (const mode of modes) {
      console.log(`${mode.id} · ${mode.label}${modeScenarios.has(mode.id) ? "" : " · missing scenario"}`);
    }
    return;
  }
  assert.ok(!values.mode || (!code && !hosted && !values["input-timing"]), "--mode starts its own emulator room.");
  assert.ok(values.seed === undefined || values.mode, "--seed requires --mode.");
  const seed = Number(values.seed ?? 42);
  assert.ok(/^\d+$/.test(values.seed ?? "42") && seed <= 0xffffffff, "Use a seed between 0 and 4294967295.");
  const selected = values.mode === "all" ? modes : modes.filter(mode => mode.id === values.mode);
  if (values.mode !== undefined) assert.ok(selected.length, "Unknown mode. Use --list-modes.");
  const missing = selected.filter(mode => !modeScenarios.has(mode.id));
  for (const mode of missing) console.error(`Missing scenario: ${mode.label} (${mode.id})`);
  if (missing.length === selected.length && values.mode !== undefined) {
    process.exitCode = 1;
    return;
  }
  const headed = hosted || values.headed;
  const server = hosted ? null : await startEmulatorSite();
  const baseUrl = previewUrl ?? server.url;
  try {
    if (!code) {
      const browser = await chromium.launch({ headless: !headed });
      try {
        if (values["seat-restore"]) {
          await playModeRoom(browser, baseUrl, modes.find(mode => mode.id === DOUBLE_SNAKE), seed, true);
        } else if (values.mode !== undefined) {
          const failures = [];
          for (const mode of selected) {
            if (!modeScenarios.has(mode.id)) continue;
            try {
              await playModeRoom(browser, baseUrl, mode, seed);
            } catch (error) {
              failures.push(error);
            }
          }
          if (failures.length) throw new AggregateError(failures, "Mode regression failures");
          if (missing.length) process.exitCode = 1;
        } else {
          await playRoom(browser, baseUrl, values);
        }
      } finally {
        await browser.close();
      }
    } else {
      await runOperatorBrowser(baseUrl, { code, hosted, headed });
    }
  } finally {
    await server?.close();
  }
}

async function runOperatorBrowser(baseUrl, options) {
  const interrupt = new AbortController();
  function stopACB() { interrupt.abort(new Error("Room playtest interrupted.")); }
  const input = createInterface({ input: process.stdin, output: process.stdout });
  input.on("SIGINT", stopACB);
  input.on("close", stopACB);
  process.on("SIGINT", stopACB);
  process.on("SIGTERM", stopACB);
  process.on("SIGBREAK", stopACB);
  let browser;
  try {
    browser = await chromium.launch({
      channel: options.hosted ? "chrome" : undefined,
      headless: !options.headed,
      handleSIGINT: false,
      handleSIGTERM: false,
    });
    async function ask(question) {
      try {
        return await input.question(question, { signal: interrupt.signal });
      } finally {
        interrupt.signal.throwIfAborted();
      }
    }
    await playOperatorRoom(browser, baseUrl, options, interrupt.signal, ask);
  } finally {
    process.off("SIGINT", stopACB);
    process.off("SIGTERM", stopACB);
    process.off("SIGBREAK", stopACB);
    input.close();
    await browser?.close();
  }
}

try {
  await main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
