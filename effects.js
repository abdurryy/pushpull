// The twelve looks. Each gets g: the frame, the acting snake and how far the effect has come.
import { circle, lerp, popIn, paintPickup, paintSnake, paintHead, paintScales, strokeBody, toPixels, paintCheckpointLabel } from "./painter.js";
import { APPLE_ART } from "../src/views/pickupArt.js";

export const clamp = v => Math.min(1, Math.max(0, v));
const easeOut = v => 1 - (1 - clamp(v)) ** 3;
const easeIn = v => clamp(v) ** 2.2;
const easeInOut = v => { v = clamp(v); return v < .5 ? 2 * v * v : 1 - (2 - 2 * v) ** 2 / 2; };
const fade = p => clamp(p < .55 ? 1 : (1 - p) / .45);

// local drawing space: x runs along the snake's direction, y across it, one unit is one cell
function local(g, point, paint, turn = 0) {
  const { c, cell } = g;
  c.save();
  c.translate(point.x, point.y);
  c.rotate(Math.atan2(g.step.y, g.step.x) + turn);
  c.scale(cell, cell);
  c.lineCap = "round"; c.lineJoin = "round";
  paint(c);
  c.restore();
}
function rounded(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function outlined(c, fill, ink, width = .05) { c.fillStyle = fill; c.fill(); c.strokeStyle = ink; c.lineWidth = width; c.stroke(); }
const away = (g, point, forward, across = 0) => ({
  x: point.x + g.cell * (g.step.x * forward + g.side.x * across), y: point.y + g.cell * (g.step.y * forward + g.side.y * across) });

function apple(g, forward, tilt = 0) {
  const at = away(g, g.start, forward);
  g.c.save(); g.c.translate(at.x, at.y); g.c.rotate(tilt); g.c.translate(-at.x, -at.y);
  paintPickup(g.frame, { x: at.x / g.cell - .5, y: at.y / g.cell - .5 }, -Infinity, APPLE_ART);
  g.c.restore();
}
// Reduced motion: a dashed ring marks the tile the apple or flag came from.
function wasHere(g, point) {
  const { c, cell } = g;
  c.save(); c.setLineDash([cell * .13, cell * .1]); c.strokeStyle = g.pal.ink; c.lineWidth = cell * .06; c.globalAlpha = .6;
  c.beginPath(); c.arc(point.x, point.y, cell * .36, 0, 7); c.stroke(); c.restore();
}
function badge(g, at, size, label) {
  const { c, cell } = g;
  if (size <= 0) return;
  circle(c, at.x, at.y, cell * .36 * size, g.pal.surface);
  c.strokeStyle = g.pal.ink; c.lineWidth = cell * .065 * size; c.stroke();
  paintCheckpointLabel(g.frame, at, label, cell * .34 * size);
}

// ---------- DASH ----------
const dashTiles = { floor(g) {
  const { c } = g;
  c.globalAlpha = g.still ? 1 : fade(g.p);
  [1, 2].forEach(k => {
    const grow = g.still ? 1 : popIn(clamp((g.age - (k - 1) * 45) / 90));
    if (grow <= 0) return;
    local(g, away(g, g.start, k), () => {
      c.scale(1, grow);
      rounded(c, -.46, -.86, .92, 1.72, .2); c.fillStyle = k === 1 ? g.soft : g.colour; c.fill();
      c.strokeStyle = k === 1 ? g.colour : g.ink; c.lineWidth = .13;
      c.beginPath(); c.moveTo(-.2, -.64); c.lineTo(.22, 0); c.lineTo(-.2, .64); c.stroke();
    });
  });
  c.globalAlpha = 1;
} };

const dashRubber = {
  // The head snaps ahead first, the tail lets go last.
  body(g, at) {
    const n = g.snake.length;
    if (g.still) return Array.from({ length: n }, (_, i) => at(g.to - i * 1.12));
    return Array.from({ length: n }, (_, i) => {
      const f = i / (n - 1);
      const go = clamp(g.q * 1.75 - f * .75);
      return at(g.from - i + 2 * easeInOut(go));
    });
  },
  snake(g, snake) {
    const { c, cell } = g;
    const points = snake.points; let total = 0;
    for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    const stretch = g.still ? .8 : clamp((total / cell - (points.length - 1)) / 1.5);
    const settle = g.age > 240 ? Math.sin((g.age - 240) / 180 * Math.PI) * .13 * clamp(1 - (g.age - 240) / 180) : 0;
    const steps = 90;
    c.fillStyle = g.colour;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps, k = f * (points.length - 1), j = Math.min(Math.floor(k), points.length - 2);
      const x = lerp(points[j].x, points[j + 1].x, k - j), y = lerp(points[j].y, points[j + 1].y, k - j);
      const waist = Math.sin(f * Math.PI);
      circle(c, x, y, cell * .42 * (1 - .36 * stretch * waist + settle * waist * 2), g.colour);
    }
    c.save(); // scales squeeze with the body
    const count = Math.max(2, Math.round(total / cell) + 1);
    const spaced = Array.from({ length: count }, (_, i) => { const k = i / (count - 1) * (points.length - 1), j = Math.min(Math.floor(k), points.length - 2);
      return { x: lerp(points[j].x, points[j + 1].x, k - j), y: lerp(points[j].y, points[j + 1].y, k - j) }; });
    paintScales(g.frame, { ...snake, points: spaced }); c.restore();
    const h = points[0], angle = Math.atan2(g.step.y, g.step.x);
    c.save(); c.translate(h.x, h.y); c.rotate(angle); c.scale(1 + .42 * stretch, 1 + settle); c.rotate(-angle); c.translate(-h.x, -h.y);
    paintHead(g.frame, snake, g.colour); c.restore();
  },
};

