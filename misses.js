// The same twelve looks when the call misses. Everything goes out empty and is gone within the effect time.
import { circle, lerp, popIn, paintSnake, paintHead, paintScales, strokeBody } from "./painter.js";
import { clamp, easeOut, easeInOut, local, rounded, outlined, away, tongueLine, hookShape, glove } from "./effects.js";

const HOLD = .42; // the moment the reduced motion picture shows
const part = g => g.still ? HOLD : g.p;
const swing = p => p < .42 ? easeOut(p / .42) : 1 - easeInOut((p - .42) / .56); // out, then back empty

function cross(c, x, y, size, colour, width = .11) {
  c.strokeStyle = colour; c.lineWidth = width;
  c.beginPath(); c.moveTo(x - size, y - size); c.lineTo(x + size, y + size); c.moveTo(x + size, y - size); c.lineTo(x - size, y + size); c.stroke();
}
function snapLines(c, reach, colour) { // three short lines: closed on thin air
  c.strokeStyle = colour; c.lineWidth = .07;
  [-.7, 0, .7].forEach(a => { c.beginPath(); c.moveTo(Math.cos(a) * reach, Math.sin(a) * reach); c.lineTo(Math.cos(a) * (reach + .2), Math.sin(a) * (reach + .2)); c.stroke(); });
}
function cloud(g, at, size, fill) {
  if (size <= 0) return;
  const lobes = [[-.7, .15, .75], [.05, -.35, .95], [.75, .2, .7], [0, .35, .8]];
  local(g, at, c => {
    c.fillStyle = g.pal.ink; lobes.forEach(([x, y, r]) => { c.beginPath(); c.arc(x * size, y * size, r * size + .045, 0, 7); c.fill(); });
    c.fillStyle = fill; lobes.forEach(([x, y, r]) => { c.beginPath(); c.arc(x * size, y * size, r * size, 0, 7); c.fill(); });
  });
}

// ---------- DASH ---------- (the snake keeps its normal pace)
const dashTiles = { floor(g) {
  const p = part(g), grow = popIn(clamp(p / .2)) * clamp((1 - p) / .3), broken = easeOut((p - .25) / .3);
  if (grow <= 0) return;
  local(g, away(g, g.start, 1.55), c => {
    c.scale(1, grow);
    rounded(c, -.46, -.86, .92, 1.72, .2); c.fillStyle = g.pal.board; c.fill();
    c.setLineDash([.2, .16]); c.strokeStyle = g.colour; c.lineWidth = .08; c.stroke(); c.setLineDash([]);
    c.lineWidth = .13; // the arrow snaps at its tip and the halves drop
    [-1, 1].forEach(s => { c.save(); c.translate(-.16 * broken, s * .2 * broken); c.rotate(s * .5 * broken); c.beginPath(); c.moveTo(-.2, s * .6); c.lineTo(.2, 0); c.stroke(); c.restore(); });
  });
} };

const dashRubber = {
  squeeze(g) { return Math.sin(clamp(part(g) * (g.still ? 1.2 : 1)) * Math.PI); },
  body(g, at) { const s = this.squeeze(g); return Array.from({ length: g.snake.length }, (_, i) => at(g.now - i * (1 - .3 * s))); },
  snake(g, snake) {
    const { c, cell } = g, s = this.squeeze(g), points = snake.points, steps = 80;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps * (points.length - 1), j = Math.min(Math.floor(k), points.length - 2), waves = Math.abs(Math.sin(k * Math.PI));
      circle(c, lerp(points[j].x, points[j + 1].x, k - j), lerp(points[j].y, points[j + 1].y, k - j), cell * .42 * (1 + .3 * s * waves), g.colour);
    }
    paintScales(g.frame, snake); paintHead(g.frame, snake, g.colour);
  },
};

