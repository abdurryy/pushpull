// Export script: draws one still SVG per round mode into public/modes (#146). Run it with `npm run art`.
// Each still is the 24 × 12 board, 10 units per cell, in the token colours. The rules are in
// docs/visual-direction/mode-kit.md. The art is plain SVG text, so there is nothing to install.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { APPLE_ART, pickupColors } from "../src/views/pickupArt.js";

const COLUMNS = 24;
const ROWS = 12;
const CELL = 10;
const BODY_WIDTH = 8.4;   // 1 - 2 × --tile-inset (8 %) of a cell, like the live board
const MOVES = { U: { x: 0, y: -1 }, D: { x: 0, y: 1 }, L: { x: -1, y: 0 }, R: { x: 1, y: 0 } };
const OUTPUT = new URL("../public/modes/", import.meta.url);

// --- Colours: read from tokens.css, so the art follows the design tokens ---

function readTokens() {
  const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
  const tokens = {};
  for (const match of css.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    // The first value wins: later blocks (reduced motion) only change durations.
    if (!(match[1] in tokens)) tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

const tokens = readTokens();

// "--color-apple" -> "#C62828", following var(...) until a real value.
function colour(name) {
  const value = tokens[name.replace(/^--/, "")];
  const alias = value.match(/^var\(--([\w-]+)\)$/);
  return alias ? colour(alias[1]) : value;
}

const C = {
  board: colour("color-board"),
  dot: colour("color-board-dot"),
  ink: colour("color-ink"),
  muted: colour("color-muted"),
  surface: colour("color-surface"),
  sunken: colour("color-sunken"),
  team: { a: colour("color-team-a"), b: colour("color-team-b") },
  soft: { a: colour("color-team-a-soft"), b: colour("color-team-b-soft") },
};

// --- Cells and paths ---

function centre(cell) {
  return { x: (cell.x + 0.5) * CELL, y: (cell.y + 0.5) * CELL };
}

// A snake is written as its tail cell plus the moves its head made, for example "RRRUU".
// Returns the cells head first. Moves past an edge come back on the other side (Wraparound).
function snakeCells(tail, moves) {
  const cells = [tail];
  for (const letter of moves) {
    const last = cells[cells.length - 1];
    const step = MOVES[letter];
    cells.push({ x: (last.x + step.x + COLUMNS) % COLUMNS, y: (last.y + step.y + ROWS) % ROWS });
  }
  return { cells: cells.reverse(), heading: moves[moves.length - 1] };
}

// The body as one path. Where two cells sit on opposite edges, the line runs out of the board on one
// side and comes back in on the other, and the board's edge crops it.
function bodyPath(cells) {
  let path = "";
  cells.forEach(function addCellCB(cell, index) {
    const point = centre(cell);
    const before = cells[index - 1];
    if (!before) {
      path += `M${point.x} ${point.y}`;
      return;
    }
    const dx = cell.x - before.x;
    const dy = cell.y - before.y;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      const out = centre({ x: before.x - Math.sign(dx), y: before.y - Math.sign(dy) });
      const back = centre({ x: cell.x + Math.sign(dx), y: cell.y + Math.sign(dy) });
      path += `L${out.x} ${out.y}M${back.x} ${back.y}`;
    }
    path += `L${point.x} ${point.y}`;
  });
  return path;
}

// --- Shapes shared by every still ---

// The floor: the board colour with faint cell seams and a dot in every cell, drawn once as a pattern.
function floor() {
  return `<defs><pattern id="cell" width="${CELL}" height="${CELL}" patternUnits="userSpaceOnUse">`
    + `<path d="M${CELL} 0V${CELL}H0" fill="none" stroke="${C.dot}" stroke-width=".25" opacity=".32"/>`
    + `<circle cx="5" cy="5" r=".45" fill="${C.dot}"/></pattern>`
    + `<symbol id="apple" viewBox="0 0 32 32">${appleShapes()}</symbol></defs>`
    + `<rect width="${COLUMNS * CELL}" height="${ROWS * CELL}" fill="${C.board}"/>`
    + `<rect width="${COLUMNS * CELL}" height="${ROWS * CELL}" fill="url(#cell)"/>`;
}

// The same apple the board paints (pickupArt.js), as SVG paths.
function appleShapes() {
  return APPLE_ART.map(function shapeCB(shape) {
    const fill = shape.fill ? colour(pickupColors[shape.fill]) : "none";
    const stroke = shape.stroke ? ` stroke="${colour(pickupColors[shape.stroke])}" stroke-width="${shape.width}"` : "";
    return `<path d="${shape.d}" fill="${fill}"${stroke} stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join("");
}

function apple(x, y, size = 1) {
  const width = CELL * size;
  const point = centre({ x, y });
  return `<use href="#apple" x="${point.x - width / 2}" y="${point.y - width / 2}" width="${width}" height="${width}"/>`;
}

// A snake: its body line, a rounded snout on the head and two eyes looking where it goes.
function snake(team, tail, moves) {
  const { cells, heading } = snakeCells(tail, moves);
  const head = centre(cells[0]);
  const ahead = MOVES[heading];
  const side = { x: -ahead.y, y: ahead.x };
  const eyes = [-1, 1].map(function eyeCB(sign) {
    const x = head.x + ahead.x * 1.8 + side.x * 1.8 * sign;
    const y = head.y + ahead.y * 1.8 + side.y * 1.8 * sign;
    return `<circle cx="${x}" cy="${y}" r="1.45" fill="${C.surface}"/>`
      + `<circle cx="${x + ahead.x * 0.6}" cy="${y + ahead.y * 0.6}" r=".75" fill="${C.ink}"/>`;
  }).join("");
  const snout = `<ellipse cx="${head.x}" cy="${head.y}" rx="${ahead.x ? 5 : BODY_WIDTH / 2}" ry="${ahead.y ? 5 : BODY_WIDTH / 2}" fill="${C.team[team]}"/>`;
  return `<path d="${bodyPath(cells)}" fill="none" stroke="${C.team[team]}" stroke-width="${BODY_WIDTH}" stroke-linecap="round" stroke-linejoin="round"/>`
    + snout + eyes;
}

// A small chevron pointing one way: one player's stick, or an arrow on the board.
function chevronAt(point, direction, fill, size = 1.4) {
  const angle = { R: 0, D: 90, L: 180, U: -90 }[direction];
  return `<path d="M-2.2 -3.4 1.8 0 -2.2 3.4" fill="none" stroke="${fill}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`
    + ` transform="translate(${point.x} ${point.y}) rotate(${angle}) scale(${size})"/>`;
}

function chevron(x, y, direction, fill, size = 1.4) {
  return chevronAt(centre({ x, y }), direction, fill, size);
}

// A white badge above a cell, holding an ink symbol: a state that changes the controls.
function badge(x, y, symbol) {
  const point = centre({ x, y });
  return `<g transform="translate(${point.x} ${point.y}) scale(1.4)"><circle r="5.4" fill="${C.surface}" stroke="${C.ink}" stroke-width="1"/>${symbol}</g>`;
}

// --- The stills, one function per mode ---

// Double Snake: the two snakes meet head to head, both going for the same apple.
function doubleSnake() {
  return apple(11, 5) + apple(4, 2) + apple(19, 9)
    + snake("a", { x: 1, y: 9 }, "RRRRUUUURRRR")
    + snake("b", { x: 20, y: 10 }, "UUUUULLLLLL");
}

// A tally of five apple slots: the apples a team has, then empty rings for the rest.
function tally(team, firstX, eaten) {
  let shapes = `<rect x="${firstX * CELL + 1}" y="${CELL + 1}" width="${5 * CELL - 2}" height="${CELL - 2}" rx="4" fill="${C.soft[team]}"/>`;
  for (let slot = 0; slot < 5; slot += 1) {
    shapes += slot < eaten
      ? apple(firstX + slot, 1, 0.8)
      : `<circle cx="${(firstX + slot + 0.5) * CELL}" cy="${1.5 * CELL}" r="2.2" fill="none" stroke="${C.muted}" stroke-width="1"/>`;
  }
  return shapes;
}

// A team's start area: the soft team colour under the cells where a crashed snake comes back.
function startArea(team, x) {
  return `<rect x="${x * CELL + 1}" y="${4 * CELL + 1}" width="${3 * CELL - 2}" height="${4 * CELL - 2}" rx="4" fill="${C.soft[team]}"/>`;
}

// Orchard Sprint: apples everywhere, a start area for each team, and a race to five on the tallies.
function orchardSprint() {
  return startArea("a", 1) + startArea("b", 20)
    + tally("a", 2, 3) + tally("b", 17, 2)
    + apple(7, 4) + apple(9, 8) + apple(12, 3) + apple(13, 6) + apple(16, 9) + apple(17, 3) + apple(5, 10)
    + snake("a", { x: 2, y: 6 }, "RRRRRUU")
    + snake("b", { x: 21, y: 5 }, "LLLLDDDD");
}

// A gate on the rim, in the team's colour, on both sides of the board: where the snake leaves and where it comes back.
function rowGate(team, row) {
  const y = row * CELL - CELL;
  return `<rect x="0" y="${y}" width="2" height="${3 * CELL}" fill="${C.team[team]}"/>`
    + `<rect x="${COLUMNS * CELL - 2}" y="${y}" width="2" height="${3 * CELL}" fill="${C.team[team]}"/>`;
}

function columnGate(team, column) {
  const x = column * CELL - CELL;
  return `<rect x="${x}" y="0" width="${3 * CELL}" height="2" fill="${C.team[team]}"/>`
    + `<rect x="${x}" y="${ROWS * CELL - 2}" width="${3 * CELL}" height="2" fill="${C.team[team]}"/>`;
}

// Wraparound: each snake is cut by an edge. Team A leaves on the right and comes back on the left,
// Team B leaves at the bottom and comes back at the top.
function wraparound() {
  return rowGate("a", 4) + columnGate("b", 14)
    + apple(6, 4) + apple(18, 8)
    + snake("a", { x: 13, y: 4 }, "RRRRRRRRRRRRR")
    + snake("b", { x: 9, y: 7 }, "RRRRRDDDDDDD");
}

// In Sync: Team A's two sticks agree (two chevrons the same way), so its snake moves on.
// Team B's sticks disagree, so its snake waits one cell from an apple, with a pause badge.
function inSync() {
  const pause = `<path d="M-1.4 -2.4V2.4M1.4 -2.4V2.4" stroke="${C.ink}" stroke-width="1.5" stroke-linecap="round"/>`;
  return apple(15, 7) + apple(18, 3)
    + snake("a", { x: 2, y: 8 }, "RRRUUUURRRR")
    + `<g opacity=".9">${chevron(10, 3, "R", C.team.a)}${chevron(10, 5, "R", C.team.a)}</g>`
    + chevron(11, 4, "R", C.ink, 1.4)
    + snake("b", { x: 21, y: 10 }, "UUULLLLL")
    + chevron(16, 6, "U", C.team.b) + chevron(16, 8, "D", C.team.b)
    + badge(17, 5, pause);
}

// A checkpoint ring with one to three dots inside for its place in the order.
function checkpoint(x, y, order) {
  const point = centre({ x, y });
  const dots = Array.from({ length: order }, function dotCB(_, index) {
    const offset = (index - (order - 1) / 2) * 2.4;
    return `<circle cx="${point.x + offset}" cy="${point.y}" r="1" fill="${C.ink}"/>`;
  }).join("");
  return `<rect x="${x * CELL + 0.5}" y="${y * CELL + 0.5}" width="9" height="9" rx="2.5" fill="${C.surface}" stroke="${C.ink}" stroke-width="1.6"/>` + dots;
}

// The finish: a chequered 2 × 2 cell flag.
function finish(x, y) {
  let squares = `<rect x="${x * CELL}" y="${y * CELL}" width="20" height="20" rx="2.5" fill="${C.surface}" stroke="${C.ink}" stroke-width="1.2"/>`;
  for (let row = 0; row < 4; row += 1) {
    for (let column = row % 2; column < 4; column += 2) {
      squares += `<rect x="${x * CELL + column * 5}" y="${y * CELL + row * 5}" width="5" height="5" fill="${C.ink}"/>`;
    }
  }
  return squares;
}

// Checkpoint Chase: a dashed route links the checkpoints in order to the finish. Team A heads for
// the third checkpoint, Team B is still on its way to the second.
function checkpointChase() {
  const route = [{ x: 4, y: 3 }, { x: 10, y: 8 }, { x: 15, y: 3 }, { x: 20.5, y: 7.5 }].map(centre)
    .map(function pointCB(point, index) { return `${index ? "L" : "M"}${point.x} ${point.y}`; }).join("");
  return `<path d="${route}" fill="none" stroke="${C.muted}" stroke-width="1.4" stroke-dasharray="3 3" stroke-linecap="round"/>`
    + checkpoint(4, 3, 1) + checkpoint(10, 8, 2) + checkpoint(15, 3, 3) + finish(20, 7)
    + snake("a", { x: 8, y: 10 }, "RRRRUUUUU")
    + snake("b", { x: 1, y: 6 }, "RRRRDDRR");
}

// Hot Apple: Team A carries the apple at its snout, a ring around it fills as the hold timer runs,
// and Team B's snake is right behind.
function hotApple() {
  const point = centre({ x: 12, y: 5 });
  const radius = 10;
  const end = { x: point.x + radius * Math.sin(Math.PI * 1.5), y: point.y - radius * Math.cos(Math.PI * 1.5) };
  const timer = `<circle cx="${point.x}" cy="${point.y}" r="${radius}" fill="${C.surface}" stroke="${C.soft.a}" stroke-width="3"/>`
    + `<path d="M${point.x} ${point.y - radius}A${radius} ${radius} 0 1 1 ${end.x} ${end.y}" fill="none" stroke="${C.team.a}" stroke-width="3" stroke-linecap="round"/>`;
  const heat = [-4, 0, 4].map(function heatCB(offset) {
    const x = point.x + offset;
    return `<path d="M${x} ${point.y - 13}q1.5 -2 0 -4q-1.5 -2 0 -4" fill="none" stroke="${C.muted}" stroke-width="1.2" stroke-linecap="round"/>`;
  }).join("");
  return snake("a", { x: 3, y: 9 }, "RRRRUUURRRR")
    + timer + apple(12, 5, 1.4) + heat
    + snake("b", { x: 21, y: 10 }, "UUULLLLLLL");
}

// Closing Walls: striped walls fill the outer ring, and a dashed line shows where the wall closes next,
// with arrows pointing in.
function closingWalls() {
  const stripes = `<pattern id="wall" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">`
    + `<rect width="4" height="4" fill="${C.sunken}"/><path d="M0 0V4" stroke="${C.muted}" stroke-width="1.2"/></pattern>`;
  const wall = `<path d="M0 0H240V120H0ZM20 20V100H220V20Z" fill="url(#wall)" fill-rule="evenodd"/>`
    + `<rect x="20" y="20" width="200" height="80" fill="none" stroke="${C.ink}" stroke-width="1"/>`;
  const next = `<rect x="35" y="35" width="170" height="50" rx="2" fill="none" stroke="${C.ink}" stroke-width="1.2" stroke-dasharray="3 2.5"/>`;
  const arrows = chevron(11, 2, "D", C.ink) + chevron(12, 9, "U", C.ink) + chevron(2, 6, "R", C.ink) + chevron(21, 5, "L", C.ink);
  return `<defs>${stripes}</defs>` + wall + next + arrows
    + apple(12, 6)
    + snake("a", { x: 4, y: 8 }, "RRRRUUU")
    + snake("b", { x: 19, y: 3 }, "LLLLDDDD");
}

// Switcheroo: a swap badge over Team A's snake, its two sticks pointing opposite ways,
// and the zigzag a swapped turn left behind. Team B steers normally.
function switcheroo() {
  const swap = `<path d="M-2.6 -1.3H2.4M1 -2.7 2.4 -1.3 1 .1M2.6 1.3H-2.4M-1 -.1-2.4 1.3-1 2.7" fill="none" stroke="${C.ink}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>`;
  return apple(16, 6) + apple(5, 5)
    + snake("a", { x: 2, y: 9 }, "RRUURRDDRRUUUU")
    + chevron(7, 4, "L", C.team.a) + chevron(9, 4, "R", C.team.a)
    + badge(8, 2, swap)
    + snake("b", { x: 21, y: 2 }, "DDDLLLLDD");
}

// --- Writing the files ---

const STILLS = {
  "double-snake": doubleSnake,
  "orchard-sprint": orchardSprint,
  wraparound,
  "in-sync": inSync,
  "checkpoint-chase": checkpointChase,
  "hot-apple": hotApple,
  "closing-walls": closingWalls,
  switcheroo,
};

function svg(content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COLUMNS * CELL} ${ROWS * CELL}">${floor()}${content}</svg>\n`;
}

mkdirSync(OUTPUT, { recursive: true });
for (const [id, draw] of Object.entries(STILLS)) {
  const file = new URL(`${id}.svg`, OUTPUT);
  const text = svg(draw());
  writeFileSync(file, text);
  console.log(`${id}.svg  ${(text.length / 1024).toFixed(1)} KB`);
}
