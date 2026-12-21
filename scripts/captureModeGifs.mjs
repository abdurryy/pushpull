// Dev tool (not app code): records one looping gameplay GIF per round mode for the picker and intro (#243).
// It plays the real keyboard board (/demo?mode=...) in Playwright with a fake clock and a seeded Math.random,
// so every run gives the same apples and the same clip. Each clip is a short script of held keys per tick.
// Usage:  npm run gifs                    every clip, into public/modes/ (next to the stills)
//         npm run gifs -- double-snake    one clip
//         npm run gifs -- double-snake --trace   prints the board each tick instead, to plan a script
// Needs:  the dev server running (npm run dev; set BASE_URL if it isn't on port 8080) and Playwright's browser.
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import gifenc from "gifenc";
import { modeClips } from "./modeClips.mjs";

// gifenc is published as CommonJS, so its functions come from the default export.
const { GIFEncoder, applyPalette, quantize } = gifenc;

const BASE_URL = process.env.BASE_URL || "http://localhost:8080/";
// The app serves the clips from public/modes/, so the recorder writes them straight there (#540).
const OUTPUT = new URL("../public/modes/", import.meta.url);
// The same window and frame for every clip, so the board is the same size and in the same place in each GIF.
// Above the board there is room for the tallest score bar (with an apple or checkpoint count), and below it
// for the tallest status row (Switcheroo's flips). Shorter ones get the page background around them.
const VIEWPORT = { width: 1280, height: 800 };
const SPACE_ABOVE_BOARD = 84;
const SPACE_BELOW_BOARD = 80;
const FRAMES_PER_TICK = 2;
const END_HOLD_MS = 1600;
const COLOURS = 128;
const CLOCK_START = new Date("2026-12-01T12:00:00Z");
const ROUND_START_MS = 1024;
// The keys each player holds for a direction (DemoModel's keyGroups).
const STICK_KEYS = {
  a1: { up: "KeyW", left: "KeyA", down: "KeyS", right: "KeyD" },
  a2: { up: "KeyT", left: "KeyF", down: "KeyG", right: "KeyH" },
  b1: { up: "KeyI", left: "KeyJ", down: "KeyK", right: "KeyL" },
  b2: { up: "ArrowUp", left: "ArrowLeft", down: "ArrowDown", right: "ArrowRight" },
};