const dashRocket = { floor(g) {
  const { c, pal } = g;
  const env = g.still ? 1 : clamp(g.age / 45) * clamp((EFFECT_END - g.age) / 130);
  // puffs stay where the tail took off
  [[-.25, -.42, .2, 0], [-.8, .3, .25, 40], [-1.15, -.34, .17, 80]].forEach(([x, y, r, late], i) => {
    const life = g.still ? .45 : clamp((g.age - late) / 340);
    if (life <= 0 || life >= 1) return;
    local(g, away(g, g.tailStart, x - life * .45, y * (1 + life)), () => {
      const size = r * (life < .6 ? .75 + life * .8 : 1.23 * (1 - life) / .4), lobes = [[-.7, .15, .75], [.05, -.35, .95], [.75, .2, .7], [0, .35, .8]];
      c.fillStyle = pal.ink; lobes.forEach(([lx, ly, lr]) => { c.beginPath(); c.arc(lx * size, ly * size, lr * size + .045 * Math.min(1, size * 6), 0, 7); c.fill(); });
      c.fillStyle = pal.surface; lobes.forEach(([lx, ly, lr]) => { c.beginPath(); c.arc(lx * size, ly * size, lr * size, 0, 7); c.fill(); });
      c.globalAlpha = 1;
    });
  });
  local(g, g.tail, () => {
    const wob = g.still ? 1 : 1 + .14 * Math.sin(g.age / 14);
    const l = 1.45 * env * wob;
    if (l > .05) {
      c.beginPath(); c.moveTo(-.45, -.3); c.quadraticCurveTo(-.7 - l * .3, -.42, -.45 - l, 0); c.quadraticCurveTo(-.7 - l * .3, .42, -.45, .3); c.closePath(); outlined(c, g.colour, pal.ink, .05);
      c.beginPath(); c.moveTo(-.45, -.15); c.quadraticCurveTo(-.5 - l * .25, -.22, -.45 - l * .58, 0); c.quadraticCurveTo(-.5 - l * .25, .22, -.45, .15); c.closePath(); c.fillStyle = g.soft; c.fill();
    }
    c.scale(1, clamp(env * 1.6)); // the nozzle clips on and off
    c.beginPath(); c.moveTo(-.3, -.27); c.lineTo(-.58, -.38); c.lineTo(-.58, .38); c.lineTo(-.3, .27); c.closePath(); outlined(c, pal.ink, pal.ink, .06);
  });
} };
const EFFECT_END = 420;

