// Crash effects: three kinds of crash, four looks each. The board, snakes and pickups are the game's own.
import { paintFloor, paintSnake, paintHead, paintScales, strokeBody, paintSteering, paintBurst, paintEyes, circle, lerp, popIn, toPixels, readPalette } from "./painter.js";

export const TICK = 400, EFFECT = 420, EVENT_AT = 800, HOLD = 1200; // HOLD: the wait at the start, or how long the board stays before the winner screen
const clamp = v => Math.min(1, Math.max(0, v));
const easeOut = v => 1 - (1 - clamp(v)) ** 3;
const easeInOut = v => { v = clamp(v); return v < .5 ? 2 * v * v : 1 - (2 - 2 * v) ** 2 / 2; };
const row = (y, from, to) => { const d = Math.sign(to - from), out = []; for (let x = from; x !== to + d; x += d) out.push([x, y]); return out; };
const column = (x, from, to) => row(x, from, to).map(([y]) => [x, y]);

// "heads" is the head's place on its trail per tick. The crash comes at the third one. "next" is the cell the head tried to enter.
export const crashScenes = {
  wall: { crop: { x: 0, y: 0, w: 32 / 3 }, me: { trail: [...row(4, 12, 7), ...column(7, 3, 0)], heads: [7, 8, 9], length: 5 }, next: [7, -1],
    other: { trail: row(5, 4, 15), heads: [5, 6, 7, 8, 9, 10, 11], length: 4 }, back: [[3, 4], [2, 4], [1, 4]], goesOn: true },
  other: { crop: { x: 2.2, y: 1.2 }, me: { trail: row(4, 0, 9), heads: [6, 7, 8], length: 5 }, next: [9, 4], other: { trail: column(9, 8, 0), heads: [4, 5, 6], length: 5 }, hit: [9, 4] },
  headon: { crop: { x: 2, y: 1.2 }, me: { trail: row(4, 0, 9), heads: [4, 5, 6], length: 5 }, next: [7, 4], other: { trail: row(4, 15, 5), heads: [5, 6, 7], length: 5 }, both: true },
  self: { crop: { x: 1.2, y: .6 }, me: { trail: [[1, 4], [2, 4], ...row(4, 3, 7), [7, 3], [7, 2], [6, 2], [5, 2], [5, 3], [5, 4]], heads: [9, 10, 11], length: 11 }, next: [5, 4], other: { trail: row(8, 15, 4), heads: [3, 4, 5], length: 3 }, hit: [5, 4], loop: [6, 3] },
};
export const CROP_W = 10, CROP_H = 5.625;

// ---------- small drawings ----------
function at(g, point, paint, turn = g.angle) { const { c, cell } = g; c.save(); c.translate(point.x, point.y); c.rotate(turn); c.scale(cell, cell); c.lineCap = "round"; c.lineJoin = "round"; paint(c); c.restore(); }
function star(c, points, outer, inner) { c.beginPath(); for (let i = 0; i < points * 2; i++) { const r = i % 2 ? inner : outer, a = i * Math.PI / points - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); }
function outlined(c, fill, ink, width) { c.strokeStyle = ink; c.lineWidth = width * 2; c.stroke(); c.fillStyle = fill; c.fill(); }
function plainSnake(g, s, size = 1) { // the crashed snake, shrinking away when "size" goes down
  if (size <= .02) return; const { c, cell, frame } = g, h = s.points[0];
  if (size > .98) { paintSnake(frame, s); return; }
  strokeBody(frame, s.points, cell * .84 * size, frame.palette.team[s.team]);
  c.save(); c.translate(h.x, h.y); c.scale(size, size); c.translate(-h.x, -h.y); paintHead(frame, s, frame.palette.team[s.team]); c.restore();
}
const lineAlong = (points, steps = 60) => { let total = 0; const marks = [0]; for (let i = 1; i < points.length; i++) { total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y); marks.push(total); }
  return Array.from({ length: steps + 1 }, (_, k) => { const d = k / steps * total; let i = 1; while (i < marks.length - 1 && marks[i] < d) i++; const f = (d - marks[i - 1]) / (marks[i] - marks[i - 1] || 1); return { x: lerp(points[i - 1].x, points[i].x, f), y: lerp(points[i - 1].y, points[i].y, f), f: k / steps, d }; }); };