// Runs in the page before the app: a fixed sequence instead of Math.random, so apples land in the same place.
function seedRandomCB(seed) {
  let state = seed;
  Math.random = function seededRandomCB() {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

// A step says what each player holds: { ticks, a: "up" } for both of Team A, or a1/a2/b1/b2 for one player.
// "skip: true" plays the step without filming it.
function sticksFor(step) {
  return {
    a1: step.a1 !== undefined ? step.a1 : step.a, a2: step.a2 !== undefined ? step.a2 : step.a,
    b1: step.b1 !== undefined ? step.b1 : step.b, b2: step.b2 !== undefined ? step.b2 : step.b,
  };
}

async function holdSticks(page, held, sticks) {
  for (const player of Object.keys(STICK_KEYS)) {
    const wanted = sticks[player] ? STICK_KEYS[player][sticks[player]] : null;
    if (held[player] === wanted) continue;
    if (held[player]) await page.keyboard.up(held[player]);
    if (wanted) await page.keyboard.down(wanted);
    held[player] = wanted;
  }
}

// The part of the page to film: the score bar, the board and the status row under it (In Sync's waiting
// reasons, Switcheroo's flips), without the notices and key help. topPad is the background to add above it.
async function cropBox(page) {
  const bar = await page.locator(".demo-playfield > .score-bar").boundingBox();
  const board = await page.locator(".demo-arena").boundingBox();
  const space = await page.locator(".demo-board-space").boundingBox();
  // Only In Sync has the waiting reasons, so check first instead of waiting for the row to appear.
  const stopsRow = page.locator(".demo-stops");
  const stops = await stopsRow.count() ? await stopsRow.boundingBox() : null;
  const top = Math.floor(bar.y);
  const bottom = Math.ceil(Math.max(space.y + space.height, stops ? stops.y + stops.height : 0));
  const topPad = SPACE_ABOVE_BOARD - (Math.round(board.y) - top);
  const bottomPad = SPACE_BELOW_BOARD - (bottom - Math.round(board.y + board.height));
  if (topPad < 0 || bottomPad < 0) {
    throw new Error("The score bar or status row no longer fits. Raise SPACE_ABOVE_BOARD or SPACE_BELOW_BOARD.");
  }
  return { clip: { x: board.x, y: top, width: board.width, height: bottom - top }, topPad, bottomPad };
}

// Puts a frame in the shared frame size, filling the space above and below with the page background.
function padFrame(frame, topPad, bottomPad, background) {
  const height = topPad + frame.height + bottomPad;
  const rgba = new Uint8Array(frame.width * height * 4);
  for (let pixel = 0; pixel < frame.width * height; pixel++) rgba.set(background, pixel * 4);
  rgba.set(frame.rgba, topPad * frame.width * 4);
  return { width: frame.width, height, rgba };
}

// The page background as [red, green, blue, alpha], from the body's computed colour "rgb(r, g, b)".
function readBackgroundCB() {
  const [red, green, blue] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
  return [red, green, blue, 255];
}

// Reads one board line for --trace: heads, apple and anything that ended the round.
function readBoardCB() {
  return import("/src/model/DemoModel.js").then(function describeCB({ demoModel }) {
    const round = demoModel.round;
    const head = snake => snake.body[0].x + "," + snake.body[0].y + "(" + snake.body.length + ")";
    const apple = round.apple ? round.apple.x + "," + round.apple.y : "-";
    const events = demoModel.events.slice(-2).map(event => event.kind + (event.actionId ? ":" + event.actionId : "")).join(" ");
    return "A " + head(round.a) + "  B " + head(round.b) + "  apple " + apple + "  score " + round.score.a + "-" + round.score.b
      + (round.outcome ? "  outcome " + round.outcome : "") + "  " + events;
  });
}

// Runs in the page before each picture. CSS animations (score pops, notices) run on real time, not on the fake
// clock, so each one is paused and set to how long it has run on the fake clock since it first appeared.
// That makes every run give the same frames.
function syncAnimationsCB() {
  window.animationStarts = window.animationStarts || new WeakMap();
  const now = performance.now();
  for (const animation of document.getAnimations()) {
    if (!window.animationStarts.has(animation)) window.animationStarts.set(animation, now);
    animation.pause();
    animation.currentTime = now - window.animationStarts.get(animation);
  }
}

// Runs in the page: waits a few turns of the real event loop, so React renders and runs its effects for the
// clock jump that just happened. React schedules them with MessageChannel, which the fake clock doesn't control.
function letReactCatchUpCB() {
  function nextTurn() {
    return new Promise(function waitACB(resolve) {
      const channel = new MessageChannel();
      channel.port1.onmessage = resolve;
      channel.port2.postMessage(null);
    });
  }
  return nextTurn().then(nextTurn).then(nextTurn);
}

function readOutcomeCB() {
  return import("/src/model/DemoModel.js").then(({ demoModel }) => demoModel.round.outcome);
}

async function openBoard(browser, clip) {
  const page = await browser.newPage({ viewport: VIEWPORT });
  await page.addInitScript(seedRandomCB, clip.seed);
  // The clock stands still at a fixed time from before the page loads, so the board's animations (apple bob,
  // glides) are at the same phase in every run. Only clock.runFor moves it forward.
  await page.clock.install({ time: CLOCK_START });
  await page.clock.pauseAt(CLOCK_START);
  await page.goto(new URL("demo?mode=" + clip.mode, BASE_URL).href, { waitUntil: "load" });
  await page.evaluate(async function waitForFontsCB() { await document.fonts.ready; });
  // performance.now() starts a few milliseconds in, by a different amount each run. The board paints on that
  // timeline, so step to the same value before the round starts.
  const pageTime = await page.evaluate(function pageTimeCB() { return performance.now(); });
  await page.clock.runFor(ROUND_START_MS - Math.ceil(pageTime));
  await page.getByRole("button", { name: "Start round", exact: true }).click();
  await page.locator(".demo-arena").focus();
  // The arena keeps keyboard focus so the keys steer. Its focus ring isn't gameplay, so the clip leaves it out.
  await page.addStyleTag({ content: ".demo-arena:focus, .demo-arena:focus-visible { outline: none; }" });
  await page.evaluate(letReactCatchUpCB);
  return page;
}

// Plays the clip's script. Calls onFrame with the current step after each slice of a tick, so the glide shows.
// The round's clock started when the round did, so every other slice ends exactly on a game tick. The page
// then catches up before the next jump, and the board notes the move at the tick's own time in every run.
async function playScript(page, clip, tickMs, onFrame) {
  const held = {};
  for (const step of clip.steps) {
    await holdSticks(page, held, sticksFor(step));
    for (let slice = 0; slice < step.ticks * FRAMES_PER_TICK; slice++) {
      await page.clock.runFor(tickMs / FRAMES_PER_TICK);
      await page.evaluate(letReactCatchUpCB);
      await onFrame(step);
    }
  }
}

// Turns a PNG into raw RGBA pixels with the browser's own decoder.
function decodePngCB(base64) {
  return fetch("data:image/png;base64," + base64).then(response => response.blob()).then(createImageBitmap)
    .then(function readPixelsCB(bitmap) {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0);
      const bytes = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      let binary = "";
      for (let index = 0; index < bytes.length; index += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
      }
      return { width: bitmap.width, height: bitmap.height, rgba: btoa(binary) };
    });
}

// One palette for the whole clip (no flicker), and pixels that didn't change since the last frame left
// transparent, which is what keeps a mostly still board small.
function encodeGif(frames, frameMs) {
  const { width, height } = frames[0];
  const sampled = frames.filter((_frame, index) => index % 4 === 0);
  const sample = new Uint8Array(sampled.length * width * height * 4);
  sampled.forEach(function copyFrameCB(frame, index) { sample.set(frame.rgba, index * width * height * 4); });
  const palette = quantize(sample, COLOURS - 1);
  const transparent = palette.length;
  palette.push([255, 0, 255]);
  const gif = GIFEncoder();
  let previous = null;
  frames.forEach(function writeFrameCB(frame, index) {
    const pixels = applyPalette(frame.rgba, palette.slice(0, transparent));
    const delay = index === frames.length - 1 ? END_HOLD_MS : frameMs;
    if (previous) {
      const changed = pixels.slice();
      for (let pixel = 0; pixel < pixels.length; pixel++) {
        if (pixels[pixel] === previous[pixel]) changed[pixel] = transparent;
      }
      // dispose 1 keeps the previous frame under the transparent pixels (gifenc would clear it otherwise).
      gif.writeFrame(changed, width, height, { delay, transparent: true, transparentIndex: transparent, dispose: 1 });
    } else {
      gif.writeFrame(pixels, width, height, { palette, delay, repeat: 0 });
    }
    previous = pixels;
  });
  gif.finish();
  return gif.bytes();
}

async function recordClip(browser, clip) {
  const page = await openBoard(browser, clip);
  const tickMs = await page.evaluate(() => import("/src/model/DemoModel.js").then(({ demoModel }) => demoModel.mode.tickMs));
  const { clip: box, topPad, bottomPad } = await cropBox(page);
  const background = await page.evaluate(readBackgroundCB);
  const shots = [];
  await playScript(page, clip, tickMs, async function shootACB(step) {
    // The keyboard board swaps to the results screen as soon as a round ends, so a clip must stop before that.
    if (await page.evaluate(readOutcomeCB)) throw new Error(clip.file + " ends the round. Stop its script a tick earlier.");
    // A "skip" step plays the round without filming it, so a clip can start at a later moment.
    if (step.skip) return;
    await page.evaluate(syncAnimationsCB);
    shots.push(await page.screenshot({ clip: box }));
  });
  const frames = [];
  for (const shot of shots) {
    const decoded = await page.evaluate(decodePngCB, shot.toString("base64"));
    const frame = { width: decoded.width, height: decoded.height, rgba: new Uint8Array(Buffer.from(decoded.rgba, "base64")) };
    frames.push(padFrame(frame, topPad, bottomPad, background));
  }
  await page.close();
  const file = new URL(clip.file, OUTPUT);
  writeFileSync(file, encodeGif(frames, tickMs / FRAMES_PER_TICK));
  const kilobytes = Math.round(statSync(file).size / 1024);
  console.log(clip.file + ": " + frames.length + " frames, " + frames[0].width + " × " + frames[0].height + ", " + kilobytes + " KB");
}

async function traceClip(browser, clip) {
  const page = await openBoard(browser, clip);
  const tickMs = await page.evaluate(() => import("/src/model/DemoModel.js").then(({ demoModel }) => demoModel.mode.tickMs));
  console.log("start  " + await page.evaluate(readBoardCB));
  let count = 0;
  await playScript(page, clip, tickMs, async function printACB() {
    count++;
    if (count % FRAMES_PER_TICK === 0) console.log("tick " + String(count / FRAMES_PER_TICK).padStart(3) + "  " + await page.evaluate(readBoardCB));
  });
  await page.close();
}

async function main() {
  const args = process.argv.slice(2);
  const trace = args.includes("--trace");
  const names = args.filter(arg => !arg.startsWith("--"));
  const clips = names.length ? modeClips.filter(clip => names.includes(clip.mode)) : modeClips;
  mkdirSync(OUTPUT, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const clip of clips) await (trace ? traceClip(browser, clip) : recordClip(browser, clip));
  } catch (error) {
    const offline = error.message.includes("ERR_CONNECTION_REFUSED");
    console.error(offline ? "Can't reach " + BASE_URL + ". Start the dev server with: npm run dev" : error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

main();
