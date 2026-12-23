// Browser smoke test: follow the public entry links and start a local Double Snake round.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { finishLengthRound, waitForWallRespawn } from "./modeScenarios/wallRespawnChecks.mjs";

// Apples and crates are placed with Math.random when a round starts. Fixing it before
// "Start round" gives the same board on every run, with the apple in the bottom-right
// corner, away from the paths the keyboard checks steer along (#499).
async function fixBoard(page) {
  await page.evaluate(function fixRandomACB() {
    Math.random = function sameNumberACB() { return 0.99; };
  });
}

// The winner screen has no button: the next round starts by itself after ten seconds (#635).
async function waitForNextRound(page) {
  assert.equal(await page.getByRole("button", { name: "Play another round" }).count(), 0);
  await page.getByText("Round 2", { exact: true }).waitFor({ timeout: 15_000 });
}

async function checkClosingWalls(page, baseUrl) {
  console.log("Checking Closing Walls warning, contraction and keyboard replay");
  await page.goto(new URL("/demo?mode=closing-walls", baseUrl).href);
  assert.equal(await page.getByRole("combobox", { name: "Game mode" }).inputValue(), "closing-walls");
  await fixBoard(page);
  await page.getByRole("button", { name: "Start round", exact: true }).click();
  await page.getByText(/^Walls close in/).waitFor();
  await page.evaluate(async function watchAreaACB() {
    const { demoModel } = await import("/src/model/DemoModel.js");
    window.testWallInset = function insetACB() { return demoModel.round?.safeArea.left; };
  });
  await page.waitForFunction(function narrowedACB() { return window.testWallInset() === 1; });
  try {
    await page.keyboard.down("w");
    await page.keyboard.down("t");
    await waitForWallRespawn(page, "a");
    await finishLengthRound(page, "b");
    await page.getByRole("heading", { name: "Team B wins round 1", exact: true }).waitFor();
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("t");
  }
  await waitForNextRound(page);
  await page.waitForFunction(function resetACB() { return window.testWallInset() === 0; });
}

async function openFromHome(page, baseUrl, path, linkName) {
  console.log(`Checking ${path}`);
  await page.goto(baseUrl);
  await page.getByRole("link", { name: linkName }).click();
  await page.waitForURL(new URL(path, baseUrl).href);
}

async function checkKeyboardWraparound(page, baseUrl) {
  console.log("Checking /demo?mode=wraparound and replay");
  await page.goto(new URL("/demo?mode=wraparound", baseUrl).href);
  assert.equal(await page.getByRole("combobox", { name: "Game mode" }).inputValue(), "wraparound");
  await fixBoard(page);
  await page.getByRole("button", { name: "Start round", exact: true }).click();
  await page.getByText("Round 1", { exact: true }).waitFor();
  await page.evaluate(async function observeSeamACB() {
    const { demoModel } = await import("/src/model/DemoModel.js");
    window.wraparoundCrossed = function wrappedACB() {
      const [head, neck] = demoModel.round.a.body;
      return head.y === demoModel.mode.rows - 1 && neck.y === 0;
    };
  });
  await page.keyboard.down("w");
  await page.keyboard.down("t");
  try {
    await page.waitForFunction(function wrappedACB() { return window.wraparoundCrossed(); });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("t");
  }
  // Reversing over the same seam keeps the snake on the far edge. End by timeout to check replay.
  await page.keyboard.down("s");
  await page.keyboard.down("g");
  await page.evaluate(async function checkReverseAndFinishACB() {
    const { demoModel } = await import("/src/model/DemoModel.js");
    demoModel.tick();
    if (!window.wraparoundCrossed() || !demoModel.playing) throw new Error("A wrapped reverse moved or crashed.");
    demoModel.tick(demoModel.deadline);
    // Equal snakes draw on timeout. A snake that ate an apple wins, and no tie-break appears.
    if (demoModel.round.outcome !== "tie") {
      throw new Error("Wraparound round ended with a winner, so there is no tie-break to accept.");
    }
  });
  await page.keyboard.up("s");
  await page.keyboard.up("g");
  await page.getByRole("button", { name: "Continue with a draw", exact: true }).click();
  await page.getByRole("heading", { name: "Round 1 is a draw", exact: true }).waitFor();
  await waitForNextRound(page);
}