const dashRocket = { floor(g) {
  const p = part(g), { pal } = g;
  const life = clamp((p - .12) / .8);
  if (life > 0 && life < 1) cloud(g, away(g, g.tail, -.95 - life * .35, -.1 - life * .3), .27 * (life < .6 ? .5 + life * .9 : 1.04 * (1 - life) / .4), pal.ink);
  const on = clamp(p / .1) * clamp((1 - p) / .25), spark = p < .22 ? Math.sin(p / .22 * Math.PI) : 0;
  local(g, g.tail, c => {
    c.translate(-.3, 0); c.rotate(-.5 * easeInOut((p - .2) / .3)); c.translate(.3, 0); // it sags after one cough
    if (spark > .05) { c.beginPath(); c.moveTo(-.5, -.2); c.quadraticCurveTo(-.6, -.2, -.5 - .4 * spark, 0); c.quadraticCurveTo(-.6, .2, -.5, .2); c.closePath(); outlined(c, g.colour, pal.ink, .05); }
    c.scale(1, on);
    if (on > 0) { c.beginPath(); c.moveTo(-.3, -.27); c.lineTo(-.58, -.38); c.lineTo(-.58, .38); c.lineTo(-.3, .27); c.closePath(); outlined(c, pal.ink, pal.ink, .06); }
  });
} };

const dashWake = { floor(g) {
  const p = part(g), apart = easeOut((p - .22) / .6), thin = clamp((1 - p) / .5);
  local(g, away(g, g.start, .75), c => {
    c.fillStyle = g.colour;
    [-1, 1].forEach(s => { // one small wave that splits down the middle
      c.save(); c.translate(-.25 * apart, s * .34 * apart); c.rotate(s * .55 * apart);
      const w = .62 * clamp(p / .15), t = .24 * thin;
      c.beginPath(); c.moveTo(-w * .9, s * w); c.quadraticCurveTo(.4, s * w * .8, .4, 0); c.lineTo(.4 - t, 0); c.quadraticCurveTo(.4 - t * 1.5, s * w * .7, -w * .9, s * w); c.closePath(); c.fill();
      if (p > .3) { c.beginPath(); c.arc(.42, s * .36, .09 * thin, 0, 7); c.fill(); }
      c.restore();
    });
  });
} };

// ---------- HOOK ---------- (out to "reach", which is five tiles or the first thing in the way)
const hookBelt = { floor(g) {
  const p = part(g), start = .55, end = start + (g.reach + .5 - start) * swing(p);
  if (end - start < .3) return;
  local(g, g.start, c => {
    rounded(c, start, -.47, end - start, .94, .18); c.fillStyle = g.pal.board; c.fill();
    c.save(); c.clip(); c.strokeStyle = g.colour; c.lineWidth = .1; c.globalAlpha = .45;
    for (let x = start + .3; x < g.reach + 1; x += .62) { c.beginPath(); c.moveTo(x + .16, -.24); c.lineTo(x - .06, 0); c.lineTo(x + .16, .24); c.stroke(); }
    c.restore();
    c.setLineDash([.24, .18]); c.strokeStyle = g.colour; c.lineWidth = .08; rounded(c, start, -.47, end - start, .94, .18); c.stroke(); c.setLineDash([]);
    if (end - start > 1) { rounded(c, end - .95, -.42, .9, .84, .16); c.fillStyle = g.pal.board; c.fill(); cross(c, end - .5, 0, .19, g.pal.ink); }
  });
} };