const push = g => Math.sin(clamp(g.age / 150) * Math.PI) * (g.still ? 0 : 1); // a short shove into whatever was hit

// ---------- 1. THE WALL ----------
const wallCrack = {
  floor(g) {
    const grow = easeOut(g.p / .35), left = g.still ? 1 : clamp((1 - g.p) / .2), { ink, surface } = g.pal;
    at(g, g.contact, c => { // x runs into the wall, so cracks run back along minus x
      c.globalAlpha = left; c.strokeStyle = ink;
      [[-1.42, 1.5], [-.95, 1.25], [-.62, .8], [.62, .85], [.98, 1.35], [1.44, 1.6]].forEach(([a, l], i) => {
        const len = l * grow; c.lineWidth = .1; c.beginPath(); c.moveTo(0, 0);
        for (let k = 1; k <= 4; k++) { const f = k / 4, bend = (k % 2 ? .13 : -.1) * (i % 2 ? 1 : -1) * (k < 4 ? 1 : 0); c.lineTo(-Math.cos(a) * len * f - Math.sin(a) * bend, Math.sin(a) * len * f + Math.cos(a) * bend); } c.stroke();
        c.lineWidth = .07; c.beginPath(); c.moveTo(-Math.cos(a) * len * .55, Math.sin(a) * len * .55); c.lineTo(-Math.cos(a + .55) * len * .82, Math.sin(a + .55) * len * .82); c.stroke();
      });
      [[-.9, 1.5, .2], [-.35, 1.9, .15], [.45, 1.75, .18], [1.05, 1.4, .13]].forEach(([a, d, s], i) => { // chips fly off
        const go = g.still ? .7 : easeOut(g.p); c.save(); c.translate(-Math.cos(a) * d * go, Math.sin(a) * d * go); c.rotate(i + go * 3);
        c.beginPath(); c.moveTo(-s, s * .7); c.lineTo(s, s * .5); c.lineTo(0, -s); c.closePath(); outlined(c, surface, ink, .05); c.restore(); });
      c.lineWidth = .2; c.beginPath(); c.moveTo(-.04, -1.1 * grow); c.lineTo(-.04, 1.1 * grow); c.stroke(); // the wall itself shows for a moment
      c.globalAlpha = 1;
    });
  },
};
const wallAccordion = { // the body becomes a stack of folds, tight against the wall
  snake(g, s) {
    const { c, cell } = g, squash = g.still ? 1 : g.p < .3 ? easeOut(g.p / .3) : 1 - .22 * Math.sin((g.p - .3) * 20) * clamp((.75 - g.p) / .45), size = g.gone; if (size <= .02) return;
    const total = lineAlong(s.points, 60).at(-1).d, folds = 11, keep = lerp(1, .5, squash), first = cell * .3;
    for (let i = folds; i >= 0; i--) {
      const d = first + (total * keep - first) * i / folds, p = pointAt(s.points, d), n = normalAt(s.points, d), wide = lerp(.42, i % 2 ? .6 : .4, squash) * size, deep = (total * keep) / folds / cell * .5 + .06;
      c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(n.y, n.x)); c.scale(cell, cell); c.beginPath(); c.roundRect(-wide, -deep, wide * 2, deep * 2, Math.min(deep, lerp(.42, .12, squash))); c.fillStyle = g.colour; c.fill();
      if (i % 2) { c.globalAlpha = squash; c.strokeStyle = g.ink; c.lineWidth = .055; c.lineCap = "round"; c.beginPath(); c.moveTo(-wide + .12, 0); c.lineTo(wide - .12, 0); c.stroke(); } c.restore();
    }
    pancake(g, s, 1, squash, size);
  },
};
function pancake(g, s, sign, k, size = 1) { // the face pressed flat. The eyes keep their shape, so the x stays readable
  const { c, cell } = g, h = s.points[0], d = { x: g.dir.x * sign, y: g.dir.y * sign };
  c.save(); c.translate(h.x + d.x * cell * .16 * k, h.y + d.y * cell * .16 * k); c.rotate(g.angle); c.beginPath(); c.ellipse(0, 0, cell * lerp(.46, .33, k) * size, cell * lerp(.42, .66, k) * size, 0, 0, 7); c.fillStyle = g.pal.team[s.team]; c.fill(); c.restore();
  if (size > .5) paintEyes(g.frame, s);
}
function pointAt(points, d) { let left = d; for (let i = 1; i < points.length; i++) { const l = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y); if (left <= l || i === points.length - 1) { const f = clamp(left / (l || 1)); return { x: lerp(points[i - 1].x, points[i].x, f), y: lerp(points[i - 1].y, points[i].y, f) }; } left -= l; } }
function normalAt(points, d) { const a = pointAt(points, Math.max(0, d - 4)), b = pointAt(points, d + 4), l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l }; }