const dashWake = { floor(g) {
  const { c } = g;
  [0, 1, 2].forEach(k => {
    const born = k * 70;
    const life = g.still ? [.75, .5, .22][k] : clamp((g.age - born) / (EFFECT_END - born));
    if (life <= 0 || life >= 1) return;
    local(g, away(g, g.start, .55 + k * .85), () => {
      const w = lerp(.5, 1.28, easeOut(life)), back = w * 1.05, thick = lerp(.3, .1, life);
      c.globalAlpha = life < .55 ? 1 : (1 - life) / .45;
      c.fillStyle = g.colour;
      c.beginPath(); c.moveTo(-back, -w); c.quadraticCurveTo(.42, -w * .82, .42, 0); c.quadraticCurveTo(.42, w * .82, -back, w);
      c.quadraticCurveTo(.42 - thick * 1.5, w * .72, .42 - thick, 0); c.quadraticCurveTo(.42 - thick * 1.5, -w * .72, -back, -w); c.closePath(); c.fill();
      c.globalAlpha = 1;
    });
  });
} };

// ---------- HOOK ---------- (the apple starts "reach" tiles ahead and lands one tile ahead)
const pull = (g, begin, ease) => lerp(g.reach, 1, ease((g.q - begin) / (1 - begin)));

const hookBelt = {
  floor(g) {
    const { c } = g;
    const at = g.still ? g.reach : pull(g, .08, easeInOut);
    const end = at + .5, start = .55;
    const left = g.still ? 1 : clamp((g.q >= 1 ? 0 : 1));
    if (!left || end - start < .3) return;
    const open = g.still ? 1 : easeOut(g.age / 60);
    local(g, g.start, () => {
      c.scale(1, open);
      rounded(c, start, -.47, end - start, .94, .18); c.fillStyle = g.soft; c.fill();
      c.save(); c.clip();
      c.strokeStyle = g.colour; c.lineWidth = .12;
      const shift = g.still ? 0 : (g.q * 3.2 % .62);
      for (let x = start - .1; x < g.reach + 1.4; x += .62) { const m = x - shift; c.beginPath(); c.moveTo(m + .16, -.24); c.lineTo(m - .06, 0); c.lineTo(m + .16, .24); c.stroke(); }
      c.restore();
      c.strokeStyle = g.colour; c.lineWidth = .1;
      c.beginPath(); c.moveTo(start + .1, -.47); c.lineTo(end - .1, -.47); c.moveTo(start + .1, .47); c.lineTo(end - .1, .47); c.stroke();
    });
  },
  mid(g) { if (g.still) wasHere(g, away(g, g.start, g.reach)); else if (g.q < 1) apple(g, pull(g, .08, easeInOut)); },
};

function tongueLine(c, from, to, wave) {
  c.beginPath(); c.moveTo(from, 0);
  const n = 14; for (let i = 1; i <= n; i++) { const f = i / n; c.lineTo(lerp(from, to, f), Math.sin(f * Math.PI * 2) * wave * Math.sin(f * Math.PI)); }
}
const hookTongue = {
  mid(g) { if (g.still) wasHere(g, away(g, g.start, g.reach)); else if (g.q < 1) apple(g, pull(g, .36, easeInOut)); },
  top(g) {
    const { c, pal } = g;
    if (!g.still && g.q >= 1) return;
    const snout = g.headForward + .4;
    const target = (g.still ? g.reach + .1 : pull(g, .36, easeInOut)) - .3;
    const tip = g.still ? target : lerp(snout, target, easeOut(g.q / .36));
    const wave = g.still ? 0 : .13 * clamp(1 - g.q / .4);
    local(g, g.start, () => {
      c.fillStyle = pal.ink; c.beginPath(); c.ellipse(snout - .02, 0, .13, .2, 0, 0, 7); c.fill();
      c.beginPath(); c.rect(snout - .1, -2, 20, 4); c.clip();
      if (tip > snout) {
        // a snake's tongue is forked: the two tips close round the apple
        const fork = () => { c.beginPath(); [-1, 1].forEach(side => { c.moveTo(tip - .3, 0); c.bezierCurveTo(tip - .12, 0, tip - .16, side * .4, tip + .2, side * .43); }); };
        c.strokeStyle = pal.ink; c.lineWidth = .29; tongueLine(c, snout, tip - .28, wave); c.stroke(); c.lineWidth = .23; fork(); c.stroke();
        c.strokeStyle = g.soft; c.lineWidth = .19; tongueLine(c, snout, tip - .28, wave); c.stroke(); c.lineWidth = .13; fork(); c.stroke();
        c.strokeStyle = g.colour; c.lineWidth = .04; tongueLine(c, snout + .12, tip - .36, wave); c.stroke();
      }
    });
  },
};