const hookTongue = { top(g) {
  const p = part(g), { pal } = g, snout = g.headForward + .4, tip = lerp(snout, g.reach - .1, swing(p));
  if (tip - snout < .25) return;
  const limp = g.still ? .16 : p < .42 ? .1 * (1 - p / .42) : .3 * clamp((p - .42) / .2), shut = p < .36 ? 1 : .35;
  local(g, g.start, c => {
    c.fillStyle = pal.ink; c.beginPath(); c.ellipse(snout - .02, 0, .13, .2, 0, 0, 7); c.fill();
    c.beginPath(); c.rect(snout - .1, -2, 20, 4); c.clip();
    const fork = () => { c.beginPath(); [-1, 1].forEach(s => { c.moveTo(tip - .3, 0); c.bezierCurveTo(tip - .12, 0, tip - .16, s * .4 * shut, tip + .2, s * .43 * shut); }); };
    c.strokeStyle = pal.ink; c.lineWidth = .29; tongueLine(c, snout, tip - .28, limp); c.stroke(); c.lineWidth = .23; fork(); c.stroke();
    c.strokeStyle = g.soft; c.lineWidth = .19; tongueLine(c, snout, tip - .28, limp); c.stroke(); c.lineWidth = .13; fork(); c.stroke();
    c.strokeStyle = g.colour; c.lineWidth = .04; tongueLine(c, snout + .12, tip - .36, limp); c.stroke();
    if (p > .34 && p < .62) { c.translate(tip + .1, 0); snapLines(c, .3, pal.ink); }
  });
} };

const hookLine = { top(g) {
  const p = part(g), { pal } = g, snout = g.headForward + .46, at = lerp(snout + .4, g.reach, swing(p));
  if (!g.still && p > .96) return;
  const slack = g.still ? .3 : p < .42 ? .3 * (1 - p / .42) : .42 * clamp((p - .42) / .18), tumble = g.still ? .7 : 1.5 * easeOut((p - .36) / .4);
  local(g, g.start, c => {
    c.beginPath(); c.rect(snout - .03, -2, 20, 4); c.clip();
    const eye = at - 1;
    if (eye > snout) { c.strokeStyle = g.colour; c.lineWidth = .1; tongueLine(c, snout, eye - .06, slack); c.stroke(); }
    c.translate(eye, 0); c.rotate(tumble); c.translate(1.04, 0); // it swings round its eye with nothing on it
    c.strokeStyle = pal.board; c.lineWidth = .21; hookShape(c);
    c.strokeStyle = pal.ink; c.lineWidth = .115; hookShape(c);
    c.beginPath(); c.arc(-1.04, 0, .09, 0, 7); c.fillStyle = pal.board; c.fill(); c.lineWidth = .07; c.stroke();
  });
} };

const hookMagnet = {
  floor(g) {
    const p = part(g), near = g.headForward + 1.38; if (p > .75) return;
    local(g, g.start, c => {
      c.lineWidth = .1; c.strokeStyle = g.colour;
      [0, 1, 2].forEach(k => { // the pull reaches out, breaks up and finds nothing
        const x = near + .1 + k * .62 + p * .5, h = .26 + k * .06; if (x > g.reach + .3) return;
        c.globalAlpha = clamp((.8 - p) / .35); c.setLineDash([.14 - k * .03, .1 + k * .06]);
        c.beginPath(); c.arc(x + .34, 0, h + .16, Math.PI - .8, Math.PI + .8); c.stroke();
      });
      c.setLineDash([]); c.globalAlpha = 1;
    });
  },
  top(g) {
    const p = part(g), { pal } = g, size = popIn(clamp(p / .18)) * clamp((1 - p) / .18), droop = 1.15 * easeInOut((p - .28) / .35);
    if (size <= 0) return;
    local(g, away(g, g.start, g.headForward + .5), c => {
      c.rotate(droop); c.translate(.24, 0); c.scale(size, size); c.lineCap = "butt";
      const u = r => { c.beginPath(); c.moveTo(.42, -r); c.lineTo(.12, -r); c.arc(.12, 0, r, -Math.PI / 2, Math.PI / 2, true); c.lineTo(.42, r); };
      c.strokeStyle = pal.ink; c.lineWidth = .33; u(.3); c.stroke();
      c.fillStyle = pal.ink; [-1, 1].forEach(s => { rounded(c, .36, s * .3 - .165, .13, .33, .04); c.fill(); });
      c.strokeStyle = g.colour; c.lineWidth = .23; u(.3); c.stroke();
      c.fillStyle = pal.surface; [-1, 1].forEach(s => { c.fillRect(.24, s * .3 - .115, .2, .23); });
    });
  },
};