function orbitStars(g, centre, size, front) {
  const spin = g.still ? .6 : g.age / 95;
  [0, 1, 2].forEach(k => { const a = spin + k * Math.PI * 2 / 3, y = Math.sin(a); if (front !== y > 0) return; const s = size * lerp(.75, 1.1, (y + 1) / 2);
    g.c.save(); g.c.translate(centre.x + Math.cos(a) * g.cell * .95, centre.y + y * g.cell * .5); g.c.scale(g.cell, g.cell); g.c.lineJoin = "round"; star(g.c, 5, .3 * s, .14 * s); outlined(g.c, g.pal.surface, g.pal.ink, .06); g.c.restore(); });
}
const wallStars = {
  floor(g) { orbitStars(g, g.head, g.gone * easeOut(g.age / 90 + (g.still ? 1 : 0)), false); },
  top(g) { orbitStars(g, g.head, g.gone * easeOut(g.age / 90 + (g.still ? 1 : 0)), true);
    const p = g.still ? .3 : g.p; if (p < .5) at(g, g.contact, c => { c.strokeStyle = g.pal.ink; c.lineWidth = .09; [-1, 1].forEach(s => { [.6, .95].forEach(d => { c.beginPath(); c.moveTo(-.12, s * d); c.lineTo(-.12 - .22, s * (d + .22 * easeOut(p * 3))); c.stroke(); }); }); }); },
};
const wallBeads = {
  snake(g, s) {
    const { c, cell } = g, go = g.still ? .45 : easeOut(g.p * 1.1), line = lineAlong(s.points, 8);
    [...line].reverse().forEach((p, k) => { const i = line.length - 1 - k; if (!i) return; const side = i % 2 ? 1 : -1, hop = Math.abs(Math.sin(go * Math.PI * 1.4 + i)) * .2 * go;
      const x = p.x + (-g.dir.x * (.5 + i * .07) + -g.dir.y * side * (.45 + i * .09)) * cell * go, y = p.y + (-g.dir.y * (.5 + i * .07) + g.dir.x * side * (.45 + i * .09)) * cell * go - hop * cell, r = cell * lerp(.42, .3, go) * (g.still ? 1 : clamp((1 - g.p) / .3));
      if (r < 1) return; circle(c, x, y, r + cell * .05 * go, g.pal.ink); circle(c, x, y, r, g.colour); circle(c, x - r * .3, y - r * .35, r * .22, g.soft); });
    if (g.gone > .02) { const h = s.points[0]; c.save(); c.translate(h.x, h.y); c.scale(g.gone, g.gone); c.translate(-h.x, -h.y); circle(c, h.x, h.y, cell * .42, g.colour); paintHead(g.frame, s, g.colour); c.restore(); } // the head goes last
  },
};

