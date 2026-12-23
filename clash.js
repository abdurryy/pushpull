// The states that were missing: Closing Walls catching a snake, two different crashes at once, and two hooks on one apple.
import { paintFloor, paintSnake, paintWalls, paintPickup, paintSteering, lerp, popIn, toPixels, readPalette } from "./painter.js";
import { APPLE_ART } from "../src/views/pickupArt.js";
import { wallCrack, bonk, oops, plainSnake } from "./crash.js";
import { hookShape, tongueLine, local, clamp, easeOut, easeInOut } from "./effects.js";
export const TICK = 400, EFFECT = 420, EVENT_AT = 800, HOLD = 1200;
const row = (y, from, to) => { const d = Math.sign(to - from), out = []; for (let x = from; x !== to + d; x += d) out.push([x, y]); return out; };
const column = (x, from, to) => row(x, from, to).map(([y]) => [x, y]);
const area = n => ({ left: n, top: n, right: 15 - n, bottom: 8 - n });
const closing = { before: area(0), after: area(1) };
export const extras = {
  tail: { title: "Closing Walls catches the tail", line: "The crack goes where the wall crossed the body. The head did nothing wrong, so nothing shows there except the crossed eyes.", crop: { x: 0, y: .9 }, walls: closing, goesOn: true, back: [[3, 4], [2, 4], [1, 4]],
    a: { trail: [[0, 7], [0, 6], [0, 5], [0, 4], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3]], heads: [5, 6, 7], length: 5, stops: true }, b: { trail: row(5, 13, 2), heads: [2, 3, 4, 5, 6, 7, 8], length: 4 },
    crashes: [{ team: "a", fx: "wall", contact: [.5, 3], dir: [-1, 0] }], steps: ["The wall closes and cracks at the body.", "Chips fly in over the board."] },
  still: { title: "Closing Walls catches a snake that stands still", line: "The crack goes on the new wall beside the head and opens into the board.", crop: { x: 0, y: 0, w: 32 / 3 }, walls: closing, goesOn: true, back: [[3, 4], [2, 4], [1, 4]],
    a: { trail: row(0, 11, 5), heads: [4, 4, 4], length: 4, stops: true, idle: true }, b: { trail: row(4, 15, 3), heads: [3, 4, 5, 6, 7, 8, 9], length: 4 },
    crashes: [{ team: "a", fx: "wall", contact: [7, .5], dir: [0, -1] }], steps: ["The new wall cracks by the head.", "Chips fly in over the board."] },
  wallself: { title: "The wall and yourself in the same tick", line: "Each snake gets its own effect, at the same time and at its own place.", crop: { x: 0, y: 0, w: 12.6 }, goesOn: false,
    a: { trail: column(2, 6, 0), heads: [4, 5, 6], length: 5, stops: true }, b: { trail: [[14, 4], [13, 4], [12, 4], [11, 4], [10, 4], [9, 4], [8, 4], [8, 3], [8, 2], [9, 2], [10, 2], [10, 3], [10, 4]].map(([x, y]) => [x - 1, y]), heads: [9, 10, 11], length: 11, stops: true },
    crashes: [{ team: "a", fx: "wall", contact: [2, -.5], dir: [0, -1] }, { team: "b", fx: "oops", contact: [9, 3.54], dir: [0, 1], bubble: { x: 1, y: -1 } }], steps: ["The wall cracks and the bubble pops up.", "Both effects run together."] },
  wallbonk: { title: "The wall and the other snake in the same tick", line: "Orange hits the wall. Blue hits orange. Both effects play together, and neither covers a head.", crop: { x: .6, y: 0, w: 32 / 3 }, goesOn: false,
    a: { trail: column(4, 6, 0), heads: [4, 5, 6], length: 5, stops: true }, b: { trail: row(3, 13, 4), heads: [6, 7, 8], length: 5, stops: true },
    crashes: [{ team: "a", fx: "wall", contact: [4, -.5], dir: [0, -1] }, { team: "b", fx: "bonk", contact: [4.46, 3], dir: [-1, 0] }], steps: ["The wall cracks and the star bursts out.", "Both effects run together."] },
  clash: { title: "Both teams hook the same apple", line: "Two hooks grab the apple, tug and let go. The apple stays, neither team loses a charge and neither has to wait.", crop: { x: 3.5, y: 1.9 }, apple: [8, 4], goesOn: true,
    a: { trail: row(4, 0, 9), heads: [2, 3, 4, 5, 6, 7], length: 4 }, b: { trail: row(4, 16, 7), heads: [2, 3, 4, 5, 6, 7], length: 4 },
    steps: ["Both hooks fly out.", "Both grab the apple and tug.", "Both let go. The apple stays."] },
};
const FX = { wall: wallCrack, bonk, oops }, ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
let palette;
const sideAt = age => age < 120 ? 0 : Math.sin((age - 120) / 28) * .13 * clamp((330 - age) / 60); // the tug