// ---------- REACH ---------- (the flag is one tile too far away, so it stays put)
const reachTiles = { floor(g) {
  const p = part(g), spread = easeOut(p / .4), shut = clamp((1 - p) / .16);
  const at = away(g, g.start, 1);
  local(g, at, c => {
    const half = lerp(.45, 1.47, spread) * shut; if (half < .05) return;
    rounded(c, -.47, -half, .94, half * 2, .2); c.fillStyle = g.pal.board; c.fill();
    c.setLineDash([.2, .16]); c.strokeStyle = g.colour; c.lineWidth = .08; c.stroke(); c.setLineDash([]);
    const pop = popIn(clamp((p - .3) / .18)) * shut;
    if (p > .3) [-1, 1].forEach(s => { c.save(); c.translate(0, s); c.scale(pop, pop); cross(c, 0, 0, .19, g.pal.ink); c.restore(); });
  });
} };

const reachBite = {
  row: [],
  lean(g) { const p = part(g); return g.still ? 1 : p < .5 ? easeInOut(p / .5) : 1 - easeInOut((p - .6) / .4); },
  body(g, at) {
    const l = this.lean(g), n = g.snake.length;
    const bend = back => { const f = clamp(1 - back / 1.7); return away(g, at(g.now - back), -.12 * l * f, g.lat * .74 * l * f * f * (3 - 2 * f)); };
    this.row = Array.from({ length: n }, (_, i) => bend(i));
    return [...Array.from({ length: 12 }, (_, i) => bend(i * .15)), ...Array.from({ length: n - 1 }, (_, i) => bend(i + 1)).slice(1)];
  },
  snake(g, snake) {
    const { c, cell } = g, l = this.lean(g), p = part(g), h = snake.points[0], turn = Math.atan2(g.step.y, g.step.x) + g.lat * l * 1.2;
    strokeBody(g.frame, snake.points, cell * .84, g.colour); paintScales(g.frame, { ...snake, points: this.row });
    paintHead(g.frame, { ...snake, points: [h], face: { facing: turn, looking: turn } }, g.colour);
    c.save(); c.translate(h.x, h.y); c.rotate(turn); c.scale(cell, cell); c.lineCap = "round";
    const open = g.still || p > .5 ? 0 : Math.sin(clamp(p / .5) * Math.PI);
    if (open > .1) { c.fillStyle = g.pal.ink; c.beginPath(); c.ellipse(.4, 0, .13 * open, .27 * open, 0, 0, 7); c.fill(); }
    if (g.still || (p > .48 && p < .78)) snapLines(c, .62, g.pal.ink); // teeth meet nothing
    c.restore();
  },
};

const reachGlove = { top(g) {
  const { c, cell, pal } = g, p = part(g), out = g.still ? 1 : p < .45 ? easeOut(p / .45) : p < .62 ? 1 : 1 - easeInOut((p - .62) / .36);
  if (out <= .03) return;
  const shoulder = g.along(g.now - 1.05), target = away(g, g.start, 1, g.lat);
  const hand = { x: lerp(shoulder.x, target.x, out), y: lerp(shoulder.y, target.y, out) };
  const angle = Math.atan2(target.y - shoulder.y, target.x - shoulder.x), length = Math.hypot(hand.x - shoulder.x, hand.y - shoulder.y) / cell;
  c.save(); c.translate(shoulder.x, shoulder.y); c.rotate(angle); c.scale(cell, cell); c.lineCap = "butt";
  const to = Math.max(.3, length - .5);
  c.beginPath(); c.moveTo(.3, 0); c.lineTo(to, 0); c.strokeStyle = pal.ink; c.lineWidth = .3; c.stroke(); c.strokeStyle = g.colour; c.lineWidth = .2; c.beginPath(); c.moveTo(.24, 0); c.lineTo(to, 0); c.stroke(); c.restore();
  c.save(); c.translate(hand.x, hand.y); c.rotate(angle); c.scale(cell * 1.05, cell * 1.05); c.lineCap = "round"; c.lineJoin = "round"; c.translate(-.14, 0);
  const shut = g.still || (p > .45 && p < .8);
  glove(g, c, shut ? .1 : 1); if (shut) snapLines(c, .5, pal.ink); // the fist closes on nothing
  c.restore();
} };