async function checkHome(page, baseUrl) {
  console.log("Checking device choices and game previews");
  await page.goto(baseUrl);
  await page.getByRole("heading", { level: 1, name: "PUSH/PULL" }).waitFor();
  assert.equal(await page.locator('a[href="/room"], a[href="/demo"], a[href="/components"]').count(), 0);
  await page.setViewportSize({ width: 360, height: 640 });
  assert.equal(await page.evaluate(function pageWidthACB() { return document.documentElement.scrollWidth; }), 360);

  await page.getByRole("button", { name: "Explore 7 game modes" }).click();
  const preview = page.getByRole("dialog");
  const next = preview.getByRole("button", { name: /Next/ });
  await preview.getByRole("button", { name: /Previous/ }).click();
  await preview.getByText("Mode 7 of 7").waitFor();
  await next.press("Enter");
  await preview.getByRole("heading", { name: "Double Snake" }).waitFor();
  await preview.getByRole("img", { name: /Eat apples to grow/ }).waitFor();
  assert.equal(await preview.locator(".score-bar, video, img").count(), 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const modes = new Set();
  for (let index = 0; index < 7; index++) {
    await preview.getByText("Mode " + (index + 1) + " of 7").waitFor();
    modes.add(await preview.getByRole("heading").innerText());
    await next.click();
  }
  assert.equal(modes.size, 7);
  await preview.getByRole("combobox").selectOption("hot-apple");
  await preview.getByRole("heading", { name: "Hot Apple" }).waitFor();
  await page.setViewportSize({ width: 1280, height: 720 });
  const menu = preview.getByRole("navigation", { name: "Game modes" });
  assert.equal(await menu.getByRole("button").count(), 7);
  await menu.getByRole("button", { name: "Wraparound" }).click();
  await menu.getByRole("button", { name: "Wraparound", pressed: true }).waitFor();
  await page.keyboard.press("ArrowRight");
  await preview.getByRole("heading", { name: "Checkpoint Chase" }).waitFor();
  await page.keyboard.press("ArrowLeft");
  await preview.getByRole("heading", { name: "Wraparound" }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "How to play" }).click();
  await preview.getByRole("heading", { name: "How to play" }).waitFor();
  await preview.getByRole("button", { name: /Explore the modes/ }).click();
  await page.keyboard.press("ArrowLeft");
  await preview.getByRole("heading", { name: "Switcheroo" }).waitFor();
  await preview.getByRole("button", { name: /Close/ }).click();
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await openFromHome(page, baseUrl, "/tv", /^Host on TV$/);
  // Signed out, the lobby is the setup card with sign-in as its first step (#632).
  await page.getByRole("heading", { level: 1, name: "Host a match on this screen" }).waitFor();
  await page.getByRole("button", { name: "Continue with Google", exact: true }).waitFor();
  // Signed out, the join address shows the sign-in screen first (#638).
  await openFromHome(page, baseUrl, "/play/join", /^Join on phone$/);
  await page.getByRole("heading", { level: 1, name: "Sign in to play" }).waitFor();
  await page.getByRole("button", { name: "Continue with Google", exact: true }).waitFor();
  console.log("Checking that an old sign-in link keeps its room code");
  await page.goto(new URL("/play/login?code=K7M4", baseUrl).href);
  await page.waitForURL(new URL("/play/join?code=K7M4", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Sign in to join room K7M4" }).waitFor();
}

// The Game modes dialog on Home plays the same clips as Browse modes (#706).
async function checkHomeAbilities(page, baseUrl) {
  console.log("Checking the ability examples in the Game modes dialog on Home");
  await page.setViewportSize({ width: 1366, height: 635 });
  await page.goto(baseUrl);
  const explore = page.getByRole("button", { name: "Explore 7 game modes" });
  await explore.click();
  const dialog = page.getByRole("dialog");
  const overview = dialog.getByRole("button", { name: /^Overview/, pressed: true });
  const hook = dialog.getByRole("button", { name: /^Hook/ });
  for (let index = 0; index < 7; index++) {
    await dialog.getByText("Mode " + (index + 1) + " of 7").waitFor();
    const name = await dialog.getByRole("heading").innerText();
    const clips = dialog.getByRole("list", { name: "How to play " + name }).getByRole("button");
    assert.equal(await clips.count(), 3, name + " shows Overview and two abilities");
    assert.match(await clips.nth(1).innerText(), /Dash/);
    assert.match(await clips.nth(2).innerText(), name === "Checkpoint Chase" ? /Reach/ : /Hook/);
    // Another mode starts again on Overview, whichever clip was playing.
    await overview.waitFor();
    await clips.nth(2).click();
    await dialog.getByRole("button", { name: /Next/ }).click();
  }

  // While paused, the bar of the playing clip stays where it was. Picking the clip again plays it from the start.
  const bar = dialog.locator(".mode-picker-clip[aria-pressed=true] .mode-picker-clip-bar span");
  await hook.click();
  const start = await bar.getAttribute("style");
  await page.waitForTimeout(1000);
  await dialog.getByRole("button", { name: "Pause" }).click();
  const pausedAt = await bar.getAttribute("style");
  assert.notEqual(pausedAt, start);
  await page.waitForTimeout(1000);
  assert.equal(await bar.getAttribute("style"), pausedAt);
  await hook.press("Enter");
  assert.equal(await bar.getAttribute("style"), start);

  // Changing mode with the arrow keys while paused plays the next mode from Overview.
  await dialog.getByRole("button", { name: "Pause" }).press("Enter");
  await dialog.getByRole("button", { name: "Play" }).waitFor();
  await page.keyboard.press("ArrowRight");
  await overview.waitFor();
  await dialog.getByRole("button", { name: "Pause" }).waitFor();

  // Closing with Escape and opening again starts on Overview too.
  await hook.click();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await explore.click();
  await overview.waitFor();

  // Reduced motion: one still picture, no Pause, and nothing moves on by itself.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await dialog.getByText("A normal round. Pick Dash to see how it works.").waitFor();
  assert.equal(await dialog.getByRole("button", { name: "Pause" }).count(), 0);
  await hook.click();
  await page.waitForTimeout(3000);
  await dialog.getByRole("button", { name: /^Hook/, pressed: true }).waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
}

async function checkRoutes(page, baseUrl) {
  await checkHome(page, baseUrl);
  await checkHomeAbilities(page, baseUrl);

  console.log("Checking direct /demo access");
  await page.goto(new URL("/demo", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Keyboard practice" }).waitFor();
  await page.getByRole("img", { name: "Empty game board" }).waitFor();
  await page.getByRole("button", { name: "Start round", exact: true }).click();
  await page.getByRole("status").getByText("Round 1", { exact: true }).waitFor();

  await checkKeyboardWraparound(page, baseUrl);

  await page.goto(new URL("/components", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Test components and sound" }).waitFor();

  for (const [oldPath, nextPath] of [["/room", "/tv"], ["/room/practice", "/tv"], ["/room/login", "/tv"], ["/tv/login", "/tv"]]) {
    await page.goto(new URL(oldPath, baseUrl).href);
    await page.waitForURL(new URL(nextPath, baseUrl).href);
  }

  console.log("Checking /profile while signed out");
  await page.goto(new URL("/profile", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Sign in to see your profile" }).waitFor();
  await page.getByRole("button", { name: "Continue with Google", exact: true }).waitFor();
  await page.getByRole("link", { name: "Push/Pull home", exact: true }).click();
  await page.waitForURL(baseUrl);

  console.log("Checking recovery routes");
  await page.goto(new URL("/missing/page", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Page not found" }).waitFor();
  await page.getByRole("link", { name: "Back to home", exact: true }).click();
  await page.waitForURL(baseUrl);

  await page.goto(new URL("/room/game", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Mode unavailable" }).waitFor();

  await page.goto(new URL("/room/game?mode=removed", baseUrl).href);
  await page.waitForURL(new URL("/tv/game?mode=removed", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Mode unavailable" }).waitFor();
  await page.getByRole("link", { name: "Open lobby" }).click();
  await page.waitForURL(new URL("/tv", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Host a match on this screen" }).waitFor();

  await checkClosingWalls(page, baseUrl);
  console.log("Public routes and recovery links passed, and the demo round started.");
}

async function checkPracticeModePicker(page, baseUrl) {
  console.log("Choosing Switcheroo from keyboard practice and checking agreement and replay");
  await page.goto(new URL("/demo", baseUrl).href);
  const modePicker = page.getByRole("combobox", { name: "Game mode" });
  assert.equal(await modePicker.inputValue(), "double-snake");
  await modePicker.selectOption("switcheroo");
  await page.waitForURL(new URL("/demo?mode=switcheroo", baseUrl).href);
  await fixBoard(page);
  await page.getByRole("button", { name: "Start round", exact: true }).press("Enter");
  await page.getByText("Round 1", { exact: true }).waitFor();
  await page.evaluate(async function observeBoardACB() {
    const { demoModel } = await import("/src/model/DemoModel.js");
    window.readBoard = function boardACB() {
      return { tick: demoModel.ticks, head: demoModel.round.a.body[0] };
    };
  });

  async function checkStill() {
    const before = await page.evaluate(function readBoardACB() { return window.readBoard(); });
    await page.waitForFunction(function waitedACB(tick) { return window.readBoard().tick > tick; }, before.tick);
    const head = await page.evaluate(function readHeadACB() { return window.readBoard().head; });
    assert.deepEqual(head, before.head);
    return head.x;
  }

  // The first flip comes after 24 ticks, so all of this happens with normal steering.
  await page.keyboard.down("d");
  await checkStill();
  await page.keyboard.down("t");
  const x = await checkStill();
  await page.keyboard.up("t");
  await page.keyboard.down("h");
  await page.waitForFunction(function wentRightACB(start) { return window.readBoard().head.x > start; }, x);
  await page.keyboard.up("d");
  await page.keyboard.up("h");

  // Both turn toward the top wall and verify a respawn before ending at timeout.
  await page.keyboard.down("w");
  await page.keyboard.down("t");
  await waitForWallRespawn(page, "a");
  await finishLengthRound(page, "b");
  await page.getByRole("heading", { name: "Team B wins round 1", exact: true }).waitFor();
  await page.keyboard.up("w");
  await page.keyboard.up("t");
  await page.getByText("Switcheroo", { exact: true }).waitFor();
  assert.equal(await modePicker.count(), 0);
  await waitForNextRound(page);
}

// Browse modes (#657): each mode plays its usual preview, then shows how to use its two abilities. Picking a clip
// replays it, Pause stops it, and a new mode always starts again on Overview.
async function checkBrowseModes(page, baseUrl) {
  console.log("Checking the ability examples on /tv/modes");
  await page.setViewportSize({ width: 1366, height: 635 });
  await page.goto(new URL("/tv/modes", baseUrl).href);
  const menu = page.getByRole("navigation", { name: "Game modes" });
  const count = await menu.getByRole("button").count();
  for (let index = 0; index < count; index++) {
    const name = await page.locator("#mode-picker-name").innerText();
    const clips = page.getByRole("list", { name: "How to play " + name }).getByRole("button");
    assert.equal(await clips.count(), 3, name + " shows Overview and two abilities");
    await clips.first().and(page.locator("[aria-pressed=true]")).waitFor();
    assert.match(await clips.nth(1).innerText(), /Dash/);
    assert.match(await clips.nth(2).innerText(), name === "Checkpoint Chase" ? /Reach/ : /Hook/);
    await page.getByRole("button", { name: /Next/ }).click();
  }

  await menu.getByRole("button", { name: "Orchard Sprint" }).click();
  await page.getByText("A normal round. Dash is next.").waitFor();
  // Overview moves on to Dash by itself (sixteen ticks of 350 ms).
  await page.getByRole("button", { name: /^Dash/, pressed: true }).waitFor({ timeout: 10_000 });
  const hook = page.getByRole("button", { name: /^Hook/ });
  await hook.click();
  await page.getByRole("button", { name: /^Hook/, pressed: true }).waitFor();
  await page.getByText("Tap Hook to pull it in.", { exact: false }).waitFor();
  await page.getByRole("img", { name: /hooks an apple/ }).waitFor();
  // While paused, the bar of the playing clip stays where it was.
  const bar = page.locator(".mode-picker-clip[aria-pressed=true] .mode-picker-clip-bar span");
  await page.getByRole("button", { name: "Pause" }).click();
  const pausedAt = await bar.getAttribute("style");
  await page.waitForTimeout(1000);
  assert.equal(await bar.getAttribute("style"), pausedAt);
  await page.getByRole("button", { name: "Play" }).press("Enter");
  await page.getByRole("button", { name: "Pause" }).waitFor();
  // Keyboard: the Dash clip replays from its setup.
  await page.getByRole("button", { name: /^Dash/ }).press("Enter");
  await page.getByRole("button", { name: /^Dash/, pressed: true }).waitFor();

  // Switching modes quickly leaves nothing behind from the last one.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.getByRole("heading", { name: "Checkpoint Chase" }).waitFor();
  await page.getByRole("button", { name: /^Overview/, pressed: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: /^Hook/ }).count(), 0);
  await page.getByRole("button", { name: /^Reach/ }).click();
  await page.getByRole("img", { name: /Reach collects it/ }).waitFor();

  // Leaving and coming back starts on Overview again.
  await page.getByRole("link", { name: "Back to lobby" }).click();
  await page.waitForURL(new URL("/tv", baseUrl).href);
  await page.goto(new URL("/tv/modes", baseUrl).href);
  await page.getByRole("button", { name: /^Overview/, pressed: true }).waitFor();

  // Reduced motion: one still picture, no Pause, and nothing moves on by itself.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await menu.getByRole("button", { name: "Orchard Sprint" }).click();
  await page.getByText("A normal round. Pick Dash to see how it works.").waitFor();
  assert.equal(await page.getByRole("button", { name: "Pause" }).count(), 0);
  await page.getByRole("button", { name: /^Hook/ }).click();
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: /^Hook/, pressed: true }).waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
}

// An old link to a mode that no longer exists opens keyboard practice with Double Snake.
async function checkRemovedPracticeMode(page, baseUrl) {
  await page.goto(new URL("/demo?mode=removed", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Keyboard practice" }).waitFor();
  assert.equal(await page.getByRole("combobox", { name: "Game mode" }).inputValue(), "double-snake");
}

// Ignore local .env files and inherited settings that could enable Firebase.
process.env.VITE_FIREBASE_API_KEY = "";
process.env.VITE_USE_FIREBASE_EMULATORS = "false";
const server = await createServer({
  envDir: false,
  server: { host: "127.0.0.1", port: 0, open: false },
});

try {
  await server.listen();
  const baseUrl = server.resolvedUrls.local[0];
  const localOrigin = new URL(baseUrl).origin;
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ serviceWorkers: "block" });
    // The public flows work with local assets and ordinary game conditions.
    await context.route("**/*", function keepRequestsLocalACB(route) {
      const origin = new URL(route.request().url()).origin;
      return origin === localOrigin ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await checkRoutes(page, baseUrl);
    await checkBrowseModes(page, baseUrl);
    await checkPracticeModePicker(page, baseUrl);
    await checkRemovedPracticeMode(page, baseUrl);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