// One of the two fishing lines. It is the Fishing line from Hook, with a tug in the middle and a hook that slips off at the end.
function clashLine(g, still, age) {
  const { c, pal } = g, snout = g.headForward + .46, off = still ? 0 : easeInOut((age - 310) / 110), tug = still ? 0 : sideAt(age) * g.sign;
  const at = still ? 4 : age < 120 ? lerp(snout + 1, 4, easeOut(age / 120)) : lerp(4 + tug, snout - .4, off), wave = still ? 0 : age < 120 ? .3 * (1 - age / 120) : .22 * off;
  local(g, g.start, () => {
    c.beginPath(); c.rect(snout - .03, -2, 20, 4); c.clip(); const eye = at - 1;
    if (eye > snout) { c.strokeStyle = g.colour; c.lineWidth = .1; tongueLine(c, snout, eye - .06, wave); c.stroke(); }
    c.translate(at, 0); c.strokeStyle = pal.board; c.lineWidth = .21; hookShape(c); c.strokeStyle = pal.ink; c.lineWidth = .115; hookShape(c);
    c.beginPath(); c.arc(-1.04, 0, .09, 0, 7); c.fillStyle = pal.board; c.fill(); c.lineWidth = .07; c.stroke();
  });
}
export function paintExtra(canvas, { kind, t, view, still = false }) {
  palette ??= readPalette(document.body); const scene = extras[kind], c = canvas.getContext("2d"), cell = canvas.width / view.w, age = still ? 0 : t - EVENT_AT, hit = still || age >= 0;
  const frame = { context: c, palette, now: 1000, calm: false, night: false, width: canvas.width, height: canvas.height, cell, boardWidth: cell * 16, boardHeight: cell * 9, pixelRatio: 1, turnShare: 1 };
  const along = (trail, s) => { const i = Math.max(0, Math.min(trail.length - 2, Math.floor(s))), f = s - i, a = trail[i], b = trail[i + 1]; return toPixels(frame, { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f }); };
  function build(team) {
    const data = scene[team], time = data.stops ? Math.min(t, EVENT_AT) : t, k = Math.min(Math.floor(time / TICK), data.heads.length - 2), s = still ? data.heads[2] : lerp(data.heads[k], data.heads[k + 1], clamp(time / TICK - k));
    const i = Math.max(1, Math.min(Math.ceil(s + .001), data.trail.length - 1)), a = data.trail[data.idle ? s - 1 : i - 1], b = data.trail[data.idle ? s : i], heading = b[0] > a[0] ? "right" : b[0] < a[0] ? "left" : b[1] > a[1] ? "down" : "up";
    return { team, s, heading, points: Array.from({ length: data.length }, (_, n) => along(data.trail, s - n)), swallows: [], face: { facing: ANGLE[heading], looking: ANGLE[heading] } };
  }
  const snakes = { a: build("a"), b: build("b") }, gone = scene.goesOn && !still ? clamp((EFFECT - age) / 110) : 1, live = hit && (!scene.goesOn || still || age < EFFECT);
  const crashes = (scene.crashes ?? []).map(({ team, fx, contact, dir, bubble }) => {
    if (hit) { const s = snakes[team]; s.crashed = true; if (!scene.walls) { s.heading = dir[0] > 0 ? "right" : dir[0] < 0 ? "left" : dir[1] > 0 ? "down" : "up"; s.face = { facing: ANGLE[s.heading], looking: ANGLE[s.heading] }; } }
    return { team, fx: live ? FX[fx] : null, g: { frame, c, cell, pal: palette, scene: {}, dir: { x: dir[0], y: dir[1] }, angle: Math.atan2(dir[1], dir[0]), colour: palette.team[team], soft: palette.teamSoft[team], ink: palette.teamInk[team], age: still ? 200 : age, p: still ? .5 : Math.min(scene.goesOn ? 1 : .8, clamp(age / EFFECT)), still, bubble,
      head: snakes[team].points[0], contact: toPixels(frame, { x: contact[0], y: contact[1] }), gone } };
  });
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
  const shake = scene.crashes && hit && !still && age < EFFECT ? Math.sin(age / 25) * (palette.shake || 4) * canvas.width / 900 * (1 - age / EFFECT) : 0;
  c.translate(-view.x * cell + shake, -view.y * cell);
  paintFloor(frame, { columns: 16, rows: 9 });
  if (scene.walls) paintWalls(frame, { safeArea: hit ? scene.walls.after : scene.walls.before, nextSafeArea: hit ? null : scene.walls.after });
  crashes.forEach(x => { c.save(); x.fx?.floor?.(x.g); c.restore(); });
  const caught = new Set(crashes.map(x => x.team));
  if (kind === "clash") {
    const tug = still ? 0 : hit && age < 330 ? sideAt(age) : 0, apple = { x: scene.apple[0] + tug, y: scene.apple[1] };
    paintPickup(frame, apple, -Infinity, APPLE_ART);
    ["a", "b"].forEach(team => paintSnake(frame, snakes[team]));
    if (still || (hit && age < EFFECT)) ["a", "b"].forEach(team => { const sign = team === "a" ? 1 : -1, start = along(scene[team].trail, 4);
      c.save(); clashLine({ frame, c, cell, pal: palette, step: { x: sign, y: 0 }, side: { x: 0, y: sign }, start, colour: palette.team[team], headForward: snakes[team].s - 4, sign }, still, age); c.restore(); });
  } else ["b", "a"].forEach(team => {
    if (!caught.has(team) || !scene.goesOn || !hit || still || age < EFFECT) { plainSnake({ c, cell, frame }, snakes[team], caught.has(team) && hit ? gone : 1); return; }
    const wait = Math.max(0, (age - HOLD) / TICK), points = scene.back.map(([x, y]) => toPixels(frame, { x: x + wait, y })), size = popIn(clamp((age - EFFECT) / 180)), mid = points[1]; if (size <= 0) return;
    c.save(); c.translate(mid.x, mid.y); c.scale(size, size); c.translate(-mid.x, -mid.y); paintSnake(frame, { team, points, swallows: [], heading: "right", face: { facing: 0, looking: 0 } }); c.restore();
  });
  crashes.forEach(x => { c.save(); x.fx?.top?.(x.g, snakes[x.team]); c.restore(); });
  const names = { a: ["Ada", "Max"], b: ["Bo", "Sam"] }, show = ["a", "b"].filter(team => kind === "clash" ? !live : !(caught.has(team) && hit) && (scene.goesOn || !hit));
  const aims = team => names[team].map(name => ({ name, initials: name[0], direction: scene[team].idle ? null : snakes[team].heading }));
  if (show.length) paintSteering(frame, { columns: 16, rows: 9, apples: scene.apple ? [{ x: scene.apple[0], y: scene.apple[1] }] : [], checkpoints: [], inputs: Object.fromEntries(show.map(k => [k, scene[k].idle ? [null, null] : [snakes[k].heading, snakes[k].heading]])), playerAims: { a: [], b: [], ...Object.fromEntries(show.map(k => [k, aims(k)])) } }, [snakes.a, snakes.b]);
}
