// The three chosen scoring effects: Coin flip, On fire and Count to five. A guide for boardPainter.js, not finished code.
// Every function gets g: the canvas context (c), one tile in pixels (cell), the palette (pal), the team's colours
// (colour, soft, ink), and a: the milliseconds since the head touched the tile. Points are canvas pixels.
import { circle, lerp, paintPickupArt, popIn } from "./boardPainter.js"; // these four helpers are already in that file
import { APPLE_ART } from "./pickupArt.js";

export const TOUCH = 100;   // the event comes at the start of the tick, and the head needs this long to touch the tile
export const DELAY = { dash: 300, hook: 400, reach: 400 }; // instead of TOUCH: the second tile of a Dash, and until the line or the glove is back
export const EFFECT = 420;  // --duration-effect
export const HOP = 150;     // the hot apple's jump from the floor to its ring
export const FIRE = 540;    // the flames are gone after this
export const HOLD = 1200;   // from the event until the winner screen, the same wait as after a crash
const COLUMNS = 16;

export const clamp = v => Math.min(1, Math.max(0, v));
export const easeOut = v => 1 - (1 - clamp(v)) ** 3;

// Draws in tiles instead of pixels, with the point as the middle.
function at(g, point, paint) {
  const { c, cell } = g;
  c.save(); c.translate(point.x, point.y); c.scale(cell, cell); c.lineCap = "round"; c.lineJoin = "round"; paint(c); c.restore();
}
function outlined(c, fill, ink, width) { c.strokeStyle = ink; c.lineWidth = width * 2; c.stroke(); c.fillStyle = fill; c.fill(); }
function label(g, c, words, size, colour) { c.fillStyle = colour; c.font = `700 ${size}px ${g.pal.numbers}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(words, 0, .02); }
function apple(g, point, size) { paintPickupArt(g.frame, point, g.cell * size * .0186, APPLE_ART); }

// 1. Coin flip. Drawn under both snakes. g.spot is the checkpoint, g.label its name ("A4") and g.own the way to
// the team's own side wall (-1 for Team A, 1 for Team B), so the two teams' coins never meet.
export function coin(g) {
  const p = g.still ? .5 : clamp(g.a / EFFECT), flight = clamp(p / .72);
  const rise = Math.min(1.5, g.spot.y / g.cell - 1.5); // lower near the top, so it stays below the scoreboard
  const x = g.own * 1.3 * easeOut(flight), y = -rise * Math.sin(Math.min(flight / .62, 1) * Math.PI / 2);
  const spot = { x: g.spot.x + x * g.cell, y: g.spot.y + y * g.cell };
  if (p >= .76) { // it bursts into eight short lines
    const k = (p - .76) / .24; if (k >= 1) return;
    at(g, spot, c => {
      c.strokeStyle = g.colour; c.lineWidth = .13 * (1 - k) + .02; c.beginPath();
      for (let i = 0; i < 8; i++) { const turn = (i + .5) * Math.PI / 4; c.moveTo(Math.cos(turn) * (.25 + .45 * k), Math.sin(turn) * (.25 + .45 * k)); c.lineTo(Math.cos(turn) * (.62 + .4 * k), Math.sin(turn) * (.62 + .4 * k)); }
      c.stroke();
    });
    return;
  }
  const turn = g.still ? 1 : Math.cos(g.a / 40), front = turn > 0;
  at(g, spot, c => {
    c.scale(Math.max(.12, Math.abs(turn)), 1); // the spin is only the width that changes
    c.beginPath(); c.arc(0, 0, .62, 0, 7); outlined(c, front ? g.soft : g.colour, g.pal.ink, .06);
    c.beginPath(); c.arc(0, 0, .47, 0, 7); c.strokeStyle = front ? g.colour : g.soft; c.lineWidth = .06; c.stroke();
    if (front) label(g, c, g.label, .5, g.pal.ink);
  });
}

// 2. On fire. Drawn over the body and under the ring. g.hold is the ring's middle, from appleHoldCentre.
export function fire(g) {
  const on = g.still ? 1 : clamp((g.a - HOP + 40) / 70) * clamp((FIRE - g.a) / 130), time = g.still ? 0 : g.a / 34, above = g.hold.y < g.head.y;
  const room = above ? clamp(Math.max(.5, g.hold.y / g.cell / 1.5)) : 1; // lower flames on the second row, where the screen ends
  if (!on) return;
  const tongues = [[-.62, -.55, .1], [-.34, -.95, 1.7], [0, -1.25, 3.1], [.34, -.95, 4.4], [.62, -.55, 5.9]];
  function flames(c, size) {
    c.beginPath(); c.moveTo(-.5 * size, .2);
    tongues.forEach(([x, y, offset], i) => {
      const lick = 1 + .14 * Math.sin(time + offset);
      c.quadraticCurveTo((x - .2) * size, y * .5 * size * on * room, x * size, y * size * lick * on * room);
      c.quadraticCurveTo((x + .1) * size, y * .45 * size * on * room, (x + .17) * size, (i < 4 ? -.42 : .1) * size * on);
    });
    c.quadraticCurveTo(.6 * size, .45 * size, 0, .46 * size); c.quadraticCurveTo(-.6 * size, .45 * size, -.5 * size, .2); c.closePath();
  }
  at(g, g.hold, c => {
    if (!above) c.scale(1, -1); // on the top row the ring hangs under the head, and the flames point down
    flames(c, 1.05); outlined(c, g.colour, g.pal.ink, .05);
    flames(c, .72); c.fillStyle = g.soft; c.fill();
  });
}
// The apple jumps from the floor to its ring. The game's own ring takes over after HOP.
export function appleHop(g) {
  const f = g.a / HOP, away = g.hold.y > g.head.y ? 1 : -1; if (g.still || f >= 1) return; // never over the eyes
  apple(g, { x: lerp(g.spot.x, g.hold.x, easeOut(f)), y: lerp(g.spot.y, g.hold.y, easeOut(f)) + away * Math.sin(f * Math.PI) * g.cell * .35 }, 1.6);
}

// 3. Count to five. Drawn on top of everything. Here a always counts from TOUCH, also after an ability. g.names is ["A1", … "A5"] in Checkpoint Chase, and empty in Orchard Sprint.
export function countToFive(g) {
  const headX = g.head.x / g.cell, headY = g.head.y / g.cell;
  const slide = Math.min(Math.max(headX, 2.9), COLUMNS - 2.9) - headX;  // near a side wall the arc moves inwards
  const lift = Math.min(.5, Math.abs(slide) * .5);                     // and a little away from the head
  const way = headY < 4 ? 1 : -1;                                      // in the top four rows it hangs below the head
  const cheer = g.still || g.a < 640 ? 0 : Math.sin(clamp((g.a - 640) / 220) * Math.PI) * .3;
  for (let i = 0; i < 5; i++) {
    const f = g.still ? 1 : clamp((g.a - 40 - i * 115) / 170); if (f <= 0) continue;
    const out = easeOut(f), angle = (162 - i * 36) * Math.PI / 180, size = (g.still ? 1 : popIn(f)) * (1 + cheer);
    const point = { x: (headX + (slide + Math.cos(angle) * 2.15) * out) * g.cell, y: (headY + way * (lift + Math.sin(angle) * 2.15) * out) * g.cell };
    at(g, point, c => {
      c.scale(size, size); c.beginPath(); c.arc(0, 0, .46, 0, 7); outlined(c, g.names ? g.colour : g.soft, g.pal.ink, .05);
      if (g.names) { c.beginPath(); c.arc(0, 0, .35, 0, 7); c.strokeStyle = g.soft; c.lineWidth = .04; c.stroke(); label(g, c, g.names[i], .44, g.ink); }
    });
    if (!g.names) apple(g, point, 1.6 * size);
  }
}