const reachJump = {
  hop(g) { const p = part(g); return g.still ? .8 : p < .5 ? Math.sin(p / .5 * Math.PI) : .35 * Math.abs(Math.sin((p - .5) / .3 * Math.PI)) * (p < .8 ? 1 : 0); },
  flagShift(g) { return -g.lat * .42 * this.hop(g); },
  mid(g) { // the flag hops on the spot, then lands back where it was
    const { c, cell } = g, p = part(g), h = this.hop(g); if (h < .15) return;
    const at = away(g, g.start, 1, g.lat * 2);
    c.save(); c.strokeStyle = g.colour; c.lineWidth = cell * .07; c.lineCap = "round"; c.globalAlpha = clamp((1 - p) / .3);
    [-1, 1].forEach(s => { c.beginPath(); c.arc(at.x, at.y, cell * .78, (s > 0 ? 0 : Math.PI) - .35, (s > 0 ? 0 : Math.PI) + .35); c.stroke(); });
    c.restore();
  },
};

export const misses = {
  dash: {
    a: { line: "One hollow pad comes up, its arrow snaps and it folds away.", steps: ["The pad comes up hollow.", "Its arrow snaps and it folds."], fx: dashTiles },
    b: { line: "The body bunches up like a spring, but the head never lets go.", steps: ["The body bunches up.", "It slides back out, no leap."], fx: dashRubber },
    c: { line: "The rocket coughs once, sags and drops a black puff.", steps: ["One cough and a small spark.", "The nozzle sags. Black smoke."], fx: dashRocket },
    d: { line: "One small ripple that splits and is gone.", steps: ["One ripple at the nose.", "It splits and fades out."], fx: dashWake },
  },
  hook: {
    a: { line: "A hollow belt rolls out, stops at a cross and rolls back.", steps: ["The belt rolls out hollow.", "Nothing to carry. It rolls back."], fx: hookBelt },
    b: { line: "The tongue snaps shut on nothing and comes back limp.", steps: ["The tongue shoots out.", "It snaps on air and goes limp."], fx: hookTongue },
    c: { line: "The hook swings round empty and comes back on a slack line.", steps: ["The hook flies out.", "It swings round, empty."], fx: hookLine },
    d: { line: "The pull breaks up and the magnet droops.", steps: ["The magnet pulls at nothing.", "The waves break. It droops."], fx: hookMagnet },
  },
  reach: {
    a: { line: "Both side tiles come up hollow with a cross.", steps: ["Both tiles come up hollow.", "A cross in each. They close."], fx: reachTiles },
    b: { line: "The snake leans out and its teeth meet nothing.", steps: ["The head leans out.", "It snaps at air."], fx: reachBite },
    c: { line: "The glove shoots out and makes a fist round nothing.", steps: ["The glove shoots out.", "It closes on air."], fx: reachGlove },
    d: { line: "The flag hops on the spot and lands back where it was.", steps: ["The flag tries to jump.", "It drops back on its tile."], fx: reachJump },
  },
};
export const missMoments = {
  dash: { a: [75, 215], b: [90, 200], c: [55, 215], d: [70, 215] },
  hook: { a: [90, 200], b: [75, 215], c: [80, 235], d: [85, 235] },
  reach: { a: [90, 230], b: [110, 235], c: [90, 225], d: [105, 270] },
};
