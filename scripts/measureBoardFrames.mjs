// Dev tool (not app code): measures how smoothly the game board paints during busy rounds and handoffs (#152).
// It builds the app, serves the production build and plays the keyboard board (/demo) in Chromium.
// Every mode gets a start (the handoff into its board) and a busy minute of random sticks, actions and replays.
// Weather is faked as rain, wind and night, so Double Snake paints every weather layer.
// Usage:  npm run perf                       five modes, real CPU
//         npm run perf -- --throttle 4       the CPU four times slower, like a modest laptop or TV browser
//         npm run perf -- --reduced-motion   the low-motion painting path
//         npm run perf -- --rematches 6      six busy minutes of Double Snake on one page, to watch memory
//         npm run perf -- --mode double-snake  one mode only
import { parseArgs } from "node:util";
import { cpus, totalmem } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { build, preview } from "vite";

const { values: options } = parseArgs({
  options: {
    throttle: { type: "string", default: "1" },
    "reduced-motion": { type: "boolean", default: false },
    rematches: { type: "string", default: "0" },
    headless: { type: "boolean", default: false },
    seconds: { type: "string", default: "60" },
    mode: { type: "string" },
  },
});

const PORT = 4183;
const MODES = ["double-snake", "checkpoint-chase", "closing-walls", "switcheroo", "hot-apple"];
const VIEWPORT = { width: 1920, height: 1080 };
const DIRECTION_KEYS = {
  a: [["KeyW", "KeyA", "KeyS", "KeyD"], ["KeyT", "KeyF", "KeyG", "KeyH"]],
  b: [["KeyI", "KeyJ", "KeyK", "KeyL"], ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"]],
};
// One action key per player and slot (DemoModel's actionKeys), pressed now and then to start effects.
const ACTION_KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "KeyZ", "KeyX", "KeyC", "KeyV"];
const HANDOFF_MS = 2000;

// Fake Open-Meteo answers: a rainy, windy night, so every weather layer is painted.
const PLACES = { results: [{ id: 1, name: "Bergen", feature_code: "PPLA", admin1: "Vestland", country: "Norway", latitude: 60.39, longitude: 5.32 }] };
const FORECAST = { current: { wind_speed_10m: 9, wind_direction_10m: 270, precipitation: 2.1, is_day: 0 } };

// Runs in the page: counts frames with requestAnimationFrame and collects long animation frames.
function installFrameRecorderCB() {
  const recorder = { running: false, frameId: 0, frames: [], longFrames: [] };
  function frameACB(now) {
    recorder.frames.push(now);
    recorder.frameId = requestAnimationFrame(frameACB);
  }
  recorder.start = function start() {
    recorder.frames = [];
    recorder.longFrames = [];
    recorder.running = true;
    recorder.frameId = requestAnimationFrame(frameACB);
  };
  recorder.stop = function stop() {
    recorder.running = false;
    cancelAnimationFrame(recorder.frameId);
    return { frames: recorder.frames, longFrames: recorder.longFrames };
  };
  new PerformanceObserver(function longFramesACB(list) {
    if (!recorder.running) return;
    list.getEntries().forEach(function keepCB(entry) {
      // The script that took longest in this frame says where the time went.
      const script = [...entry.scripts].sort(function longestCB(a, b) { return b.duration - a.duration; })[0];
      recorder.longFrames.push({
        duration: entry.duration,
        script: script ? Math.round(script.duration) + " ms " + (script.sourceFunctionName || script.invoker) : "no script",
      });
    });
  }).observe({ type: "long-animation-frame", buffered: false });
  window.frameRecorder = recorder;
}

function percentile(sorted, share) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

// Turns frame times into the numbers in the report.
function summarizeFrames({ frames, longFrames }, busy) {
  const gaps = frames.slice(1).map(function gapCB(time, index) { return time - frames[index]; });
  const sorted = [...gaps].sort(function byNumberCB(a, b) { return a - b; });
  const seconds = (frames.at(-1) - frames[0]) / 1000 || 1;
  return {
    seconds: round1(seconds),
    fps: round1(gaps.length / seconds),
    medianMs: round1(percentile(sorted, 0.5)),
    p95Ms: round1(percentile(sorted, 0.95)),
    p99Ms: round1(percentile(sorted, 0.99)),
    worstMs: round1(sorted.at(-1) ?? 0),
    over33ms: gaps.filter(function slowCB(gap) { return gap > 33.4; }).length,
    longFrames: longFrames.length,
    worstLongFrameMs: round1(Math.max(0, ...longFrames.map(function durationCB(entry) { return entry.duration; }))),
    longFrameScripts: longFrames.map(function scriptCB(entry) { return Math.round(entry.duration) + " ms: " + entry.script; }),
    mainThreadBusy: busy,
  };
}

// How much of the window the main thread spent on scripts, style and layout (Chrome's Performance metrics).
async function readMetrics(cdp) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  return Object.fromEntries(metrics.map(function pairCB({ name, value }) { return [name, value]; }));
}

function busyShare(before, after) {
  const wall = after.Timestamp - before.Timestamp || 1;
  function share(name) { return Math.round(((after[name] - before[name]) / wall) * 100) + "%"; }
  return { task: share("TaskDuration"), script: share("ScriptDuration"), style: share("RecalcStyleDuration"), layout: share("LayoutDuration") };
}