// ---------- 2. THE OTHER SNAKE ----------
const bonk = {
  floor(g) {
    const pop = g.still ? 1 : popIn(clamp(g.age / 130)) * lerp(1, .92, g.p); if (pop <= 0) return;
    at(g, g.contact, c => { c.rotate(.12); c.scale(pop, pop); star(c, 11, 1.65, 1.02); outlined(c, g.pal.surface, g.pal.ink, .08); star(c, 11, 1.2, .74); c.fillStyle = g.scene.both ? g.pal.ink : g.colour; c.fill(); }, 0);
  },
  top(g) {
    const pop = g.still ? 1 : popIn(clamp((g.age - 40) / 140)); if (pop <= 0) return; const { c, cell } = g;
    c.save(); c.translate(g.contact.x - g.dir.x * cell * (g.scene.both ? 0 : 1.75), g.contact.y - cell * (g.scene.both ? 1.75 : 1.4)); c.rotate(-.1); c.scale(pop, pop); c.font = `800 ${cell * .72}px Unbounded`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    c.strokeStyle = g.pal.surface; c.lineWidth = cell * .26; c.strokeText("BONK", 0, 0); c.fillStyle = g.pal.ink; c.fillText("BONK", 0, 0); c.restore();
  },
};
const jelly = { // the dent runs through the snake that was hit, and the crashed face goes flat
  wobble(g, s, sign) {
    const { cell } = g, near = s.points.map(p => Math.hypot(p.x - g.contact.x, p.y - g.contact.y) / cell), t = g.still ? .3 : g.age / EFFECT;
    const line = lineAlong(s.points, 40); const hit = line.reduce((best, p) => { const d = Math.hypot(p.x - g.contact.x, p.y - g.contact.y); return d < best.gap ? { gap: d, d: p.d } : best; }, { gap: Infinity, d: 0 }).d;
    void near; return line.map(p => { const far = Math.abs(p.d - hit) / cell, wave = Math.cos(far * 2.1 - t * 11) * Math.exp(-far * .45) * Math.exp(-t * 2.6) * clamp(t * 9); return { x: p.x + g.dir.x * cell * .42 * wave * sign, y: p.y + g.dir.y * cell * .42 * wave * sign }; });
  },
  other(g, s) { if (g.scene.both) { flatHead(g, s, -1); return; } const line = this.wobble(g, s, 1); strokeBody(g.frame, line, g.cell * .84, g.pal.team[s.team]); paintScales(g.frame, { ...s, points: line.filter((_, i) => i % 10 === 0) }); paintHead(g.frame, { ...s, points: [line[0], line[4]] }, g.pal.team[s.team]); },
  snake(g, s) { flatHead(g, s, 1); },
};
function flatHead(g, s, sign) {
  const t = g.still ? .25 : g.age / EFFECT, k = g.still ? 1 : Math.exp(-t * 1.6) * Math.abs(Math.cos(t * 6)) * clamp(t * 14);
  strokeBody(g.frame, s.points, g.cell * .84, g.pal.team[s.team]); paintScales(g.frame, s); pancake(g, s, sign, k);
}
function plaster(g, s, delay = 0) {
  const pop = g.still ? 1 : popIn(clamp((g.age - 90 - delay) / 150)); if (pop <= 0) return; const [h, n] = s.points, a = Math.atan2(h.y - n.y, h.x - n.x), spot = { x: lerp(h.x, n.x, .45), y: lerp(h.y, n.y, .45) };
  at(g, spot, c => { c.scale(pop, pop); [.72, -.72].forEach((turn, i) => { c.save(); c.rotate(turn); c.beginPath(); c.roundRect(-.52, -.16, 1.04, .32, .16); outlined(c, g.pal.surface, g.pal.ink, .055); if (i) { c.beginPath(); c.roundRect(-.17, -.16, .34, .32, .03); c.fillStyle = g.pal.teamSoft[s.team]; c.fill(); c.fillStyle = g.pal.ink; [[-.07, -.06], [.07, -.06], [-.07, .06], [.07, .06]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, .028, 0, 7); c.fill(); }); } c.restore(); }); }, a);
}
function knock(g) { // four short lines where they met
  const p = g.still ? .35 : g.p; if (p > .75) return; const { c, cell } = g, from = g.scene.both ? g.contact : { x: g.contact.x - g.dir.x * cell * .6, y: g.contact.y - g.dir.y * cell * .6 };
  at(g, from, c => { c.strokeStyle = g.pal.ink; c.lineWidth = .1; c.globalAlpha = clamp((.75 - p) / .2); [-1, 1].forEach(s => [-.32, .32].forEach(a => { const r = .68 + .25 * easeOut(p * 2.2), x = Math.sin(a), y = Math.cos(a) * s; c.beginPath(); c.moveTo(x * r, y * r); c.lineTo(x * (r + .34), y * (r + .34)); c.stroke(); })); });
}
const plasters = { floor(g) { knock(g); }, top(g, me, other) { plaster(g, me); if (g.scene.both) plaster(g, other, 60); } };
function hollow(g, s, share) { // the colour goes out from the head to the tail
  const line = lineAlong(s.points, 80), end = Math.max(1, Math.round(80 * share)), part = line.slice(0, end + 1), { c, cell, pal } = g;
  paintSnake(g.frame, s); if (share <= .02) return;
  strokeBody(g.frame, part, cell * .84, pal.ink); strokeBody(g.frame, part, cell * .7, pal.board);
  const h = s.points[0]; paintHead(g.frame, s, pal.ink); c.save(); c.translate(h.x, h.y); c.rotate(g.angle); c.beginPath(); c.ellipse(0, 0, cell * .43, cell * .35, 0, 0, 7); c.fillStyle = pal.board; c.fill(); c.restore(); paintEyes(g.frame, s); // the eyes stay, on an empty face
}
const lightsOut = { floor(g) { knock(g); }, snake(g, s) { hollow(g, s, g.still ? 1 : easeInOut(g.age / 380)); }, other(g, s) { if (g.scene.both) hollow(g, s, g.still ? 1 : easeInOut(g.age / 380)); else paintSnake(g.frame, s); } };