function hookShape(c) { // the shank swings past the apple and the bend closes round its far side
  c.beginPath(); c.moveTo(-.98, 0); c.bezierCurveTo(-.7, -.02, -.55, -.52, -.05, -.55); c.arc(0, 0, .55, -Math.PI * .53, Math.PI * .73); c.stroke();
  c.beginPath(); c.moveTo(-.36, .41); c.lineTo(-.38, .6); c.stroke();
}
const hookLine = {
  mid(g) { if (g.still) wasHere(g, away(g, g.start, g.reach)); else if (g.q < 1) apple(g, pull(g, .4, easeInOut)); },
  top(g) {
    const { c, pal } = g;
    if (!g.still && g.q >= 1) return;
    const snout = g.headForward + .46;
    const target = g.still ? g.reach : pull(g, .4, easeInOut);
    const at = g.still ? target : lerp(snout + 1, target, easeOut(g.q / .4));
    const wave = g.still ? 0 : .3 * clamp(1 - g.q / .42);
    local(g, g.start, () => {
      c.beginPath(); c.rect(snout - .03, -2, 20, 4); c.clip(); // whatever reaches the mouth is swallowed
      const eye = at - 1;
      if (eye > snout) { c.strokeStyle = g.colour; c.lineWidth = .1; tongueLine(c, snout, eye - .06, wave); c.stroke(); }
      c.translate(at, 0);
      c.strokeStyle = pal.board; c.lineWidth = .21; hookShape(c);
      c.strokeStyle = pal.ink; c.lineWidth = .115; hookShape(c);
      c.beginPath(); c.arc(-1.04, 0, .09, 0, 7); c.fillStyle = pal.board; c.fill(); c.lineWidth = .07; c.stroke();
    });
  },
};

const hookMagnet = {
  mid(g) {
    if (g.still) { wasHere(g, away(g, g.start, g.reach)); return; }
    if (g.q < 1) apple(g, pull(g, .22, easeIn), Math.sin(g.age / 16) * .16 * clamp(1 - g.q));
  },
  floor(g) {
    const { c } = g;
    if (!g.still && g.q >= 1) return;
    const near = g.headForward + 1.38, far = (g.still ? g.reach : pull(g, .22, easeIn)) - .45;
    const run = g.still ? .5 : (g.q * 2.6) % 1;
    local(g, g.start, () => {
      c.strokeStyle = g.colour; c.lineWidth = .1;
      for (let k = 0; k < 5; k++) {
        const x = far - (k + run - .5) * .55; if (x < near || x > far) continue;
        const h = lerp(.2, .42, clamp((x - near) / 2.4));
        c.beginPath(); c.arc(x + .34, 0, h + .16, Math.PI - .8, Math.PI + .8); c.stroke();
      }
    });
  },
  top(g) {
    const { c, pal } = g;
    const size = g.still ? 1 : popIn(g.age / 90) * clamp((1 - g.q) / .22);
    if (size <= 0) return;
    local(g, away(g, g.start, g.headForward + .74), () => {
      c.scale(size, size);
      const u = r => { c.beginPath(); c.moveTo(.42, -r); c.lineTo(.12, -r); c.arc(.12, 0, r, -Math.PI / 2, Math.PI / 2, true); c.lineTo(.42, r); };
      c.lineCap = "butt";
      c.strokeStyle = pal.ink; c.lineWidth = .33; u(.3); c.lineTo(.42, .3); c.stroke();
      c.fillStyle = pal.ink; [-1, 1].forEach(s => { rounded(c, .36, s * .3 - .165, .13, .33, .04); c.fill(); });
      c.strokeStyle = g.colour; c.lineWidth = .23; u(.3); c.stroke();
      c.fillStyle = pal.surface; [-1, 1].forEach(s => { c.fillRect(.24, s * .3 - .115, .2, .23); });
    });
  },
};

