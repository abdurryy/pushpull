// Four ways to show on the board that a missed ability is cooling down. "g.cool" runs from 0 (missed) to 1 (ready again).
import { circle, lerp, popIn, paintScales, strokeBody } from "./painter.js";
import { clamp, easeOut, local } from "./effects.js";

const READY_MS = 260; // the little "ready again" moment afterwards
const after = g => g.coolAge - g.coolMs;
const cooling = g => g.cool < 1;
const readyPart = g => clamp(after(g) / READY_MS);

// A: a clock ring on the floor round the tail
const ring = { floor(g) {
  const { c, cell, pal } = g, head = g.snake.points.at(-1);
  if (cooling(g)) {
    circle(c, head.x, head.y, cell * .8, g.soft);
    c.lineWidth = cell * .13; c.lineCap = "butt"; c.strokeStyle = g.colour; c.globalAlpha = .3; c.beginPath(); c.arc(head.x, head.y, cell * .78, 0, 7); c.stroke(); c.globalAlpha = 1;
    // it starts where the body leaves the ring, so the hidden part is the first bit
    const next = g.snake.points.at(-2), from = Math.atan2(next.y - head.y, next.x - head.x);
    c.strokeStyle = pal.ink; c.beginPath(); c.arc(head.x, head.y, cell * .78, from, from + g.cool * Math.PI * 2); c.stroke();
  } else if (readyPart(g) < 1) {
    const r = readyPart(g); c.globalAlpha = 1 - r; c.strokeStyle = g.colour; c.lineWidth = cell * .14; c.beginPath(); c.arc(head.x, head.y, cell * lerp(.78, 1.25, easeOut(r)), 0, 7); c.stroke(); c.globalAlpha = 1;
  }
} };

// B: the snake is the meter. It goes hollow and fills up again from the tail
const refill = {
  floor(g) {
    if (cooling(g) || readyPart(g) >= 1) return;
    const r = readyPart(g); g.c.globalAlpha = 1 - r; strokeBody(g.frame, g.snake.points, g.cell * lerp(.9, 1.35, easeOut(r)), g.colour); g.c.globalAlpha = 1;
  },
  over(g) {
    if (!cooling(g)) return;
    const { cell, pal } = g, points = g.snake.points, first = .55; // in tiles from the head
    let total = 0; const at = [0];
    for (let i = 1; i < points.length; i++) { total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y) / cell; at.push(total); }
    const place = d => { let i = 1; while (i < at.length - 1 && at[i] < d) i++; const f = clamp((d - at[i - 1]) / (at[i] - at[i - 1] || 1)); return { x: lerp(points[i - 1].x, points[i].x, f), y: lerp(points[i - 1].y, points[i].y, f) }; };
    const end = lerp(total, first, g.cool); if (end - first < .06) return;
    const hollow = [place(first), ...points.filter((_, i) => at[i] > first && at[i] < end), place(end)];
    strokeBody(g.frame, hollow, cell * .58, g.soft);
    paintScales({ ...g.frame, palette: { ...pal, teamInk: pal.team } }, { ...g.snake, points: [points[0], ...points.filter((_, i) => i && at[i] < end), place(end)] });
  },
};

// C: a badge with the ability's own icon rides on the snake's back
function badge(g, middle, icon, cool, size) {
  const { c, cell, pal } = g, r = cell * .56 * size; if (r <= 0) return;
  circle(c, middle.x, middle.y, r + cell * .1 * size, pal.ink);
  circle(c, middle.x, middle.y, r, pal.surface);
  c.save(); c.lineCap = "butt"; c.lineWidth = cell * .13 * size; c.strokeStyle = g.colour;
  c.beginPath(); c.arc(middle.x, middle.y, r - cell * .065 * size, -Math.PI / 2, -Math.PI / 2 + cool * Math.PI * 2); c.stroke();
  c.fillStyle = pal.ink; c.font = `${cell * .62 * size}px "Material Symbols Rounded"`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(icon, middle.x, middle.y + cell * .01); c.restore();
}
const tag = { over(g) {
  const back = (g.snake.length - 1) / 2 + .25, size = cooling(g) ? popIn(clamp(g.coolAge / 140)) : after(g) < 90 ? 1 + after(g) / 90 * .25 : 1.25 * (1 - clamp((after(g) - 90) / 150));
  const icons = g.double ? [[-.72, g.otherIcon, g.cool * .5], [.72, g.icon, g.cool]] : [[0, g.icon, g.cool]];
  icons.forEach(([shift, icon, cool]) => badge(g, g.along(g.now - back + shift), icon, cooling(g) ? cool : 1, g.still ? 1 : size));
} };

// D: the snake is worn out. Heavy eyelids that open bit by bit, and a drop of sweat on every tick
const tired = { over(g) {
  const { c, cell, pal } = g, head = g.snake.points[0], r = readyPart(g);
  if (!cooling(g) && r >= 1) return;
  local(g, head, () => {
    [-1, 1].forEach(s => {
      const x = .18, y = .18 * s;
      if (cooling(g)) { // the lid comes from behind, so the pupils still show where the team steers
        const edge = lerp(.045, -.15, g.cool);
        c.save(); c.beginPath(); c.arc(x, y, .155, 0, 7); c.clip(); c.fillStyle = g.colour; c.fillRect(x - .2, y - .2, .2 + edge, .4); c.restore();
        const half = Math.sqrt(Math.max(0, .15 ** 2 - edge ** 2)); c.strokeStyle = pal.ink; c.lineWidth = .05; c.beginPath(); c.moveTo(x + edge, y - half); c.lineTo(x + edge, y + half); c.stroke();
      } else { c.strokeStyle = pal.surface; c.lineWidth = .08 * (1 - r); c.beginPath(); c.arc(x, y, .16 + .1 * easeOut(r), 0, 7); c.stroke(); }
    });
    if (!cooling(g)) return;
    [0, 1, 2].forEach(k => { // one drop a tick, left and right in turn
      const life = g.still ? (k === 0 ? .45 : -1) : clamp((g.coolAge - 40 - k * 400) / 380); if (life <= 0 || life >= 1) return;
      const s = k % 2 ? 1 : -1, size = .19 * Math.min(1, life * 6) * clamp((1 - life) / .2); if (size < .03) return;
      c.save(); c.translate(-.15 - life * .75, s * (.58 + life * .4)); c.rotate(s * -.5);
      c.beginPath(); c.moveTo(size * 2.1, 0); c.quadraticCurveTo(size * .5, -size, -size * .2, -size); c.arc(-size * .2, 0, size, -Math.PI / 2, Math.PI / 2, true); c.quadraticCurveTo(size * .5, size, size * 2.1, 0); c.closePath();
      c.fillStyle = pal.surface; c.fill(); c.strokeStyle = pal.ink; c.lineWidth = .07; c.lineJoin = "round"; c.stroke(); c.restore();
    });
  });
} };

export const cooldowns = {
  a: { name: "Clock ring", line: "A ring on the floor round the tail fills up like the one on the phone.", fx: ring },
  b: { name: "Refill", line: "The snake goes hollow and fills up with colour from the tail.", fx: refill },
  c: { name: "Back badge", line: "A badge with the ability's icon and a ring on the snake's back.", fx: tag },
  d: { name: "Worn out", line: "Heavy eyelids that open bit by bit, and a drop of sweat on every tick.", fx: tired },
};