// ---------- 3. YOURSELF ----------
const knot = { // tied in a bow, in the snake's own colour
  top(g, s) {
    const pull = g.still ? 1 : popIn(clamp(g.age / 230)), wag = g.still ? 0 : Math.sin(g.p * 12) * .12 * (1 - g.p); if (pull <= 0) return;
    const spot = { x: g.contact.x + g.dir.x * g.cell * .3, y: g.contact.y + g.dir.y * g.cell * .3 }; // under the chin, so the face stays free
    at(g, spot, c => {
      c.rotate(wag); c.scale(pull, pull); const { ink } = g.pal, colour = g.colour;
      [-1, 1].forEach(s => { c.beginPath(); c.moveTo(0, 0); c.lineTo(s * .34, .82); c.lineTo(s * .56, .62); c.lineTo(s * .74, .66); c.closePath(); outlined(c, colour, ink, .07); }); // ends
      [-1, 1].forEach(s => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * .5, -.95, s * 1.45, -.8, s * 1.2, 0); c.bezierCurveTo(s * 1.35, .55, s * .5, .5, 0, 0); c.closePath(); outlined(c, colour, ink, .07); // loops
        c.beginPath(); c.ellipse(s * .82, -.14, .2, .15, 0, 0, 7); outlined(c, g.pal.board, ink, .05); });
      c.beginPath(); c.roundRect(-.24, -.27, .48, .54, .16); outlined(c, colour, ink, .07); }, g.angle - Math.PI / 2);
    circle(g.c, g.head.x, g.head.y, g.cell * .47, g.pal.ink); circle(g.c, g.head.x, g.head.y, g.cell * .41, g.colour); g.c.fillStyle = g.colour; g.c.fillRect(g.head.x - g.cell * .42, g.head.y - g.cell * (g.dir.y > 0 ? .5 : 0), g.cell * .84, g.cell * .5); paintEyes(g.frame, s);
    const p = g.still ? .5 : g.p; if (p > .35 && p < .9) at(g, g.contact, c => { c.strokeStyle = g.pal.ink; c.lineWidth = .09; [-1, 1].forEach(s => [-.75, -.4].forEach(a => { c.beginPath(); c.moveTo(s * Math.cos(a) * 1.6, Math.sin(a) * 1.6); c.lineTo(s * Math.cos(a) * 1.92, Math.sin(a) * 1.92); c.stroke(); })); }, g.angle - Math.PI / 2);
  },
};
const ouch = { // it bites itself, and the pain runs to the tail
  snake(g, s) {
    const { c, cell } = g, line = lineAlong(s.points, 90), total = line.at(-1).d, hit = line.slice(30).reduce((best, p) => { const d = Math.hypot(p.x - g.contact.x, p.y - g.contact.y); return d < best.gap ? { gap: d, d: p.d } : best; }, { gap: Infinity, d: 0 }).d;
    const run = g.still ? hit + (total - hit) * .45 : lerp(hit, total + cell, clamp((g.age - 40) / 340)), on = g.still ? 1 : clamp(g.age / 60) * clamp((400 - g.age) / 60);
    strokeBody(g.frame, s.points, cell * .84, g.colour);
    line.forEach(p => { const near = Math.exp(-(((p.d - run) / cell) ** 2) * 2.2) * on; if (near > .04) circle(c, p.x, p.y, cell * (.42 + .2 * near), g.colour); });
    paintScales(g.frame, s); paintHead(g.frame, s, g.colour);
  },
  top(g, s) {
    const shut = g.still ? 1 : easeOut(g.age / 90), { ink, surface } = g.pal; at(g, s.points[0], c => { // teeth
      [-1, 1].forEach(k => { c.beginPath(); c.moveTo(.34, k * .4); c.lineTo(.78, k * lerp(.5, .1, shut)); c.lineTo(.62, k * .42); c.closePath(); outlined(c, surface, ink, .045); }); });
    const p = g.still ? .4 : g.p; if (p < .85) at(g, g.contact, c => { c.strokeStyle = ink; c.lineWidth = .09; [-1.15, -.62, .62, 1.15].forEach(a => { const r = .78 + .15 * easeOut(p * 2); c.beginPath(); c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a) * (r + .3), Math.sin(a) * (r + .3)); c.stroke(); }); });
  },
};
const oops = { top(g, s) { // the bubble always sits outside the loop, so it never covers the body
  const pop = g.still ? 1 : popIn(clamp((g.age - 40) / 170)); if (pop <= 0) return; const { c, cell, pal } = g, h = s.points[0], x = g.bubble?.x ?? (g.flip ? 1 : -1), y = g.bubble?.y ?? (g.flip ? 1 : -1);
  c.save(); c.translate(h.x + x * cell * .45, h.y + y * cell * .1); c.scale(pop * cell, pop * cell); c.lineJoin = "round";
  c.beginPath(); c.moveTo(0, 0); c.lineTo(x * .85, y * .2); c.lineTo(x * .6, y * .62); c.closePath(); outlined(c, pal.surface, pal.ink, .07);
  c.beginPath(); c.roundRect(x < 0 ? -2.3 : .5, y < 0 ? -1.45 : .25, 1.8, 1.2, .4); outlined(c, pal.surface, pal.ink, .07); c.beginPath(); c.moveTo(x * .12, y * .06); c.lineTo(x * .85, y * .27); c.lineTo(x * .66, y * .56); c.closePath(); c.fillStyle = pal.surface; c.fill();
  c.fillStyle = pal.ink; c.font = "800 .8px Unbounded"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("?!", x * 1.4, y < 0 ? -.82 : .88); c.restore();
} };
const whirl = {
  points(g, points) { const t = g.still ? .55 : Math.sin(clamp(g.p) * Math.PI) * .5; return lineAlong(points, 60).map(p => { const dx = p.x - g.loop.x, dy = p.y - g.loop.y, r = Math.hypot(dx, dy) / g.cell, a = t * Math.exp(-((r / 1.7) ** 4)), s = 1 - .08 * a; return { x: g.loop.x + (dx * Math.cos(a) - dy * Math.sin(a)) * s, y: g.loop.y + (dx * Math.sin(a) + dy * Math.cos(a)) * s }; }); },
  snake(g, s) { const line = this.points(g, s.points); strokeBody(g.frame, line, g.cell * .84, g.colour); paintScales(g.frame, { ...s, points: line.filter((_, i) => i % 6 === 0) }); paintHead(g.frame, { ...s, points: [line[0], line[3]] }, g.colour); },
  floor(g) { const grow = g.still ? 1 : easeOut(g.age / 160), spin = g.still ? 0 : g.age / 70; at(g, g.loop, c => { c.rotate(spin); c.fillStyle = g.soft; c.beginPath(); c.arc(0, 0, .75 * grow, 0, 7); c.fill(); c.strokeStyle = g.pal.ink; c.lineWidth = .13; [0, Math.PI].forEach(o => { c.beginPath(); for (let k = 0; k <= 26; k++) { const f = k / 26, r = .6 * f * grow, a = o + f * 4.4; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); }); }, 0); },
};