// ---------- REACH ---------- (the head arrives beside the flag as the tick ends; "lat" is the side the flag is on)
const taken = g => g.still || g.age >= g.grabAt;

const reachTiles = { grabAt: 190,
  floor(g) {
    const { c, pal } = g;
    const spread = g.still ? 1 : easeOut(g.age / 130);
    c.globalAlpha = g.still ? 1 : fade(g.p);
    local(g, away(g, g.start, 1), () => {
      const half = lerp(.45, 1.47, spread);
      rounded(c, -.47, -half, .94, half * 2, .2); c.fillStyle = g.soft; c.fill(); c.strokeStyle = g.colour; c.lineWidth = .07; c.stroke();
      if (taken(g)) {
        const pop = g.still ? 1 : popIn((g.age - 190) / 110);
        c.translate(0, g.lat); c.scale(pop, pop);
        rounded(c, -.47, -.47, .94, .94, .2); c.fillStyle = g.colour; c.fill();
      }
    });
    if (taken(g)) { // the tick is drawn upright whichever way the snake drives
      const at = away(g, g.start, 1, g.lat); const pop = g.still ? 1 : popIn((g.age - 190) / 110);
      c.save(); c.translate(at.x, at.y); c.scale(g.cell * pop, g.cell * pop); c.lineCap = "round"; c.lineJoin = "round";
      c.strokeStyle = g.ink; c.lineWidth = .14; c.beginPath(); c.moveTo(-.22, .02); c.lineTo(-.06, .19); c.lineTo(.25, -.17); c.stroke(); c.restore();
    }
    c.globalAlpha = 1;
  } };

const reachBite = { grabAt: 200,
  row: [],
  lean(g) { return g.still ? 1 : g.age < 235 ? easeInOut((g.age - 50) / 185) : 1 - easeInOut((g.age - 260) / 160); },
  body(g, at) {
    const n = g.snake.length, l = this.lean(g), s = g.now;
    const bend = back => { const f = clamp(1 - back / 1.7); return away(g, at(s - back), -.12 * l * f, g.lat * .74 * l * f * f * (3 - 2 * f)); };
    this.row = Array.from({ length: n }, (_, i) => bend(i));
    return [...Array.from({ length: 12 }, (_, i) => bend(i * .15)), ...Array.from({ length: n - 1 }, (_, i) => bend(i + 1)).slice(1)];
  },
  snake(g, snake) {
    const { c, cell } = g; const l = this.lean(g);
    strokeBody(g.frame, snake.points, cell * .84, g.colour);
    paintScales(g.frame, { ...snake, points: this.row });
    const turn = Math.atan2(g.step.y, g.step.x) + g.lat * l * 1.2;
    const h = snake.points[0], mouth = { x: h.x + Math.cos(turn) * cell * .42, y: h.y + Math.sin(turn) * cell * .42 };
    paintHead(g.frame, { ...snake, points: [h], face: { facing: turn, looking: turn } }, g.colour);
    const bite = g.still ? 1 : clamp(1 - Math.abs(g.age - 215) / 100);
    if (bite > 0) { c.save(); c.translate(mouth.x, mouth.y); c.rotate(turn); c.scale(cell, cell); c.fillStyle = g.pal.ink; c.beginPath(); c.ellipse(-.02, 0, .13 * bite, .27 * bite, 0, 0, 7); c.fill(); c.restore(); }
    const left = g.still ? .72 : taken(g) ? 1 - clamp((g.age - 200) / 110) : 0;
    if (left > 0) badge(g, { x: mouth.x + Math.cos(turn) * cell * .3 * left, y: mouth.y + Math.sin(turn) * cell * .3 * left }, left, g.flagLabel);
  } };

