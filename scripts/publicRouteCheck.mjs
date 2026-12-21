// Browser smoke test: follow the public entry links and start a local Double Snake round.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "vite";

// Apples and crates are placed with Math.random when a round starts. Fixing it before
// "Start round" gives the same board on every run, with the apple in the bottom-right
// corner, away from the paths the keyboard checks steer along (#499).
async function fixBoard(page) {
  await page.evaluate(function fixRandomACB() {
    Math.random = function sameNumberACB() { return 0.99; };
  });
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
    await page.getByRole("heading", { name: "Team B wins the round!", exact: true }).waitFor();
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("t");
  }
  await page.getByRole("button", { name: "Play another round", exact: true }).click();
  await page.getByText("Round 2", { exact: true }).waitFor();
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
  await page.getByRole("button", { name: "Play another round", exact: true }).click();
  await page.getByText("Round 2", { exact: true }).waitFor();
}

async function checkRoutes(page, baseUrl) {
  console.log("Checking /");
  await page.goto(baseUrl);
  await page.getByRole("heading", { level: 1, name: /Two friends.*One snake/ }).waitFor();

  console.log("Checking direct /demo access");
  await page.goto(new URL("/demo", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Keyboard practice" }).waitFor();
  await page.getByRole("img", { name: "Empty game board" }).waitFor();
  await page.getByRole("button", { name: "Start round", exact: true }).click();
  await page.getByRole("status").getByText("Round 1", { exact: true }).waitFor();

  await checkKeyboardWraparound(page, baseUrl);

  await openFromHome(page, baseUrl, "/components", /^Component gallery$/);
  await page.getByRole("heading", { level: 1, name: "Test components and sound" }).waitFor();

  await openFromHome(page, baseUrl, "/play/login", /^Use phone\b/);
  await page.getByRole("button", { name: "Continue with Google", exact: true }).waitFor();

  console.log("Checking /profile while signed out");
  await page.goto(new URL("/profile", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Your profile" }).waitFor();
  await page.getByRole("button", { name: "Continue with Google", exact: true }).waitFor();
  await page.getByRole("link", { name: "Back to home", exact: true }).click();
  await page.waitForURL(baseUrl);

  console.log("Checking recovery routes");
  await page.goto(new URL("/missing/page", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Page not found" }).waitFor();
  await page.getByRole("link", { name: "Back to home", exact: true }).click();
  await page.waitForURL(baseUrl);

  await page.goto(new URL("/room/game", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Mode unavailable" }).waitFor();

  await page.goto(new URL("/room/game?mode=removed", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Mode unavailable" }).waitFor();
  await page.getByRole("link", { name: "Open lobby" }).click();
  await page.waitForURL(new URL("/room", baseUrl).href);
  await page.getByRole("heading", { level: 1, name: "Host a room" }).waitFor();

  await checkClosingWalls(page, baseUrl);
  console.log("Public routes and recovery links passed, and the demo round started.");
}

async function checkInSyncKeyboard(page, baseUrl) {
  console.log("Choosing In Sync from keyboard practice and checking agreement and replay");
  await page.goto(new URL("/demo", baseUrl).href);
  const modePicker = page.getByRole("combobox", { name: "Game mode" });
  assert.equal(await modePicker.inputValue(), "double-snake");
  await modePicker.selectOption("in-sync");
  await page.waitForURL(new URL("/demo?mode=in-sync", baseUrl).href);
  await fixBoard(page);
  await page.getByRole("button", { name: "Start round", exact: true }).press("Enter");
  await page.getByText("Round 1", { exact: true }).waitFor();
  await page.evaluate(async function observeInSyncACB() {
    const { demoModel } = await import("/src/model/DemoModel.js");
    window.inSyncBoard = function boardACB() {
      return { tick: demoModel.ticks, head: demoModel.round.a.body[0] };
    };
  });

  async function checkStill() {
    const before = await page.evaluate(function readBoardACB() { return window.inSyncBoard(); });
    await page.waitForFunction(function waitedACB(tick) { return window.inSyncBoard().tick > tick; }, before.tick);
    const head = await page.evaluate(function readHeadACB() { return window.inSyncBoard().head; });
    assert.deepEqual(head, before.head);
    return head.x;
  }

  await page.keyboard.down("d");
  await page.getByText("One player is idle.", { exact: true }).waitFor();
  await checkStill();
  await page.keyboard.down("t");
  await page.getByText("Sticks point different ways.", { exact: true }).waitFor();
  const x = await checkStill();
  await page.keyboard.up("t");
  await page.keyboard.down("h");
  await page.waitForFunction(function wentRightACB(start) { return window.inSyncBoard().head.x > start; }, x);
  await page.keyboard.up("d");
  await page.keyboard.up("h");

  // Both turn toward the top wall to finish the round.
  await page.keyboard.down("w");
  await page.keyboard.down("t");
  await page.getByRole("heading", { name: "Team B wins the round!", exact: true }).waitFor();
  await page.keyboard.up("w");
  await page.keyboard.up("t");
  assert.equal(await modePicker.inputValue(), "in-sync");
  await page.getByRole("button", { name: "Play another round", exact: true }).click();
  await page.getByText("Round 2", { exact: true }).waitFor();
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
    await checkInSyncKeyboard(page, baseUrl);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