export const crashes = {
  wall: { title: "The wall", looks: {
    a: { name: "Cracked wall", fx: wallCrack, line: "The wall shows for a moment, cracks where the head hit and drops a few chips.", steps: ["The wall cracks.", "Chips fly off."] },
    b: { name: "Accordion", fx: wallAccordion, line: "The face goes flat and the body folds up behind it like an accordion.", steps: ["The face goes flat.", "The body folds up behind it."] },
    c: { name: "Dizzy stars", fx: wallStars, line: "Three stars circle the head.", steps: ["Bump.", "Stars circle the head."] },
    d: { name: "Loose beads", fx: wallBeads, line: "The body comes apart into beads that bounce off the wall. The head goes last.", steps: ["The body comes apart.", "The beads bounce away."] } } },
  other: { title: "The other snake", looks: {
    a: { name: "Bonk", fx: bonk, line: "A comic book star with the word BONK where they met.", steps: ["A star bursts out.", "BONK stays up."] },
    b: { name: "Jelly", fx: jelly, line: "The face goes flat, and the snake that was hit wobbles like jelly. In a head-on crash both faces go flat.", steps: ["A dent where it was hit.", "The wobble runs along the body."] },
    c: { name: "Plasters", fx: plasters, line: "The snake that crashed gets two plasters on its head.", steps: ["Bump.", "Two plasters pop on."] },
    d: { name: "Lights out", fx: lightsOut, line: "The snake that crashed loses its colour from head to tail.", steps: ["The colour starts to go.", "It runs out to the tail."] } } },
  self: { title: "Yourself", looks: {
    a: { name: "Tied in a bow", fx: knot, line: "The snake ties itself in a big bow where it hit its own body.", steps: ["The bow pops up.", "It pulls tight and wiggles."] },
    b: { name: "Ouch", fx: ouch, line: "The snake bites itself, and a bump runs down to the tail.", steps: ["The teeth close.", "The bump runs to the tail."] },
    c: { name: "Oops", fx: oops, line: "A speech bubble with ?! pops up from the head.", steps: ["The bubble pops up.", "It stays up."] },
    d: { name: "Whirlpool", fx: whirl, line: "The loop it closed starts to spin, with a spiral in the middle.", steps: ["The loop starts to turn.", "The spiral pulls it round."] } } },
};
const both = (look, line, steps) => ({ ...crashes.other.looks[look], line, steps });
crashes.headon = { title: "Head-on", looks: {
  a: both("a", "The same star and word, right between the two heads. The star is dark, because nobody won.", ["A star bursts out.", "BONK stays up."]),
  b: both("b", "Both faces go flat and spring back.", ["Both snakes hit.", "Both faces go flat."]),
  c: both("c", "Both snakes get plasters.", ["Bump.", "Plasters on both heads."]),
  d: both("d", "Both snakes lose their colour.", ["The colour starts to go.", "It runs out to the tail."]) } };