function glove(g, c, open) {
  const { pal } = g;
  const parts = () => {
    c.beginPath(); c.roundRect(-.2, -.24, .4, .48, .16);
    [[-.17, -.22], [0, 0], [.17, .22]].forEach(([y, a]) => { const l = lerp(.12, .3, open); c.moveTo(.1, y); c.lineTo(.1 + Math.cos(a * open) * l, y + Math.sin(a * open) * l * 1.2); });
    const t = lerp(.12, .26, open); c.moveTo(-.02, -.2); c.lineTo(-.02 + t * .5, -.2 - t * .8);
  };
  c.strokeStyle = pal.ink; c.fillStyle = pal.ink; c.lineWidth = .255; parts(); c.stroke();
  c.strokeStyle = pal.surface; c.fillStyle = pal.surface; c.lineWidth = .16; parts(); c.stroke(); c.beginPath(); c.roundRect(-.2, -.24, .4, .48, .16); c.fill();
  c.beginPath(); c.roundRect(-.36, -.26, .14, .52, .05); outlined(c, g.soft, pal.ink, .05);
}
const reachGlove = { grabAt: 200,
  top(g) {
    const { c, cell, pal } = g;
    const out = g.still ? 1 : g.age < 170 ? easeOut((g.age - 10) / 160) : g.age < 225 ? 1 : 1 - easeInOut((g.age - 225) / 185);
    if (out <= .03) return;
    const shoulder = g.along(g.now - 1.05);
    const flag = away(g, g.start, 1, g.lat);
    const hand = { x: lerp(shoulder.x, flag.x, out), y: lerp(shoulder.y, flag.y, out) };
    const angle = Math.atan2(flag.y - shoulder.y, flag.x - shoulder.x), length = Math.hypot(hand.x - shoulder.x, hand.y - shoulder.y) / cell;
    c.save(); c.translate(shoulder.x, shoulder.y); c.rotate(angle); c.scale(cell, cell); c.lineCap = "butt";
    const from = .3, to = Math.max(from, length - .62);
    c.beginPath(); c.moveTo(from, 0); c.lineTo(to, 0); c.strokeStyle = pal.ink; c.lineWidth = .3; c.stroke(); c.strokeStyle = g.colour; c.lineWidth = .2; c.beginPath(); c.moveTo(from - .06, 0); c.lineTo(to, 0); c.stroke();
    c.restore();
    if (taken(g)) badge(g, { x: hand.x + Math.cos(angle) * cell * .06, y: hand.y + Math.sin(angle) * cell * .06 }, 1.05, g.flagLabel);
    c.save(); c.translate(hand.x, hand.y); c.rotate(angle); c.scale(cell * 1.05, cell * 1.05); c.lineCap = "round"; c.lineJoin = "round";
    const open = taken(g) ? .15 : 1;
    c.translate(taken(g) ? -.5 : -.14, 0);
    glove(g, c, open); c.restore();
  } };

const reachJump = { grabAt: 70,
  flight(g) { return g.still ? 1 : clamp((g.age - 70) / 230); },
  curve(g, f) {
    const flag = away(g, g.start, 1, g.lat), neck = g.along(g.now - 1);
    const mid = away(g, { x: (flag.x + neck.x) / 2, y: (flag.y + neck.y) / 2 }, -.25, g.lat * .75);
    const m = 1 - f; return { x: m * m * flag.x + 2 * m * f * mid.x + f * f * neck.x, y: m * m * flag.y + 2 * m * f * mid.y + f * f * neck.y };
  },
  floor(g) { if (taken(g) && (g.still || g.p < .8)) wasHere(g, away(g, g.start, 1, g.lat)); },
  top(g) {
    if (!taken(g)) return;
    const { c, cell } = g; const f = this.flight(g), e = easeInOut(f);
    for (let k = 1; k <= 4; k++) { const back = g.still ? k * .19 : e - k * .13; if (back <= .02 || back > .98) continue; const p = this.curve(g, g.still ? back : back); c.globalAlpha = g.still ? 1 : clamp(1.4 - f); circle(c, p.x, p.y, cell * (.1 - .014 * k), g.colour); c.globalAlpha = 1; }
    const gone = g.still ? 1 : clamp((EFFECT_END - g.age) / 60);
    const land = g.still ? .55 : clamp((g.age - 300) / 120);
    const at = this.curve(g, e);
    if (land > 0 && land < 1) { c.strokeStyle = g.pal.surface; c.lineWidth = cell * .08; c.globalAlpha = 1 - land * .6; c.beginPath(); c.arc(at.x, at.y, cell * lerp(.36, .62, land), 0, 7); c.stroke(); c.strokeStyle = g.colour; c.globalAlpha = 1; }
    badge(g, at, (1 + .4 * Math.sin(f * Math.PI)) * gone * (g.still ? .95 : 1), g.flagLabel);
  } };