async function measure(page, cdp, action) {
  const before = await readMetrics(cdp);
  await page.evaluate(function startCB() { window.frameRecorder.start(); });
  await action();
  const recorded = await page.evaluate(function stopCB() { return window.frameRecorder.stop(); });
  const after = await readMetrics(cdp);
  return summarizeFrames(recorded, busyShare(before, after));
}

// The JavaScript heap after a full garbage collection, and how many DOM nodes and listeners are alive.
async function readMemory(cdp) {
  await cdp.send("HeapProfiler.collectGarbage");
  const metrics = await readMetrics(cdp);
  return {
    heapMb: round1(metrics.JSHeapUsedSize / 1024 / 1024),
    nodes: metrics.Nodes,
    listeners: metrics.JSEventListeners,
  };
}

async function chooseWeather(page) {
  await page.getByText("Weather settings").click();
  await page.getByLabel("Weather city (optional)").fill("Bergen");
  // One matching city is chosen at once, without a list to pick from.
  await page.getByRole("button", { name: "Check weather" }).click();
  await page.getByText("weather is ready for the next round").waitFor();
}

// Holds random directions (mostly the same for both teammates, so snakes really move) and taps action keys.
// The next round starts by itself ten seconds after one ends, so the window also has the quiet winner screen in it.
async function playBusy(page, limitMs) {
  const arena = page.locator(".demo-arena");
  const winnerScreen = page.locator(".winner");
  const deadline = Date.now() + limitMs;
  const held = [];
  let rounds = 1;
  await arena.focus();
  while (Date.now() < deadline) {
    for (const key of held.splice(0)) await page.keyboard.up(key);
    if (await winnerScreen.isVisible()) {
      await winnerScreen.waitFor({ state: "hidden", timeout: 15_000 });
      rounds += 1;
      await arena.focus();
    }
    for (const team of ["a", "b"]) {
      const direction = Math.floor(Math.random() * 4);
      for (const player of DIRECTION_KEYS[team]) {
        const key = player[Math.random() < 0.8 ? direction : Math.floor(Math.random() * 4)];
        await page.keyboard.down(key);
        held.push(key);
      }
    }
    if (Math.random() < 0.3) await page.keyboard.press(ACTION_KEYS[Math.floor(Math.random() * ACTION_KEYS.length)]);
    await delay(250 + Math.random() * 250);
  }
  for (const key of held) await page.keyboard.up(key);
  return rounds;
}

function printRow(label, summary) {
  const busy = summary.mainThreadBusy;
  console.log([label.padEnd(26), summary.seconds + "s", summary.fps + " fps", "median " + summary.medianMs,
    "p95 " + summary.p95Ms, "p99 " + summary.p99Ms, "worst " + summary.worstMs, ">33ms " + summary.over33ms,
    "LoAF " + summary.longFrames + " (worst " + summary.worstLongFrameMs + ")",
    "busy " + busy.task + " (script " + busy.script + ", style " + busy.style + ", layout " + busy.layout + ")"].join(" | "));
  summary.longFrameScripts.forEach(function printScriptCB(line) { console.log("    long frame " + line); });
}

// One mode: the handoff into its first round (the board appears and the round starts), then a busy window.
async function playMode(page, cdp, mode, busyMs) {
  await page.goto("http://localhost:" + PORT + "/demo?mode=" + mode);
  if (mode === "double-snake") await chooseWeather(page);
  const start = await measure(page, cdp, async function startACB() {
    await page.getByRole("button", { name: "Start round" }).click();
    await delay(HANDOFF_MS);
  });
  printRow(mode + " start", start);
  let rounds = 0;
  const busy = await measure(page, cdp, async function busyACB() { rounds = await playBusy(page, busyMs); });
  printRow(mode + " busy (" + rounds + " rounds)", busy);
}

// Plays Double Snake for many rounds on one page, reading memory between them.
async function rematches(page, cdp, count, busyMs) {
  await page.goto("http://localhost:" + PORT + "/demo?mode=double-snake");
  await chooseWeather(page);
  console.log("start", JSON.stringify(await readMemory(cdp)));
  await page.getByRole("button", { name: "Start round" }).click();
  for (let index = 1; index <= count; index += 1) {
    await playBusy(page, busyMs);
    console.log("after " + (index * busyMs / 1000) + " s", JSON.stringify(await readMemory(cdp)));
  }
}

async function main() {
  const throttle = Number(options.throttle);
  const busyMs = Number(options.seconds) * 1000;
  await build({ logLevel: "warn" });
  const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: "warn" });
  const browser = await chromium.launch({ headless: options.headless });
  try {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      reducedMotion: options["reduced-motion"] ? "reduce" : "no-preference",
    });
    await context.route("**/geocoding-api.open-meteo.com/**", function placesACB(route) { return route.fulfill({ json: PLACES }); });
    await context.route("**/api.open-meteo.com/**", function forecastACB(route) { return route.fulfill({ json: FORECAST }); });
    await context.addInitScript(installFrameRecorderCB);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
    console.log("Chromium " + browser.version() + (options.headless ? " headless" : " headed") + ", "
      + cpus()[0].model.trim() + ", " + cpus().length + " threads, " + Math.round(totalmem() / 1024 ** 3) + " GB, CPU throttle "
      + throttle + "x, " + VIEWPORT.width + "x" + VIEWPORT.height + (options["reduced-motion"] ? ", reduced motion" : ""));
    const count = Number(options.rematches);
    if (count > 0) {
      await rematches(page, cdp, count, busyMs);
    } else {
      const modes = options.mode ? [options.mode] : MODES;
      for (const mode of modes) await playMode(page, cdp, mode, busyMs);
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

await main();