export { wallCrack, bonk, oops, plainSnake };
const ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
let palette;
export function paintCrash(canvas, { kind, look, t, view, flip = false, still = false, today = false }) {
  palette ??= readPalette(document.body); const scene = crashScenes[kind], c = canvas.getContext("2d"), cell = canvas.width / view.w, age = still ? 0 : t - EVENT_AT, hit = still || age >= 0;
  const turn = ([x, y]) => flip ? { x: 15 - x, y: 8 - y } : { x, y }, ME = flip ? "b" : "a", OTHER = flip ? "a" : "b";
  const frame = { context: c, palette, now: 1000, calm: false, night: false, width: canvas.width, height: canvas.height, cell, boardWidth: cell * 16, boardHeight: cell * 9, pixelRatio: 1, turnShare: 1 };
  const along = (trail, s) => { const i = Math.max(0, Math.min(trail.length - 2, Math.floor(s))), f = s - i, a = turn(trail[i]), b = turn(trail[i + 1]); return toPixels(frame, { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }); };
  function build(team, data, stops) {
    const time = stops ? Math.min(t, EVENT_AT) : t, k = Math.min(Math.floor(time / TICK), data.heads.length - 2), q = clamp(time / TICK - k), s = still ? data.heads[2] : lerp(data.heads[k], data.heads[k + 1], q);
    const i = Math.min(Math.ceil(s + .001), data.trail.length - 1), a = turn(data.trail[Math.max(0, i - 1)]), b = turn(data.trail[i]), heading = b.x > a.x ? "right" : b.x < a.x ? "left" : b.y > a.y ? "down" : "up";
    return { team, heading, points: Array.from({ length: data.length }, (_, n) => along(data.trail, s - n)), swallows: [], face: { facing: ANGLE[heading], looking: ANGLE[heading] } };
  }
  const me = build(ME, scene.me, true), other = build(OTHER, scene.other, !scene.goesOn);
  const head = me.points[0], next = toPixels(frame, turn(scene.next)), dir = { x: Math.sign(Math.round(next.x - head.x)), y: Math.sign(Math.round(next.y - head.y)) };
  if (hit) { me.crashed = true; me.heading = dir.x > 0 ? "right" : dir.x < 0 ? "left" : dir.y > 0 ? "down" : "up"; me.face = { facing: ANGLE[me.heading], looking: ANGLE[me.heading] }; if (scene.both) other.crashed = true; }
  if (hit && scene.both) { const go = still ? .5 : .5 * easeOut(age / 70); [[me, 1], [other, -1]].forEach(([s, sign]) => { s.points = s.points.map((p, i) => i ? p : { x: p.x + dir.x * sign * cell * go * .9, y: p.y + dir.y * sign * cell * go * .9 }); }); }
  const g = { frame, c, cell, pal: palette, scene, flip, dir, angle: Math.atan2(dir.y, dir.x), colour: palette.team[ME], soft: palette.teamSoft[ME], ink: palette.teamInk[ME], age: still ? 200 : age, p: still ? .5 : clamp(age / EFFECT), still, head: me.points[0],
    contact: kind === "wall" ? { x: head.x + dir.x * cell * .5, y: head.y + dir.y * cell * .5 } : scene.both ? next : { x: head.x + dir.x * cell * .54, y: head.y + dir.y * cell * .54 }, loop: scene.loop && toPixels(frame, turn(scene.loop)),
    gone: scene.goesOn && !still ? clamp((EFFECT - age) / 110) : 1 };
  const fx = hit && !today && (!scene.goesOn || still || age < EFFECT) ? crashes[kind].looks[look].fx : null;

  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
  const shake = hit && !still && age < EFFECT ? Math.sin(age / 25) * (palette.shake || 4) * canvas.width / 900 * (1 - age / EFFECT) : 0;
  c.translate(-view.x * cell + shake, -view.y * cell);
  paintFloor(frame, { columns: 16, rows: 9 });
  c.save(); fx?.floor?.(g, me, other); c.restore();
  c.save(); if (fx?.other) fx.other(g, other); else paintSnake(frame, other); c.restore();
  const back = scene.goesOn && hit && !still ? (today ? age : age - EFFECT) : -1;
  if (back < 0) { c.save(); if (fx?.snake) fx.snake(g, me); else plainSnake(g, me, g.gone); c.restore(); }
  else { // the game puts the snake back on its start row, where it waits for three ticks
    const wait = Math.max(0, (age - HOLD) / TICK), points = scene.back.map(([x, y]) => toPixels(frame, turn([x + wait, y]))), size = today ? 1 : popIn(clamp(back / 180)), mid = points[1];
    const snake = { team: ME, points, swallows: [], heading: flip ? "left" : "right", crashed: today && age < TICK, flashing: today && age < EFFECT && Math.floor(age / 105) % 2 === 0, face: { facing: flip ? Math.PI : 0, looking: flip ? Math.PI : 0 } };
    c.save(); c.translate(mid.x, mid.y); c.scale(size, size); c.translate(-mid.x, -mid.y); if (size > 0) paintSnake(frame, snake); c.restore();
  }
  if (today && hit && age < EFFECT) paintBurst(frame, { kind: "crash", team: ME, ...turn(scene.me.trail[scene.me.heads[2]]), age });
  c.save(); fx?.top?.(g, me, other); c.restore();
  const names = { a: ["Ada", "Max"], b: ["Bo", "Sam"] }, aims = (team, heading) => names[team].map(name => ({ name, initials: name[0], direction: heading })), show = [];
  if (!hit) show.push(me); if (!hit || scene.goesOn) show.push(other);
  if (show.length) paintSteering(frame, { columns: 16, rows: 9, apples: [], checkpoints: [], inputs: Object.fromEntries(show.map(s => [s.team, [s.heading, s.heading]])), playerAims: { a: [], b: [], ...Object.fromEntries(show.map(s => [s.team, aims(s.team, s.heading)])) } }, [me, other]);
}