export const looks = {
  dash: {
    a: { name: "Boost tiles", family: "Floor", icon: "keyboard_double_arrow_right", line: "The two tiles light up like boost pads. The second one is the extra tile.", fx: dashTiles,
      steps: ["Both steer right. One taps Dash.", "Two pads light up ahead.", "The snake lands on the second pad."] },
    b: { name: "Rubber snake", family: "Body", icon: "bolt", line: "The head shoots off, the body stretches thin and the tail snaps after it.", fx: dashRubber,
      steps: ["Both steer right. One taps Dash.", "The head goes first and the body stretches.", "The tail snaps back in place."] },
    c: { name: "Rocket tail", family: "Gadget", icon: "rocket_launch", line: "A rocket clips onto the tail, fires once and leaves puffs of smoke.", fx: dashRocket,
      steps: ["Both steer right. One taps Dash.", "The rocket fires behind the tail.", "Smoke stays where it took off."] },
    d: { name: "Bow wave", family: "Force", icon: "airwave", line: "The snake cuts through the floor like a speedboat, with waves on both sides.", fx: dashWake,
      steps: ["Both steer right. One taps Dash.", "The first wave opens at the head.", "Three waves mark the two tiles."] },
  },
  hook: {
    a: { name: "Conveyor belt", family: "Floor", icon: "conveyor_belt", line: "The lane turns into a moving belt and the apple rides in.", fx: hookBelt,
      steps: ["Both aim at the apple. One taps Hook.", "The belt covers the whole lane.", "The apple rides to the mouth."] },
    b: { name: "Snake tongue", family: "Body", icon: "phishing", line: "A forked tongue shoots out, grips the apple and pulls it in.", fx: hookTongue,
      steps: ["Both aim at the apple. One taps Hook.", "The tongue shoots out.", "It comes back with the apple."] },
    c: { name: "Fishing line", family: "Gadget", icon: "phishing", line: "A big hook on a line flies out, catches the apple and reels it in.", fx: hookLine,
      steps: ["Both aim at the apple. One taps Hook.", "The hook flies out on its line.", "The line reels the apple in."] },
    d: { name: "Magnet", family: "Force", icon: "phishing", line: "A horseshoe magnet pops up on the nose. The apple shakes loose and shoots over.", fx: hookMagnet,
      steps: ["Both aim at the apple. One taps Hook.", "The magnet pulls and the apple shakes.", "The apple speeds up on the way in."] },
  },
  reach: {
    a: { name: "Side tiles", family: "Floor", icon: "arrow_range", line: "The tile on each side of the head lights up. The one with the flag gets a check.", fx: reachTiles,
      steps: ["Drive past the flag. One taps Reach.", "Both side tiles light up.", "The flag's tile gets a check."] },
    b: { name: "Side bite", family: "Body", icon: "turn_slight_right", line: "The snake leans out, bites the flag and is back in its lane.", fx: reachBite,
      steps: ["Drive past the flag. One taps Reach.", "The head leans out.", "It bites the flag, then swings back."] },
    c: { name: "Glove", family: "Gadget", icon: "front_hand", line: "An arm with a white cartoon glove pops out and grabs the flag.", fx: reachGlove,
      steps: ["Drive past the flag. One taps Reach.", "The glove shoots out, fingers open.", "It grabs the flag and pulls it in."] },
    d: { name: "Jump aboard", family: "Force", icon: "flag", line: "The flag lets go of the floor and lands on the snake's back.", fx: reachJump,
      steps: ["Drive past the flag. One taps Reach.", "The flag jumps off its tile.", "It lands on the snake's back."] },
  },
};
// what Team B's panel shows when the third moment is almost over
export const teamB = { "dash-b": 110 };
export const usual = { dash: "bolt", hook: "phishing", reach: "front_hand" };
export const moments = {
  dash: { a: [-1, 75, 205], b: [-1, 100, 180], c: [-1, 80, 215], d: [-1, 95, 225] },
  hook: { a: [-1, 60, 165], b: [-1, 60, 160], c: [-1, 65, 165], d: [-1, 70, 170] },
  reach: { a: [-1, 120, 228], b: [-1, 130, 222], c: [-1, 95, 222], d: [-1, 170, 330] },
};
