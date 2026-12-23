// View helper: paints the game board on a canvas, one frame at a time (used by gameBoard.jsx).
// It only decides how the board looks. Where everything is comes from the model through GameBoard's props.
// Colours and timings are read from the design tokens, so the canvas follows design.md just like the CSS does.

import { APPLE_ART, CRATE_ART, REFILL_CRATE_ART, pickupColors } from "./pickupArt.js";
import { faceArt, placeSteeringMarks, steeringFootprints, steeringMark } from "./steeringMarks.js";

const pickupPaths = new WeakMap();
const DIRECTIONS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const ANGLES = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
const TURN_MS = 70;        // eyes and head turn most of the way to a new direction in about this long
const MAX_SLIDE = 2.5;     // a part that moved further than this (a new round) jumps instead of sliding
const RAIN_DROPS = 44;
const WIND_STREAKS = 10;

export function readPalette(element) {
  const style = getComputedStyle(element);
  function token(name) {
    return style.getPropertyValue(name).trim();
  }
  return {
    board: token("--color-board"),
    dot: token("--color-board-dot"),
    ink: token("--color-ink"),
    warning: token("--color-warning"),
    surface: token("--color-surface"),
    numbers: token("--font-numbers"),
    bold: token("--weight-bold"),
    display: token("--font-display"),
    displayWeight: token("--weight-display"),
    pickup: Object.fromEntries(Object.entries(pickupColors).map(function readColorCB([name, property]) {
      return [name, token(property)];
    })),
    bodyWidth: 1 - 2 * parseFloat(token("--tile-inset")) / 100,
    team: { a: token("--color-team-a"), b: token("--color-team-b") },
    teamSoft: { a: token("--color-team-a-soft"), b: token("--color-team-b-soft") },
    teamInk: { a: token("--color-team-a-ink"), b: token("--color-team-b-ink") },
    icons: token("--font-icons"),
    effectMs: parseFloat(token("--duration-effect")) || 0,   // bursts, the swallow bulge, the crash flash and shake
    popMs: parseFloat(token("--duration")) || 0,              // a new pickup popping in
    shake: parseFloat(token("--shake-distance")) || 0,
    burst: (parseFloat(token("--burst-distance")) || 0) / 100,
  };
}

// --- Small helpers ---

function lerp(from, to, progress) {
  return from + (to - from) * progress;
}

// A repeatable "random" number between 0 and 1 for raindrop number i, so the weather needs no stored particles.
function hash(index, salt) {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function circle(context, x, y, radius, colour) {
  context.fillStyle = colour;
  context.beginPath();
  context.arc(x, y, Math.max(radius, 0), 0, Math.PI * 2);
  context.fill();
}

// Draw a wrapped link on both edges. Clipping at the rim keeps the link off the middle of the board.
function strokeBody(frame, points, width, colour) {
  const { context, cell } = frame;
  if (points.length === 1) {
    circle(context, points[0].x, points[0].y, width / 2, colour);
    return;
  }
  context.strokeStyle = colour;
  context.lineWidth = width;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach(function lineToCB(point, index) {
    const before = points[index];
    const dx = point.x - before.x;
    const dy = point.y - before.y;
    const x = acrossSeam(dx, frame.boardWidth, cell);
    const y = acrossSeam(dy, frame.boardHeight, cell);
    if (x || y) {
      context.lineTo(point.x - x, point.y - y);
      context.moveTo(before.x + x, before.y + y);
    } else if (Math.hypot(dx, dy) > cell * 1.5) {
      context.moveTo(point.x, point.y);
      return;
    }
    context.lineTo(point.x, point.y);
  });
  context.stroke();
}

function acrossSeam(delta, span, unit) {
  return Math.abs(delta) > span / 2 && span - Math.abs(delta) <= unit * 1.5
    ? Math.sign(delta) * span
    : 0;
}

// A moving piece can be partially visible on both edges before its centre crosses.
function atWrappedPoint(frame, point, reach, paintCB) {
  const { context, boardWidth, boardHeight } = frame;
  const x = point.x < reach ? boardWidth : point.x > boardWidth - reach ? -boardWidth : 0;
  const y = point.y < reach ? boardHeight : point.y > boardHeight - reach ? -boardHeight : 0;
  paintCB();
  if (!x && !y) return;
  context.save();
  if (x) {
    context.translate(x, 0);
    paintCB();
    context.translate(-x, 0);
  }
  if (y) {
    context.translate(0, y);
    paintCB();
    if (x) {
      context.translate(x, 0);
      paintCB();
    }
  }
  context.restore();
}

// The centre of a cell, in canvas pixels.
function toPixels(frame, cell) {
  return { x: (cell.x + 0.5) * frame.cell, y: (cell.y + 0.5) * frame.cell };
}

// A curve from 0 to 1 that overshoots a little and settles, so new things pop in.
function popIn(progress) {
  const t = Math.min(Math.max(progress, 0), 1) - 1;
  return 1 + 2.7 * t * t * t + 1.7 * t * t;
}

// Follow the body from head to tail, taking the short route across a seam.
function pointAlong(frame, points, fraction) {
  const position = fraction * (points.length - 1);
  const index = Math.floor(position);
  const point = points[index];
  const next = points[index + 1];
  if (!next) return point;
  const dx = next.x - point.x;
  const dy = next.y - point.y;
  const stepX = dx - acrossSeam(dx, frame.boardWidth, frame.cell);
  const stepY = dy - acrossSeam(dy, frame.boardHeight, frame.cell);
  if (Math.hypot(stepX, stepY) > frame.cell * 1.5) return point;
  return {
    x: wrap(point.x + stepX * (position - index), frame.boardWidth),
    y: wrap(point.y + stepY * (position - index), frame.boardHeight),
  };
}

// Turns an angle a share of the way towards a target angle, the short way round.
function turnTowards(angle, target, share) {
  const difference = Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
  return angle + difference * share;
}

// --- Movement between ticks ---

function wrap(value, span) {
  return (value % span + span) % span;
}

function slidePoint(from, to, progress, board) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const stepX = dx - acrossSeam(dx, board.columns, 1);
  const stepY = dy - acrossSeam(dy, board.rows, 1);
  if (Math.abs(stepX) + Math.abs(stepY) > MAX_SLIDE) return to;
  // Cell positions refer to centres, which cross the rim half a cell beyond the last index.
  return {
    x: wrap(from.x + stepX * progress + 0.5, board.columns) - 0.5,
    y: wrap(from.y + stepY * progress + 0.5, board.rows) - 0.5,
  };
}

// Each body part slides from where it was on the last tick to where it is now, so the snake glides instead of jumping.
// A new tail part (after eating) starts where the old tail was.
function slideBody(before, now, progress, board) {
  if (!before || progress === 1) return now.body;
  const oldTail = before.body[before.body.length - 1];
  return now.body.map(function slideCB(cell, index) {
    return slidePoint(before.body[index] || oldTail, cell, progress, board);
  });
}

// --- Effects (design.md, Game feel) ---

// Effects that are still playing, each with its age in milliseconds. With reduced motion only the abilities show,
// each as one still picture held for a tick (#656), so a pull or a grab is still clear. An ability effect marked
// "hold" is always that still picture and stays as long as it is on the board, for the Browse modes examples (#657).
function runningEffects(memory, now, palette, calm) {
  const calmBoard = calm || !palette.effectMs;
  return memory.board.effects
    .map(function addAgeCB(effect) {
      const still = calmBoard || Boolean(effect.hold);
      return { ...effect, age: now - (memory.effectStarts.get(effect.id) ?? now), still };
    })
    .filter(function isRunningCB(effect) {
      if (effect.age < 0) return false;
      if (effect.still) return isAbilityEffect(effect) && (effect.hold || effect.age < memory.board.tickMs);
      return effect.age < palette.effectMs;
    });
}

// The board moves sideways a little after a crash, fading out (the shake from the Game feel table).
function shakeOffset(frame, effects) {
  const crash = effects.find(function isCrashCB(effect) { return effect.kind === "crash"; });
  if (!crash) return 0;
  const left = 1 - crash.age / frame.palette.effectMs;
  return Math.sin(crash.age / 25) * frame.palette.shake * frame.pixelRatio * left;
}

// A ring and flying dots in the team colour, for eating and crate openings. Fully visible for the first half, then fading.
function paintBurst(frame, effect) {
  const { context, palette, cell } = frame;
  const progress = effect.age / palette.effectMs;
  const lucky = Boolean(effect.outcome);
  if (progress >= 1 || (!lucky && effect.kind !== "eat")) return;
  const centre = toPixels(frame, effect);
  const colour = palette.team[effect.team];
  const dots = lucky ? 0 : 6;
  // Crate openings start outside the face so the eyes stay visible.
  const ringStart = lucky ? 0.52 : 0.25;
  const dotStart = 0.3;
  context.globalAlpha = progress < 0.5 ? 1 : 2 - progress * 2;
  context.strokeStyle = colour;
  context.lineWidth = cell * 0.1;
  context.beginPath();
  context.arc(centre.x, centre.y, cell * lerp(ringStart, 0.85, progress), 0, Math.PI * 2);
  context.stroke();
  for (let index = 0; index < dots; index += 1) {
    const angle = (index / dots) * Math.PI * 2;
    const distance = cell * lerp(dotStart, 0.3 + palette.burst, progress);
    circle(context, centre.x + Math.cos(angle) * distance, centre.y + Math.sin(angle) * distance, cell * 0.09 * (1 - progress * 0.5), colour);
  }
  context.globalAlpha = 1;
}

// --- Shared steering moments (#149): marks at the head when teammates pull apart or push together ---

// Tug: comic strain lines on both sides of the head, across the pull, where the input chevrons never are.
// Three short ink lines a side fan out, shiver once and fade. Ink, like a crash, because it is a mistake.
function paintTug(frame, mark) {
  const { context, cell } = frame;
  const shiver = Math.sin(mark.progress * Math.PI * 2) * cell * 0.05;
  const inner = cell * lerp(0.6, 0.72, mark.progress);
  const length = cell * 0.24;
  [1, -1].forEach(function paintSideCB(sign) {
    [-1, 0, 1].forEach(function paintLineCB(fan) {
      // Each line leans along the pull a little, so the three fan out from the head.
      const lean = fan * 0.45;
      const out = { x: mark.side.x * sign + mark.step.x * lean, y: mark.side.y * sign + mark.step.y * lean };
      const size = Math.hypot(out.x, out.y);
      const unit = { x: out.x / size, y: out.y / size };
      const from = { x: mark.centre.x + unit.x * inner + mark.step.x * shiver, y: mark.centre.y + unit.y * inner + mark.step.y * shiver };
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.lineTo(from.x + unit.x * length, from.y + unit.y * length);
      context.stroke();
    });
  });
}

// In sync: one chevron for each teammate starts apart, beyond the input chevrons, and they slide together into
// one bigger chevron ahead of the head, in the team colour, so the two players see their pushes become one.
function paintSync(frame, mark) {
  const { context, cell } = frame;
  const join = Math.min(mark.progress * 2.5, 1);
  const ahead = cell * lerp(1.45, 1.7, mark.progress);
  const size = cell * lerp(0.2, 0.3, join);
  context.lineWidth = cell * 0.13;
  [1, -1].forEach(function paintTeammateCB(sign) {
    const apart = cell * 0.45 * (1 - join) * sign;
    const tip = { x: mark.centre.x + mark.step.x * ahead + mark.side.x * apart, y: mark.centre.y + mark.step.y * ahead + mark.side.y * apart };
    context.beginPath();
    context.moveTo(tip.x - mark.step.x * size + mark.side.x * size, tip.y - mark.step.y * size + mark.side.y * size);
    context.lineTo(tip.x, tip.y);
    context.lineTo(tip.x - mark.step.x * size - mark.side.x * size, tip.y - mark.step.y * size - mark.side.y * size);
    context.stroke();
  });
}

const ACTION_PAINTERS = { tug: paintTug, sync: paintSync };

// Tug and sync marks: short, on the floor, fully visible for the first half of --duration-effect and then fading.
function paintAction(frame, effect, snakes) {
  const paint = ACTION_PAINTERS[effect.kind];
  const snake = snakes.find(function isActingTeamCB(candidate) { return candidate.team === effect.team; });
  const progress = effect.age / frame.palette.effectMs;
  if (!paint || !snake || progress >= 1) return;
  const step = DIRECTIONS[effect.direction] || DIRECTIONS[snake.heading] || DIRECTIONS.right;
  const { context, cell, palette } = frame;
  context.globalAlpha = progress < 0.5 ? 1 : 2 - progress * 2;
  context.strokeStyle = effect.kind === "tug" ? palette.ink : palette.team[effect.team];
  context.lineWidth = cell * 0.1;
  context.lineCap = "round";
  context.lineJoin = "round";
  paint(frame, { centre: toPixels(frame, effect), step, side: { x: -step.y, y: step.x }, progress, effect, snake });
  context.globalAlpha = 1;
}

// --- Team abilities (#656): Dash, Hook and Reach, each with a hit, a miss and the cooldown after a miss ---
// The shapes and timings come from the chosen designs (design C of each). Each painter draws in a "local" space where
// x runs along the snake's direction, y across it, and one unit is one cell. "t" is the time into the effect on the
// timeline the designs were drawn for, so the drawings keep their timing when --duration-effect changes.
// With reduced motion each effect is one still picture ("still"), held for one tick.

const DESIGN_MS = 420;        // the effect length the designs were timed for (--duration-effect)
const MISS_STILL = 0.42;      // the moment of a miss the reduced-motion picture shows
const READY_POP_MS = 240;     // the "ready again" pop after a cooldown, on the designs' timeline
const ABILITY_KINDS = ["dash", "hook", "reach", "action-miss", "action-clash"];

function isAbilityEffect(effect) {
  return ABILITY_KINDS.includes(effect.kind) && Boolean(effect.team);
}

function easeInOut(progress) {
  const value = clamp(progress);
  return value < 0.5 ? 2 * value * value : 1 - (2 - 2 * value) ** 2 / 2;
}

// A point "forward" cells along the step and "across" cells to the side of another point.
function offsetPoint(frame, point, step, forward, across = 0) {
  return {
    x: point.x + frame.cell * (step.x * forward - step.y * across),
    y: point.y + frame.cell * (step.y * forward + step.x * across),
  };
}

// Draws with the canvas turned to face "step" and scaled to cells, so the shapes keep the designs' numbers.
function inLocalSpace(frame, point, step, paintCB) {
  const { context, cell } = frame;
  context.save();
  context.translate(point.x, point.y);
  context.rotate(Math.atan2(step.y, step.x));
  context.scale(cell, cell);
  context.lineCap = "round";
  context.lineJoin = "round";
  paintCB(context);
  context.restore();
}

function outlined(context, fill, ink, width) {
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = ink;
  context.lineWidth = width;
  context.stroke();
}

// A point a number of cells behind the head, along the body.
function bodyPoint(frame, snake, cellsBack) {
  const last = snake.points.length - 1;
  return last ? pointAlong(frame, snake.points, Math.min(1, cellsBack / last)) : snake.points[0];
}

// The tail and the direction the body leaves it in, so the rocket clips on straight even on a bent snake.
function tailOf(snake) {
  const tail = snake.points[snake.points.length - 1];
  const before = snake.points[snake.points.length - 2] ?? tail;
  const size = Math.hypot(before.x - tail.x, before.y - tail.y) || 1;
  return { point: tail, step: { x: (before.x - tail.x) / size, y: (before.y - tail.y) / size } };
}

// Everything an ability painter needs about its effect, its snake and how far it has come.
function abilityMark(frame, effect, snakes, board, effects) {
  const snake = snakes.find(function isActingTeamCB(candidate) { return candidate.team === effect.team; });
  if (!snake) return null;
  const { palette, cell } = frame;
  const step = DIRECTIONS[effect.direction] || DIRECTIONS[snake.heading] || DIRECTIONS.right;
  const start = toPixels(frame, effect);
  const head = snake.points[0];
  const still = Boolean(effect.still);
  const progress = still ? 1 : clamp(effect.age / palette.effectMs);
  return {
    frame, effect, snake, board, effects, step, start, still, progress,
    t: progress * DESIGN_MS,
    // How far the tick has come: the hook's apple lands one tile ahead as the head arrives.
    tick: still ? 1 : clamp(effect.age / board.tickMs),
    headForward: ((head.x - start.x) * step.x + (head.y - start.y) * step.y) / cell,
    colour: palette.team[effect.team],
    soft: palette.teamSoft[effect.team],
  };
}

// How many cells ahead of the effect's start a cell is, along the step.
function cellsAhead(mark, cell) {
  const point = toPixels(mark.frame, cell);
  return ((point.x - mark.start.x) * mark.step.x + (point.y - mark.start.y) * mark.step.y) / mark.frame.cell;
}

// Reduced motion: a dashed ring marks the tile the apple came from.
function paintWasHere(frame, point) {
  const { context, cell, palette } = frame;
  context.save();
  context.setLineDash([cell * 0.13, cell * 0.1]);
  context.strokeStyle = palette.ink;
  context.lineWidth = cell * 0.06;
  context.globalAlpha = 0.6;
  context.beginPath();
  context.arc(point.x, point.y, cell * 0.36, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

// --- Dash: Rocket tail ---

// One white puff of smoke with an ink edge, in local space.
function paintPuff(context, size, fill, ink) {
  const lobes = [[-0.7, 0.15, 0.75], [0.05, -0.35, 0.95], [0.75, 0.2, 0.7], [0, 0.35, 0.8]];
  context.fillStyle = ink;
  lobes.forEach(function inkCB([x, y, radius]) {
    context.beginPath();
    context.arc(x * size, y * size, radius * size + 0.045 * Math.min(1, size * 6), 0, Math.PI * 2);
    context.fill();
  });
  context.fillStyle = fill;
  lobes.forEach(function fillCB([x, y, radius]) {
    context.beginPath();
    context.arc(x * size, y * size, radius * size, 0, Math.PI * 2);
    context.fill();
  });
}

function paintNozzle(context, ink) {
  context.beginPath();
  context.moveTo(-0.3, -0.27);
  context.lineTo(-0.58, -0.38);
  context.lineTo(-0.58, 0.38);
  context.lineTo(-0.3, 0.27);
  context.closePath();
  outlined(context, ink, ink, 0.06);
}

// Hit: a rocket clips onto the tail, fires once and leaves white puffs where it took off.
function paintRocket(mark, memory) {
  const { frame, t, still, colour, soft } = mark;
  const { palette } = frame;
  const tail = tailOf(mark.snake);
  // The smoke stays where the tail was when the rocket fired.
  if (!memory.anchors.has(mark.effect.id)) memory.anchors.set(mark.effect.id, tail);
  const takeOff = memory.anchors.get(mark.effect.id);
  const power = still ? 1 : clamp(t / 45) * clamp((DESIGN_MS - t) / 130);
  [[-0.25, -0.42, 0.2, 0], [-0.8, 0.3, 0.25, 40], [-1.15, -0.34, 0.17, 80]].forEach(function puffCB([x, y, radius, late]) {
    const life = still ? 0.45 : clamp((t - late) / 340);
    if (life <= 0 || life >= 1) return;
    const size = radius * (life < 0.6 ? 0.75 + life * 0.8 : 1.23 * (1 - life) / 0.4);
    inLocalSpace(frame, offsetPoint(frame, takeOff.point, takeOff.step, x - life * 0.45, y * (1 + life)), takeOff.step, function drawCB(context) {
      paintPuff(context, size, palette.surface, palette.ink);
    });
  });
  inLocalSpace(frame, tail.point, tail.step, function drawRocketCB(context) {
    const flicker = still ? 1 : 1 + 0.14 * Math.sin(t / 14);
    const flame = 1.45 * power * flicker;
    if (flame > 0.05) {
      context.beginPath();
      context.moveTo(-0.45, -0.3);
      context.quadraticCurveTo(-0.7 - flame * 0.3, -0.42, -0.45 - flame, 0);
      context.quadraticCurveTo(-0.7 - flame * 0.3, 0.42, -0.45, 0.3);
      context.closePath();
      outlined(context, colour, palette.ink, 0.05);
      context.beginPath();
      context.moveTo(-0.45, -0.15);
      context.quadraticCurveTo(-0.5 - flame * 0.25, -0.22, -0.45 - flame * 0.58, 0);
      context.quadraticCurveTo(-0.5 - flame * 0.25, 0.22, -0.45, 0.15);
      context.closePath();
      context.fillStyle = soft;
      context.fill();
    }
    // The nozzle clips on and off.
    context.scale(1, clamp(power * 1.6));
    paintNozzle(context, palette.ink);
  });
}

// Miss: the rocket coughs once, sags and drops a black puff.
function paintRocketMiss(mark) {
  const { frame, still, colour } = mark;
  const { palette } = frame;
  const progress = still ? MISS_STILL : mark.progress;
  const tail = tailOf(mark.snake);
  const life = clamp((progress - 0.12) / 0.8);
  if (life > 0 && life < 1) {
    const size = 0.27 * (life < 0.6 ? 0.5 + life * 0.9 : 1.04 * (1 - life) / 0.4);
    inLocalSpace(frame, offsetPoint(frame, tail.point, tail.step, -0.95 - life * 0.35, -0.1 - life * 0.3), tail.step, function cloudCB(context) {
      paintPuff(context, size, palette.ink, palette.ink);
    });
  }
  const on = clamp(progress / 0.1) * clamp((1 - progress) / 0.25);
  const spark = progress < 0.22 ? Math.sin(progress / 0.22 * Math.PI) : 0;
  inLocalSpace(frame, tail.point, tail.step, function drawRocketCB(context) {
    // It sags after one cough.
    context.translate(-0.3, 0);
    context.rotate(-0.5 * easeInOut((progress - 0.2) / 0.3));
    context.translate(0.3, 0);
    if (spark > 0.05) {
      context.beginPath();
      context.moveTo(-0.5, -0.2);
      context.quadraticCurveTo(-0.6, -0.2, -0.5 - 0.4 * spark, 0);
      context.quadraticCurveTo(-0.6, 0.2, -0.5, 0.2);
      context.closePath();
      outlined(context, colour, palette.ink, 0.05);
    }
    if (on <= 0) return;
    context.scale(1, on);
    paintNozzle(context, palette.ink);
  });
}

// --- Hook: Fishing line ---

// The wavy line from the snout to the hook's eye.
function lineTo(context, from, to, wave) {
  context.beginPath();
  context.moveTo(from, 0);
  const parts = 14;
  for (let index = 1; index <= parts; index += 1) {
    const share = index / parts;
    context.lineTo(lerp(from, to, share), Math.sin(share * Math.PI * 2) * wave * Math.sin(share * Math.PI));
  }
}

// The hook: the shank swings past the apple and the bend closes round its far side.
function hookShape(context) {
  context.beginPath();
  context.moveTo(-0.98, 0);
  context.bezierCurveTo(-0.7, -0.02, -0.55, -0.52, -0.05, -0.55);
  context.arc(0, 0, 0.55, -Math.PI * 0.53, Math.PI * 0.73);
  context.stroke();
  context.beginPath();
  context.moveTo(-0.36, 0.41);
  context.lineTo(-0.38, 0.6);
  context.stroke();
}

// A hook on a line, with its tip "at" cells ahead of the start. Whatever reaches the mouth is swallowed (the clip).
function paintLineAndHook(mark, at, wave, turnHook) {
  const { frame, colour } = mark;
  const { palette } = frame;
  const snout = mark.headForward + 0.46;
  inLocalSpace(frame, mark.start, mark.step, function drawCB(context) {
    context.beginPath();
    context.rect(snout - 0.03, -2, 20, 4);
    context.clip();
    const eye = at - 1;
    if (eye > snout) {
      context.strokeStyle = colour;
      context.lineWidth = 0.1;
      lineTo(context, snout, eye - 0.06, wave);
      context.stroke();
    }
    context.translate(at, 0);
    turnHook?.(context);
    context.strokeStyle = palette.board;
    context.lineWidth = 0.21;
    hookShape(context);
    context.strokeStyle = palette.ink;
    context.lineWidth = 0.115;
    hookShape(context);
    context.beginPath();
    context.arc(-1.04, 0, 0.09, 0, Math.PI * 2);
    context.fillStyle = palette.board;
    context.fill();
    context.lineWidth = 0.07;
    context.stroke();
  });
}

// How far ahead the hooked apple is: from its cell to one tile ahead, as the tick goes by.
function hookedAppleAt(mark) {
  const reach = cellsAhead(mark, mark.effect.apple);
  return lerp(reach, 1, easeInOut((mark.tick - 0.4) / 0.6));
}

// Hit: a big hook on a line flies out, catches the apple and reels it in.
function paintFishingLine(mark) {
  if (!mark.still && mark.tick >= 1) return;
  const snout = mark.headForward + 0.46;
  const target = mark.still ? cellsAhead(mark, mark.effect.apple) : hookedAppleAt(mark);
  const at = mark.still ? target : lerp(snout + 1, target, easeOut(mark.tick / 0.4));
  const wave = mark.still ? 0 : 0.3 * clamp(1 - mark.tick / 0.42);
  paintLineAndHook(mark, at, wave);
}

// The apple on its way in. It stands in for the board's apple until it lands. With reduced motion the apple is
// already eaten, so a dashed ring shows where it came from.
function paintHookedApple(mark) {
  if (mark.still) {
    paintWasHere(mark.frame, toPixels(mark.frame, mark.effect.apple));
    return;
  }
  if (mark.tick >= 1) return;
  const point = offsetPoint(mark.frame, mark.start, mark.step, hookedAppleAt(mark));
  paintPickup(mark.frame, { x: point.x / mark.frame.cell - 0.5, y: point.y / mark.frame.cell - 0.5 }, -Infinity, APPLE_ART);
}

// Miss: the hook flies out to five tiles or the first thing in the way, swings round empty and comes back on a slack line.
function paintHookMiss(mark) {
  const progress = mark.still ? MISS_STILL : mark.progress;
  if (!mark.still && progress > 0.96) return;
  const swing = progress < 0.42 ? easeOut(progress / 0.42) : 1 - easeInOut((progress - 0.42) / 0.56);
  const snout = mark.headForward + 0.46;
  const at = lerp(snout + 0.4, mark.effect.reach ?? 0, swing);
  const slack = mark.still ? 0.3 : progress < 0.42 ? 0.3 * (1 - progress / 0.42) : 0.42 * clamp((progress - 0.42) / 0.18);
  const tumble = mark.still ? 0.7 : 1.5 * easeOut((progress - 0.36) / 0.4);
  paintLineAndHook(mark, at, slack, function swingRoundEyeCB(context) {
    context.translate(-1, 0);
    context.rotate(tumble);
    context.translate(1, 0);
  });
}

// The tug when both teams hook the same apple: the apple and both hooks shake sideways, then let go.
function clashTug(t) {
  return t < 120 ? 0 : Math.sin((t - 120) / 28) * 0.13 * clamp((330 - t) / 60);
}

// The first team's direction: the apple shakes along it, and the other hook follows as far as it points the same way.
function clashStep(mark) {
  const first = mark.effects.find(function isClashCB(effect) { return effect.kind === "action-clash"; });
  return DIRECTIONS[first?.direction] || mark.step;
}

// Both teams hook the same apple: each hook flies out until 120 ms, tugs until 310 ms, then lets go. The apple stays.
function paintClashLine(mark) {
  const { t, still } = mark;
  const reach = cellsAhead(mark, mark.effect.apple ?? mark.effect);
  const snout = mark.headForward + 0.46;
  const shake = clashStep(mark);
  const tug = still ? 0 : clashTug(t) * (shake.x * mark.step.x + shake.y * mark.step.y);
  const letGo = still ? 0 : easeInOut((t - 310) / 110);
  let at = reach;
  if (!still) at = t < 120 ? lerp(snout + 1, reach, easeOut(t / 120)) : lerp(reach + tug, snout - 0.4, letGo);
  const wave = still ? 0 : t < 120 ? 0.3 * (1 - t / 120) : 0.22 * letGo;
  paintLineAndHook(mark, at, wave);
}

// The contested apple shakes with the tug. It stands in for the board's apple during the clash.
function paintClashApple(mark) {
  if (mark.effect.team !== "a" && mark.effects.some(effect => effect.kind === "action-clash" && effect.team === "a")) return;
  const shake = clashStep(mark);
  const tug = mark.still ? 0 : clashTug(mark.t);
  const apple = mark.effect.apple ?? mark.effect;
  paintPickup(mark.frame, { x: apple.x + shake.x * tug, y: apple.y + shake.y * tug }, -Infinity, APPLE_ART);
}

// --- Reach: Glove ---

// The white cartoon glove, fingers "open" from 0 (a fist) to 1, in local space.
function paintGloveShape(mark, context, open) {
  const { palette } = mark.frame;
  function parts() {
    context.beginPath();
    context.roundRect(-0.2, -0.24, 0.4, 0.48, 0.16);
    [[-0.17, -0.22], [0, 0], [0.17, 0.22]].forEach(function fingerCB([y, angle]) {
      const length = lerp(0.12, 0.3, open);
      context.moveTo(0.1, y);
      context.lineTo(0.1 + Math.cos(angle * open) * length, y + Math.sin(angle * open) * length * 1.2);
    });
    const thumb = lerp(0.12, 0.26, open);
    context.moveTo(-0.02, -0.2);
    context.lineTo(-0.02 + thumb * 0.5, -0.2 - thumb * 0.8);
  }
  context.strokeStyle = palette.ink;
  context.lineWidth = 0.255;
  parts();
  context.stroke();
  context.strokeStyle = palette.surface;
  context.fillStyle = palette.surface;
  context.lineWidth = 0.16;
  parts();
  context.stroke();
  context.beginPath();
  context.roundRect(-0.2, -0.24, 0.4, 0.48, 0.16);
  context.fill();
  context.beginPath();
  context.roundRect(-0.36, -0.26, 0.14, 0.52, 0.05);
  outlined(context, mark.soft, palette.ink, 0.05);
}

// The flag's badge in the glove: a white disc with its label, like the checkpoint on the board.
function paintFlagBadge(frame, point, size, label) {
  const { context, cell, palette } = frame;
  circle(context, point.x, point.y, cell * 0.36 * size, palette.surface);
  context.strokeStyle = palette.ink;
  context.lineWidth = cell * 0.065 * size;
  context.stroke();
  if (label) paintCheckpointLabel(frame, point, label, cell * 0.34 * size);
}

// The arm from the snake's side to the hand, and the glove on it. "reach" is how far out it is, from 0 to 1.
function paintArm(mark, reach, armEnd, drawHandCB) {
  const { frame, colour } = mark;
  const { context, cell, palette } = frame;
  const shoulder = bodyPoint(frame, mark.snake, 1.05);
  const target = toPixels(frame, mark.effect.target);
  const hand = { x: lerp(shoulder.x, target.x, reach), y: lerp(shoulder.y, target.y, reach) };
  const angle = Math.atan2(target.y - shoulder.y, target.x - shoulder.x);
  const length = Math.hypot(hand.x - shoulder.x, hand.y - shoulder.y) / cell;
  context.save();
  context.translate(shoulder.x, shoulder.y);
  context.rotate(angle);
  context.scale(cell, cell);
  context.lineCap = "butt";
  const to = Math.max(0.3, length - armEnd);
  context.beginPath();
  context.moveTo(0.3, 0);
  context.lineTo(to, 0);
  context.strokeStyle = palette.ink;
  context.lineWidth = 0.3;
  context.stroke();
  context.beginPath();
  context.moveTo(0.24, 0);
  context.lineTo(to, 0);
  context.strokeStyle = colour;
  context.lineWidth = 0.2;
  context.stroke();
  context.restore();
  drawHandCB(hand, angle);
}

// Hit: an arm with a white cartoon glove pops out, grabs the flag and pulls it in.
function paintGlove(mark) {
  const { t, still, frame } = mark;
  const reach = still ? 1 : t < 265 ? easeOut((t - 10) / 250) : t < 305 ? 1 : 1 - easeInOut((t - 305) / 112);
  if (reach <= 0.03) return;
  const taken = still || t >= 285;
  paintArm(mark, reach, 0.62, function drawHandCB(hand, angle) {
    if (taken) {
      paintFlagBadge(frame, { x: hand.x + Math.cos(angle) * frame.cell * 0.06, y: hand.y + Math.sin(angle) * frame.cell * 0.06 }, 1.05, mark.effect.label);
    }
    frame.context.save();
    frame.context.translate(hand.x, hand.y);
    frame.context.rotate(angle);
    frame.context.scale(frame.cell * 1.05, frame.cell * 1.05);
    frame.context.lineCap = "round";
    frame.context.lineJoin = "round";
    frame.context.translate(taken ? -0.5 : -0.14, 0);
    paintGloveShape(mark, frame.context, taken ? 0.15 : 1);
    frame.context.restore();
  });
}

// Three short ink lines round the fist: it closed on thin air.
function paintSnapLines(context, reach, ink) {
  context.strokeStyle = ink;
  context.lineWidth = 0.07;
  [-0.7, 0, 0.7].forEach(function lineCB(angle) {
    context.beginPath();
    context.moveTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
    context.lineTo(Math.cos(angle) * (reach + 0.2), Math.sin(angle) * (reach + 0.2));
    context.stroke();
  });
}

// Miss: the glove shoots out and makes a fist round nothing.
function paintGloveMiss(mark) {
  const { frame, still } = mark;
  const progress = still ? MISS_STILL : mark.progress;
  const reach = still ? 1 : progress < 0.45 ? easeOut(progress / 0.45) : progress < 0.62 ? 1 : 1 - easeInOut((progress - 0.62) / 0.36);
  if (reach <= 0.03 || !mark.effect.target) return;
  paintArm(mark, reach, 0.5, function drawHandCB(hand, angle) {
    const { context } = frame;
    context.save();
    context.translate(hand.x, hand.y);
    context.rotate(angle);
    context.scale(frame.cell * 1.05, frame.cell * 1.05);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.translate(-0.14, 0);
    const shut = still || (progress > 0.45 && progress < 0.8);
    paintGloveShape(mark, context, shut ? 0.1 : 1);
    if (shut) paintSnapLines(context, 0.5, frame.palette.ink);
    context.restore();
  });
}

// The painters for each effect, by layer: "floor" goes under the snakes, "apple" with the apples, "top" over the snakes.
function abilityPainters(effect) {
  if (effect.kind === "action-clash") return { apple: paintClashApple, top: paintClashLine };
  if (effect.kind === "action-miss") {
    return { dash: { floor: paintRocketMiss }, hook: { top: paintHookMiss }, reach: { top: paintGloveMiss } }[effect.actionId] ?? {};
  }
  return { dash: { floor: paintRocket }, hook: { apple: paintHookedApple, top: paintFishingLine }, reach: { top: paintGlove } }[effect.kind] ?? {};
}

function paintAbilities(frame, memory, layer, effects, snakes, board) {
  effects.filter(isAbilityEffect).forEach(function paintAbilityCB(effect) {
    const paint = abilityPainters(effect)[layer];
    const mark = paint && abilityMark(frame, effect, snakes, board, effects);
    if (!mark) return;
    frame.context.save();
    paint(mark, memory);
    frame.context.restore();
  });
}

// The board apples a hook or a clash is drawing itself right now, so they don't show twice.
function appleTakenByAbility(effects, apple) {
  return effects.some(function drawsAppleCB(effect) {
    const drawn = (effect.kind === "hook" && !effect.still) || effect.kind === "action-clash";
    const cells = [effect.apple, effect.to].filter(Boolean);
    return drawn && cells.some(cell => cell.x === apple.x && cell.y === apple.y);
  });
}

// --- Cooldown: Back badge ---
// While a missed ability rests, a badge with its icon and a filling ring rides on the snake's back. Both abilities
// resting show two badges. When it is ready again the badge pops and is gone. The ring fills smoothly over each tick,
// or once per tick with reduced motion. memory.cooldowns remembers each badge between frames.

function cooldownKey(team, id) {
  return team + ":" + id;
}

// Updates what each badge shows this frame from the slots on the board, and returns the badges to draw.
function cooldownBadges(frame, memory, board) {
  const { now, calm } = frame;
  const current = new Set();
  // The snapshot also holds its id, mode and events, so read only the two teams' slot lists.
  for (const team of ["a", "b"]) {
    (board.abilities?.[team] ?? []).forEach(function slotCB(slot, index) {
      const key = cooldownKey(team, slot.id);
      const seen = memory.cooldowns.get(key);
      if (slot.state !== "cooldown") {
        // A badge that was resting pops when its ability is ready again. A spent ability just disappears.
        if (seen && !seen.readyAt && slot.state !== "spent") seen.readyAt = now;
        if (seen && slot.state === "spent") memory.cooldowns.delete(key);
        return;
      }
      current.add(key);
      const progress = slot.cooldownProgress ?? 0;
      if (!seen || seen.readyAt) {
        memory.cooldowns.set(key, { team, icon: slot.icon, slot: index, progress, step: 0, changedAt: now, startedAt: now, readyAt: null });
      } else if (seen.progress !== progress) {
        Object.assign(seen, { step: progress - seen.progress, progress, changedAt: now });
      }
    });
  }
  const popMs = READY_POP_MS * frame.palette.effectMs / DESIGN_MS;
  for (const [key, badge] of memory.cooldowns) {
    const gone = badge.readyAt !== null && (calm || now - badge.readyAt >= popMs);
    if (gone || (!current.has(key) && badge.readyAt === null)) memory.cooldowns.delete(key);
  }
  return [...memory.cooldowns.values()].map(function shownCB(badge) {
    const tickShare = calm ? 0 : clamp((now - badge.changedAt) / board.tickMs);
    return { ...badge, ring: badge.readyAt === null ? Math.min(1, badge.progress + badge.step * tickShare) : 1 };
  });
}

function paintCooldownBadge(frame, point, badge, size) {
  const { context, cell, palette } = frame;
  const radius = cell * 0.56 * size;
  if (radius <= 0) return;
  circle(context, point.x, point.y, radius + cell * 0.1 * size, palette.ink);
  circle(context, point.x, point.y, radius, palette.surface);
  context.save();
  context.lineCap = "butt";
  context.lineWidth = cell * 0.13 * size;
  context.strokeStyle = palette.team[badge.team];
  context.beginPath();
  context.arc(point.x, point.y, radius - cell * 0.065 * size, -Math.PI / 2, -Math.PI / 2 + badge.ring * Math.PI * 2);
  context.stroke();
  context.fillStyle = palette.ink;
  context.font = cell * 0.62 * size + "px " + palette.icons;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(badge.icon, point.x, point.y + cell * 0.01);
  context.restore();
}

// The badge sits in the middle of the back. With two, the first ability's badge is nearer the tail.
function paintCooldowns(frame, memory, board, snakes) {
  const badges = cooldownBadges(frame, memory, board);
  for (const snake of snakes) {
    if (snake.crashed) continue;
    const own = badges.filter(badge => badge.team === snake.team).sort((first, second) => first.slot - second.slot);
    const middle = (snake.points.length - 1) / 2 + 0.25;
    own.forEach(function paintBadgeCB(badge, index) {
      const shift = own.length > 1 ? (index ? -0.72 : 0.72) : 0;
      const since = frame.now - badge.startedAt;
      const after = badge.readyAt === null ? -1 : (frame.now - badge.readyAt) * DESIGN_MS / frame.palette.effectMs;
      let size = frame.calm ? 1 : popIn(clamp(since * DESIGN_MS / frame.palette.effectMs / 140));
      if (after >= 0) size = after < 90 ? 1 + after / 90 * 0.25 : 1.25 * (1 - clamp((after - 90) / 150));
      paintCooldownBadge(frame, bodyPoint(frame, snake, Math.max(0, middle + shift)), badge, size);
    });
  }
}

// --- The board, apples and snakes ---

function wallRectangle(area, cell) {
  return [
    area.left * cell, area.top * cell,
    (area.right - area.left + 1) * cell, (area.bottom - area.top + 1) * cell,
  ];
}

// Keep the same shape over a dark cell and a bright spotlight.
function strokeObjective(frame) {
  const { context, cell, night, palette } = frame;
  if (night) {
    context.save();
    context.strokeStyle = palette.surface;
    context.lineWidth += cell * 0.1;
    context.stroke();
    context.restore();
  }
  context.stroke();
}

// Diagonal lines across the whole board. The caller clips them to the cells they mark.
// Closed and closing cells lean opposite ways and have different spacing, so they differ without colour (#148).
function paintHatch(frame, lean, gap) {
  const { context, boardWidth, boardHeight } = frame;
  context.beginPath();
  for (let start = -boardHeight; start < boardWidth; start += gap) {
    const top = lean > 0 ? start + boardHeight : start;
    const bottom = lean > 0 ? start : start + boardHeight;
    context.moveTo(top, 0);
    context.lineTo(bottom, boardHeight);
  }
  context.stroke();
}

// Clips to the cells inside one rectangle but outside another (the "evenodd" rule cuts the inner one out).
function clipBetween(frame, outer, inner) {
  const { context } = frame;
  context.beginPath();
  context.rect(...outer);
  context.rect(...inner);
  context.clip("evenodd");
}

// Closed cells: a dim floor with dense ink hatching, inside a solid ink wall line.
function paintClosedCells(frame, safe) {
  const { context, cell, night, palette, boardWidth, boardHeight } = frame;
  context.save();
  clipBetween(frame, [0, 0, boardWidth, boardHeight], safe);
  context.fillStyle = palette.ink;
  context.globalAlpha = 0.16;
  context.fillRect(0, 0, boardWidth, boardHeight);
  context.globalAlpha = 0.4;
  context.strokeStyle = night ? palette.surface : palette.ink;
  context.lineWidth = cell * 0.05;
  paintHatch(frame, 1, cell * 0.3);
  context.restore();
  context.lineWidth = cell * 0.06;
  context.strokeStyle = palette.ink;
  context.beginPath();
  context.rect(...safe);
  strokeObjective(frame);
}

// Cells that close when the warning ends: sparse hatching the other way, inside the dashed warning line.
function paintClosingCells(frame, safe, next, puddles) {
  const { context, cell, night, palette } = frame;
  context.save();
  clipBetween(frame, safe, next);
  context.globalAlpha = 0.28;
  context.strokeStyle = night ? palette.surface : palette.ink;
  context.lineWidth = cell * 0.04;
  if (!puddles) paintHatch(frame, -1, cell * 0.5);
  context.restore();
  context.setLineDash([cell * 0.36, cell * 0.22]);
  context.lineWidth = cell * 0.08;
  context.strokeStyle = palette.warning;
  context.beginPath();
  context.rect(...next);
  strokeObjective(frame);
  context.setLineDash([]);
}

function paintWalls(frame, board) {
  const { safeArea, nextSafeArea } = board;
  if (!safeArea) return;
  const { context, cell, boardWidth, boardHeight } = frame;
  const safe = wallRectangle(safeArea, cell);
  const [x, y, width, height] = safe;
  context.save();
  if (x || y || width < boardWidth || height < boardHeight) paintClosedCells(frame, safe);
  if (nextSafeArea) paintClosingCells(frame, safe, wallRectangle(nextSafeArea, cell), board.weatherCues?.puddles?.length);
  context.restore();
}

// Dashed edges and hatching mark the goal even without team colours or animation.
function paintAppleTarget(frame, hold) {
  if (!hold?.target?.area || !hold.team) return;
  const { context, cell, palette } = frame;
  const [x, y, width, height] = wallRectangle(hold.target.area, cell);
  context.save();
  context.beginPath();
  context.rect(x, y, width, height);
  context.clip();
  context.fillStyle = palette.teamSoft[hold.team];
  context.globalAlpha = 0.6;
  context.fillRect(x, y, width, height);
  context.strokeStyle = palette.ink;
  context.globalAlpha = 0.22;
  context.lineWidth = cell * 0.045;
  paintHatch(frame, 1, cell * 0.65);
  context.globalAlpha = 1;
  context.lineWidth = cell * 0.075;
  context.setLineDash(hold.target.reached ? [] : [cell * 0.36, cell * 0.22]);
  const inset = context.lineWidth / 2;
  context.strokeRect(x + inset, y + inset, width - inset * 2, height - inset * 2);
  context.restore();
}

function paintFloor(frame, board) {
  const { context, cell, palette } = frame;
  context.fillStyle = palette.board;
  context.fillRect(-cell, -cell, (board.columns + 2) * cell, (board.rows + 2) * cell);
  // Faint seams place the dots in square cells without darkening the snakes' backdrop.
  context.beginPath();
  for (let x = 1; x < board.columns; x += 1) {
    context.moveTo(x * cell, 0);
    context.lineTo(x * cell, frame.boardHeight);
  }
  for (let y = 1; y < board.rows; y += 1) {
    context.moveTo(0, y * cell);
    context.lineTo(frame.boardWidth, y * cell);
  }
  context.strokeStyle = palette.dot;
  context.lineWidth = cell * 0.025;
  context.globalAlpha = 0.32;
  context.stroke();

  const dotRadius = cell * 0.045;
  context.beginPath();
  for (let y = 0; y < board.rows; y += 1) {
    for (let x = 0; x < board.columns; x += 1) {
      const centreX = (x + 0.5) * cell;
      const centreY = (y + 0.5) * cell;
      context.moveTo(centreX + dotRadius, centreY);
      context.arc(centreX, centreY, dotRadius, 0, Math.PI * 2);
    }
  }
  context.fillStyle = palette.dot;
  context.globalAlpha = 1;
  context.fill();
}

// --- Mode objectives (#148): each one has its own shape, so none relies on colour alone ---

// Four ink corner brackets around a cell: a square "aim here" frame no snake or apple has.
function paintAimBrackets(frame, centre) {
  const { context, cell, palette } = frame;
  const reach = cell * 0.5;
  const arm = cell * 0.2;
  context.strokeStyle = palette.ink;
  context.lineWidth = cell * 0.07;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function bracketCB([sx, sy]) {
    const corner = { x: centre.x + sx * reach, y: centre.y + sy * reach };
    context.moveTo(corner.x - sx * arm, corner.y);
    context.lineTo(corner.x, corner.y);
    context.lineTo(corner.x, corner.y - sy * arm);
  });
  strokeObjective(frame);
}

function paintCheckpointLabel(frame, centre, label, size) {
  const { context, palette } = frame;
  context.fillStyle = palette.ink;
  context.font = "700 " + size + "px " + palette.numbers;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(label, centre.x, centre.y);
}

// The next checkpoint: a filled ring in the team colour inside the aim brackets, with its label.
function paintActiveCheckpoint(frame, marker, centre) {
  const { context, cell, palette } = frame;
  circle(context, centre.x, centre.y, cell * 0.38, palette.teamSoft[marker.team]);
  context.strokeStyle = palette.team[marker.team];
  context.lineWidth = cell * 0.08;
  context.stroke();
  paintAimBrackets(frame, centre);
  paintCheckpointLabel(frame, centre, marker.label, cell * 0.36);
}

// A later checkpoint: a smaller dashed outline with a quieter label, so it reads as "not yet".
function paintUpcomingCheckpoint(frame, marker, centre) {
  const { context, cell, night, palette } = frame;
  context.setLineDash([cell * 0.12, cell * 0.09]);
  context.strokeStyle = palette.team[marker.team];
  context.lineWidth = cell * 0.07;
  context.beginPath();
  context.arc(centre.x, centre.y, cell * 0.34, 0, Math.PI * 2);
  if (night) {
    context.fillStyle = palette.board;
    context.fill();
  }
  context.stroke();
  context.setLineDash([]);
  context.globalAlpha = 0.75;
  paintCheckpointLabel(frame, centre, marker.label, cell * 0.3);
  context.globalAlpha = 1;
}

function paintCheckpoint(frame, marker) {
  const centre = toPixels(frame, marker);
  frame.context.save();
  if (marker.active) paintActiveCheckpoint(frame, marker, centre);
  else paintUpcomingCheckpoint(frame, marker, centre);
  frame.context.restore();
}

// Later checkpoints first, so an active one always sits on top.
function paintCheckpoints(frame, markers) {
  const ordered = [...markers].sort(function activeLastCB(first, second) {
    return Number(first.active) - Number(second.active);
  });
  ordered.forEach(function paintCheckpointCB(marker) { paintCheckpoint(frame, marker); });
}

function paintPickup(frame, position, bornAt, art, bob = 0) {
  const { cell, palette, now, calm } = frame;
  const size = calm || !palette.popMs ? 1 : Math.max(0, popIn((now - bornAt) / palette.popMs));
  if (!size) return;
  const centre = toPixels(frame, position);
  paintPickupArt(frame, { x: centre.x, y: centre.y + bob }, cell * size / 32, art);
}

function paintPickupArt({ context, palette }, centre, scale, art) {
  context.save();
  context.translate(centre.x - 16 * scale, centre.y - 16 * scale);
  context.scale(scale, scale);
  context.lineCap = "round";
  context.lineJoin = "round";
  art.forEach(function paintShapeCB(shape) {
    // Keep the geometry in memory so redrawing the board never reparses the paths.
    if (!pickupPaths.has(shape)) pickupPaths.set(shape, new Path2D(shape.d));
    const path = pickupPaths.get(shape);
    if (shape.fill) {
      context.fillStyle = palette.pickup[shape.fill];
      context.fill(path);
    }
    if (shape.stroke) {
      context.strokeStyle = palette.pickup[shape.stroke];
      context.lineWidth = shape.width;
      context.stroke(path);
    }
  });
  context.restore();
}

// Hot Apple's loose apple: a wavy heat line on each side, so "grab this one" shows without colour.
// The lines stay still, so they look the same with reduced motion.
function paintHeatWaves(frame, apple, bob) {
  const { context, cell, palette } = frame;
  const centre = toPixels(frame, apple);
  const wave = cell * 0.07;
  context.save();
  context.strokeStyle = palette.ink;
  context.lineWidth = cell * 0.06;
  context.lineCap = "round";
  context.beginPath();
  [-1, 1].forEach(function paintSideCB(side) {
    const x = centre.x + side * cell * 0.5;
    const top = centre.y + bob - cell * 0.27;
    context.moveTo(x, top);
    context.quadraticCurveTo(x + wave, top + cell * 0.135, x, top + cell * 0.27);
    context.quadraticCurveTo(x - wave, top + cell * 0.405, x, top + cell * 0.54);
  });
  strokeObjective(frame);
  context.restore();
}

// The ring round the carried apple is full while the carrier moves and empties while it stands still.
function appleHoldCentre(frame, head) {
  const { cell, boardWidth } = frame;
  return {
    x: Math.max(cell * 0.45, Math.min(head.x, boardWidth - cell * 0.45)),
    y: head.y + cell * (head.y < cell * 1.2 ? 0.83 : -0.83),
  };
}

function paintAppleHold(frame, hold, snakes) {
  if (!hold?.team) return;
  const snake = snakes.find(function carrierCB(candidate) { return candidate.team === hold.team; });
  if (!snake) return;

  const { context, cell, palette } = frame;
  const radius = cell * 0.34;
  const centre = appleHoldCentre(frame, snake.points[0]);
  context.save();
  circle(context, centre.x, centre.y, radius, palette.surface);
  context.lineWidth = cell * 0.09;
  context.strokeStyle = palette.teamSoft[hold.team];
  context.stroke();
  const start = -Math.PI / 2;
  context.beginPath();
  context.arc(centre.x, centre.y, radius, start, start + 2 * Math.PI * hold.ticksLeft / hold.limit);
  context.strokeStyle = palette.team[hold.team];
  context.stroke();
  context.restore();
  paintPickupArt(frame, centre, cell * 0.48 / 32, APPLE_ART);
}

function around({ x, y }, radius) {
  return { left: x - radius, right: x + radius, top: y - radius, bottom: y + radius };
}

function overlaps(first, second) {
  return first.left < second.right && first.right > second.left
    && first.top < second.bottom && first.bottom > second.top;
}

function paintFlipCues(frame, cues, snakes, occupied) {
  if (!cues.length) return;
  const { context, cell, palette, boardWidth, boardHeight } = frame;
  context.save();
  context.font = palette.bold + " " + palette.textPx + "px " + palette.numbers;
  context.textAlign = "center";
  context.textBaseline = "middle";
  const height = palette.textPx * 1.4;
  for (const { team, text } of cues) {
    const head = snakes.find(function matchingTeamCB(snake) { return snake.team === team; })?.points[0];
    if (!head) continue;
    const width = Math.min(context.measureText(text).width + cell * 0.4, cell * 7);
    const distance = cell * 1.2 + height / 2;
    const centres = [{ x: head.x, y: head.y - distance }, { x: head.x, y: head.y + distance }];
    const area = centres.map(function candidateCB({ x, y }) {
      const left = Math.max(cell * 0.15, Math.min(x - width / 2, boardWidth - width - cell * 0.15));
      return { left, right: left + width, top: y - height / 2, bottom: y + height / 2 };
    }).find(function isFreeCB(candidate) {
      return candidate.top >= 0 && candidate.bottom <= boardHeight
        && !occupied.some(function blocksCueCB(other) { return overlaps(candidate, other); });
    });
    // Leave the board geometry visible when there is no space near the head.
    if (!area) continue;
    occupied.push(area);
    const { left } = area;
    context.beginPath();
    context.roundRect(left, area.top, width, height, cell * 0.14);
    context.fillStyle = palette.teamSoft[team];
    context.fill();
    context.fillStyle = palette.ink;
    context.fillText(text, left + width / 2, area.top + height / 2, width - cell * 0.4);
  }
  context.restore();
}

// Everything about one snake that this frame needs: where its parts are and the apples it is swallowing.
function prepareSnake(frame, memory, snake, progress, effects) {
  const before = memory.previousBoard && memory.previousBoard.snakes.find(function sameTeamCB(other) {
    return other.team === snake.team;
  });
  const points = slideBody(before, snake, progress, memory.board).map(function pixelsCB(cell) {
    return toPixels(frame, cell);
  });
  const ownEffects = effects.filter(function isOwnCB(effect) { return effect.team === snake.team; });
  const swallows = ownEffects
    .filter(function isEatCB(effect) { return effect.kind === "eat"; })
    .map(function progressCB(effect) { return effect.age / frame.palette.effectMs; })
    .filter(function isTravellingCB(fraction) { return fraction < 1; });
  return { ...snake, points, swallows, face: turnFace(frame, memory, snake) };
}

// The head faces where the snake travels, and the pupils look where its team is steering. Both turn smoothly
// instead of snapping, and remember their angle between frames (memory.faces).
function turnFace(frame, memory, snake) {
  const facing = ANGLES[snake.heading] ?? 0;
  const looking = ANGLES[snake.looking] ?? facing;
  const face = memory.faces[snake.team] || { facing, looking };
  face.facing = turnTowards(face.facing, facing, frame.turnShare);
  face.looking = turnTowards(face.looking, looking, frame.turnShare);
  memory.faces[snake.team] = face;
  return face;
}

function paintEyes(frame, snake) {
  const { context, cell, palette, now, calm } = frame;
  const head = snake.points[0];
  const ahead = { x: Math.cos(snake.face.facing), y: Math.sin(snake.face.facing) };
  const side = { x: -ahead.y, y: ahead.x };
  const gaze = { x: Math.cos(snake.face.looking), y: Math.sin(snake.face.looking) };
  // Each team blinks at its own moment, for an eighth of a second every few seconds.
  const blinking = !calm && !snake.crashed && (now + (snake.team === "a" ? 0 : 1700)) % 3600 < 130;
  [-1, 1].forEach(function paintEyeCB(sideSign) {
    const x = head.x + ahead.x * cell * 0.18 + side.x * cell * 0.18 * sideSign;
    const y = head.y + ahead.y * cell * 0.18 + side.y * cell * 0.18 * sideSign;
    context.fillStyle = palette.surface;
    context.beginPath();
    context.ellipse(x, y, cell * 0.145, blinking ? cell * 0.02 : cell * 0.145, 0, 0, Math.PI * 2);
    context.fill();
    if (snake.crashed) {
      const size = cell * 0.072;
      context.strokeStyle = palette.ink;
      context.lineWidth = cell * 0.045;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(x - size, y - size);
      context.lineTo(x + size, y + size);
      context.moveTo(x + size, y - size);
      context.lineTo(x - size, y + size);
      context.stroke();
      return;
    }
    if (blinking) return;
    // Pupils look where the team steers. When teammates pull apart, each eye looks inwards: the snake goes cross-eyed.
    const look = snake.torn ? { x: -side.x * sideSign, y: -side.y * sideSign } : gaze;
    circle(context, x + look.x * cell * 0.06, y + look.y * cell * 0.06, cell * 0.075, palette.ink);
  });
}

// The snout is a half ellipse with the same width and tangent as the neck.
function paintHead(frame, snake, colour) {
  const { context, cell, palette } = frame;
  const [head, neck] = snake.points;
  const link = neck && scaleLink(frame, head, neck);
  const angle = link ? Math.atan2(-link.y, -link.x) : snake.face.facing;
  atWrappedPoint(frame, head, cell * 0.5, function paintHeadAtEdgeCB() {
    context.fillStyle = colour;
    context.beginPath();
    context.ellipse(head.x, head.y, cell * 0.5, cell * palette.bodyWidth / 2, angle, -Math.PI / 2, Math.PI / 2);
    context.fill();
    paintEyes(frame, snake);
  });
}

function addScaleRow(frame, point, angle, offsets, spread = 1) {
  const { context, cell } = frame;
  atWrappedPoint(frame, point, cell * 0.38, function addScaleRowAtEdgeCB() {
    context.save();
    context.translate(point.x, point.y);
    context.rotate(angle);
    context.scale(cell, cell * spread);
    const halfScale = 0.065;
    for (const side of offsets) {
      context.moveTo(0, side - halfScale);
      context.quadraticCurveTo(0.19, side, 0, side + halfScale);
    }
    context.restore();
  });
}

function scaleLink(frame, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const x = dx - acrossSeam(dx, frame.boardWidth, frame.cell);
  const y = dy - acrossSeam(dy, frame.boardHeight, frame.cell);
  const length = Math.hypot(x, y);
  if (length < frame.cell * 0.5 || length > frame.cell * 1.5) return null;
  return { x, y, length };
}

// Place each row on the same rounded bend, from the middle of the incoming link
// to the middle of the outgoing link. The tangent gives the row its orientation.
function addBendScaleRow(frame, centre, incoming, outgoing, t, offsets, spread) {
  const fromWeight = (1 - t) ** 2 / 2;
  const toWeight = t ** 2 / 2;
  const point = {
    x: wrap(centre.x - incoming.x * fromWeight + outgoing.x * toWeight, frame.boardWidth),
    y: wrap(centre.y - incoming.y * fromWeight + outgoing.y * toWeight, frame.boardHeight),
  };
  const angle = Math.atan2(lerp(incoming.y, outgoing.y, t), lerp(incoming.x, outgoing.x, t));
  addScaleRow(frame, point, angle, offsets, spread);
}

// The two team colours look almost the same in grayscale, so the scales tell the snakes apart (#583):
// dark on Team A and white on Team B, the same ink colours as the team chips.
function paintScales(frame, snake) {
  if (snake.points.length < 2) return;
  const { context, cell, palette } = frame;
  const points = snake.points;
  const wideRow = [-0.23, 0, 0.23];
  const narrowRow = [-0.13, 0.13];
  context.strokeStyle = palette.teamInk[snake.team];
  context.lineWidth = cell * 0.05;
  context.lineCap = "round";
  context.beginPath();
  let incoming = scaleLink(frame, points[0], points[1]);
  for (let index = 1; index < points.length - 1; index += 1) {
    const outgoing = scaleLink(frame, points[index], points[index + 1]);
    if (incoming && outgoing) {
      const alignment = (incoming.x * outgoing.x + incoming.y * outgoing.y) / (incoming.length * outgoing.length);
      // Narrow the rows as the snake turns so they cannot crowd the inside of a tight bend.
      const spread = lerp(0.70, 1, Math.max(0, Math.min(1, alignment)));
      addBendScaleRow(frame, points[index], incoming, outgoing, 0.22, wideRow, spread);
      addBendScaleRow(frame, points[index], incoming, outgoing, 0.78, narrowRow, spread);
    }
    incoming = outgoing;
  }
  if (incoming) {
    const tail = points.slice(-2);
    const angle = Math.atan2(incoming.y, incoming.x);
    addScaleRow(frame, pointAlong(frame, tail, 0.73), angle, wideRow);
  }
  context.stroke();
}

function paintSnake(frame, snake) {
  const { context, cell, palette } = frame;
  const colour = palette.team[snake.team];
  strokeBody(frame, snake.points, cell * palette.bodyWidth, colour);
  snake.swallows.forEach(function paintSwallowCB(fraction) {
    const point = pointAlong(frame, snake.points, fraction);
    const radius = cell * (0.46 + 0.08 * Math.sin(fraction * Math.PI));
    atWrappedPoint(frame, point, radius, function paintSwallowAtEdgeCB() {
      circle(context, point.x, point.y, radius, colour);
    });
  });
  paintScales(frame, snake);
  paintHead(frame, snake, colour);
}

// Boards that have no roster keep their plain steering chevrons.
function paintPlainInputs(frame, snake, directions) {
  const { context, cell, palette } = frame;
  const head = snake.points[0];
  const seen = {};
  context.strokeStyle = palette.ink;
  context.lineWidth = cell * 0.08;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.globalAlpha = 0.6;
  (directions || []).forEach(function paintChevronCB(direction) {
    const step = DIRECTIONS[direction];
    if (!step || snake.crashed) return;
    const repeat = seen[direction] || 0;
    seen[direction] = repeat + 1;
    const side = { x: -step.y, y: step.x };
    const reach = cell * (0.85 + repeat * 0.24);
    const tip = { x: head.x + step.x * reach, y: head.y + step.y * reach };
    const size = cell * 0.16;
    context.beginPath();
    context.moveTo(tip.x - step.x * size + side.x * size, tip.y - step.y * size + side.y * size);
    context.lineTo(tip.x, tip.y);
    context.lineTo(tip.x - step.x * size - side.x * size, tip.y - step.y * size - side.y * size);
    context.stroke();
  });
  context.globalAlpha = 1;
}

// The player's own face on the team-coloured head (#678). Like the round profile picture, it shows the circle and
// everything above the circle's middle, so the hat sticks out on top and a beard stops at the chin.
function paintFace(frame, face, badge) {
  const { context, cell } = frame;
  const { view } = faceArt;
  const scale = cell * steeringMark.radius / faceArt.radius;
  context.save();
  context.beginPath();
  context.arc(badge.x, badge.y, cell * steeringMark.radius, 0, Math.PI * 2);
  context.rect(badge.x - cell, badge.y - cell, cell * 2, cell);
  context.clip();
  context.drawImage(face, badge.x + (view.x - faceArt.x) * scale, badge.y + (view.y - faceArt.y) * scale,
    view.width * scale, view.height * scale);
  context.restore();
}

function paintInitials(frame, team, mark) {
  const { context, cell, palette } = frame;
  context.font = palette.bold + " " + cell * steeringMark.font + "px " + palette.numbers;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = palette.teamInk[team];
  context.fillText(mark.initials, mark.badge.x, mark.badge.y, cell * steeringMark.radius * 1.8);
}

function paintSteeringMark(frame, team, mark, head) {
  const { context, cell, palette } = frame;
  const { badge, chevron, step } = mark;
  circle(context, badge.x, badge.y, cell * steeringMark.radius, palette.team[team]);
  // Until the face's image has loaded, and for players without a snake, the initials show instead.
  if (mark.face?.complete && mark.face.naturalWidth > 0) paintFace(frame, mark.face, badge);
  else paintInitials(frame, team, mark);

  const side = { x: -step.y, y: step.x };
  const depth = cell * steeringMark.depth / 2;
  const halfSpan = cell * steeringMark.span / 2;
  // Far from the head's light, the light ink token keeps the same mark visible at night.
  const dim = frame.night && Math.hypot(chevron.x - head.x, chevron.y - head.y) > cell * 2.5;
  context.strokeStyle = dim ? palette.surface : palette.ink;
  context.lineWidth = cell * steeringMark.stroke;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(chevron.x - step.x * depth + side.x * halfSpan, chevron.y - step.y * depth + side.y * halfSpan);
  context.lineTo(chevron.x + step.x * depth, chevron.y + step.y * depth);
  context.lineTo(chevron.x - step.x * depth - side.x * halfSpan, chevron.y - step.y * depth - side.y * halfSpan);
  context.stroke();
}

function steeringObstacles(frame, board, snakes) {
  const { cell, boardWidth, boardHeight, palette } = frame;
  const occupied = [];
  const radius = cell * (palette.bodyWidth / 2 + 0.03);
  for (const snake of snakes) {
    for (const point of snake.points) {
      occupied.push(around(point, radius));
      const x = point.x < radius ? boardWidth : point.x > boardWidth - radius ? -boardWidth : 0;
      const y = point.y < radius ? boardHeight : point.y > boardHeight - radius ? -boardHeight : 0;
      if (x) occupied.push(around({ x: point.x + x, y: point.y }, radius));
      if (y) occupied.push(around({ x: point.x, y: point.y + y }, radius));
      if (x && y) occupied.push(around({ x: point.x + x, y: point.y + y }, radius));
    }
  }
  for (const pickup of [...board.apples, board.box].filter(Boolean)) {
    occupied.push(around(toPixels(frame, pickup), cell * 0.55));
  }
  for (const marker of board.checkpoints ?? []) {
    occupied.push(around(toPixels(frame, marker), cell * (marker.active ? 0.56 : 0.42)));
  }
  const carrier = snakes.find(snake => snake.team === board.appleHold?.team);
  if (carrier) occupied.push(around(appleHoldCentre(frame, carrier.points[0]), cell * 0.41));
  return occupied;
}

// The acting team's badges hide while its ability effect plays, so they don't cover the lane.
function paintSteering(frame, board, snakes, effects) {
  if (!snakes.some(snake => board.inputs[snake.team]?.some(direction => DIRECTIONS[direction])) && !board.flipCues?.length) return;
  const { context, cell } = frame;
  const occupied = steeringObstacles(frame, board, snakes);
  const area = board.safeArea ?? { left: 0, top: 0, right: board.columns - 1, bottom: board.rows - 1 };
  const arena = {
    left: (area.left + 0.05) * cell, top: (area.top + 0.05) * cell,
    right: (area.right + 0.95) * cell, bottom: (area.bottom + 0.95) * cell,
  };
  context.save();
  for (const snake of snakes) {
    if (snake.crashed || snake.frozenTicks) continue;
    if (effects.some(effect => isAbilityEffect(effect) && effect.team === snake.team)) continue;
    const directions = board.inputs[snake.team] ?? [];
    const aims = board.playerAims?.[snake.team] ?? [];
    if (!aims.length || aims.length !== directions.filter(direction => DIRECTIONS[direction]).length) {
      paintPlainInputs(frame, snake, directions);
      continue;
    }
    const head = snake.points[0];
    const marks = placeSteeringMarks({
      head, cell, arena, occupied,
      aims: aims.map(aim => ({ ...aim, step: DIRECTIONS[aim.direction] })),
    });
    for (const mark of marks) paintSteeringMark(frame, snake.team, mark, head);
    occupied.push(...steeringFootprints(marks, cell));
  }
  paintFlipCues(frame, board.flipCues ?? [], snakes, occupied);
  context.restore();
}

// --- Weather from Open-Meteo, made visible ---

// Slanted raindrops. They lean with the wind.
function paintRain(frame, wind, ink) {
  const { context, cell, calm, width, height } = frame;
  const now = calm ? 0 : frame.now;
  const slant = (DIRECTIONS[wind] || { x: 0 }).x * 0.4;
  context.strokeStyle = ink;
  context.globalAlpha = 0.14;
  context.lineWidth = cell * 0.04;
  context.lineCap = "round";
  for (let index = 0; index < RAIN_DROPS; index += 1) {
    const speed = (5 + hash(index, 1) * 3) * cell / 1000;
    const fall = (hash(index, 2) * height + now * speed) % (height + cell);
    const x = (((hash(index, 3) * width + fall * slant) % width) + width) % width;
    context.beginPath();
    context.moveTo(x, fall - cell * 0.5);
    context.lineTo(x - slant * cell * 0.45, fall - cell * 0.5 - cell * 0.45);
    context.stroke();
  }
  context.globalAlpha = 1;
}

// Short streaks drifting the way the wind blows, the same way the apples drift.
function paintWind(frame, wind, ink) {
  const { context, cell, calm, width, height } = frame;
  const now = calm ? 0 : frame.now;
  const step = DIRECTIONS[wind];
  if (!step) return;
  const along = step.x !== 0 ? width : height;
  const across = step.x !== 0 ? height : width;
  context.strokeStyle = ink;
  context.globalAlpha = 0.16;
  context.lineWidth = cell * 0.05;
  context.lineCap = "round";
  for (let index = 0; index < WIND_STREAKS; index += 1) {
    const travel = (hash(index, 4) * along + now * (2.5 + hash(index, 5) * 2) * cell / 1000) % (along + cell * 2) - cell;
    const offset = hash(index, 6) * across;
    const forward = step.x + step.y > 0 ? travel : along - travel;
    const x = step.x !== 0 ? forward : offset;
    const y = step.x !== 0 ? offset : forward;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x - step.x * cell, y - step.y * cell);
    if (calm) {
      // A still arrow gives the same direction as a moving streak.
      const backX = x - step.x * cell * 0.22;
      const backY = y - step.y * cell * 0.22;
      context.moveTo(backX - step.y * cell * 0.16, backY + step.x * cell * 0.16);
      context.lineTo(x, y);
      context.lineTo(backX + step.y * cell * 0.16, backY - step.x * cell * 0.16);
    }
    context.stroke();
  }
  context.globalAlpha = 1;
}

// After sunset the floor dims, with a soft light around each snake head.
// The dark layer is drawn on its own canvas, so the lights can cut holes in it without touching the board.
function paintNight(frame, memory, snakes, board) {
  const { context, cell, width, height, palette } = frame;
  if (!memory.nightLayer) memory.nightLayer = document.createElement("canvas");
  const layer = memory.nightLayer;
  if (layer.width !== width || layer.height !== height) {
    layer.width = width;
    layer.height = height;
  }
  const night = layer.getContext("2d");
  night.globalCompositeOperation = "source-over";
  night.clearRect(0, 0, width, height);
  night.globalAlpha = 0.62;
  night.fillStyle = palette.ink;
  night.fillRect(0, 0, width, height);
  night.globalAlpha = 1;
  night.globalCompositeOperation = "destination-out";
  const lights = snakes.map(function headLightCB(snake) {
    return { point: snake.points[0], radius: board.weatherCues?.litHeads?.includes(snake.team) ? 5 : 3.5 };
  });
  if (board.box) lights.push({ point: toPixels(frame, board.box), radius: 3.5 });
  for (const marker of board.weatherCues?.lightCells ?? []) {
    lights.push({ point: toPixels(frame, marker), radius: 2.5 });
  }
  lights.forEach(function paintLightCB({ point, radius }) {
    const light = night.createRadialGradient(point.x, point.y, cell * 1.5, point.x, point.y, cell * radius);
    light.addColorStop(0, "rgba(0, 0, 0, 1)");
    light.addColorStop(1, "rgba(0, 0, 0, 0)");
    night.fillStyle = light;
    night.fillRect(0, 0, width, height);
  });
  context.drawImage(layer, 0, 0);
}

// Keep the rain marks on the floor, underneath the snakes and objective symbols.
function paintRainCues(frame, cues) {
  if (!cues?.puddles?.length) return;
  const { context, cell, palette } = frame;
  context.save();
  context.lineWidth = cell * 0.06;
  for (const tile of cues.puddles) {
    const { x, y } = toPixels(frame, tile);
    context.strokeStyle = tile.team ? palette.team[tile.team] : palette.warning;
    context.globalAlpha = tile.team ? 0.85 : 0.5;
    context.beginPath();
    context.ellipse(x, y, cell * 0.37, cell * 0.25, 0, 0, 2 * Math.PI);
    context.stroke();
  }
  context.restore();
}

// --- Crash effects (#664): a cracked wall, a BONK star or a "?!" bubble, picked by what the snake hit ---
// Shapes are in cells, from the chosen designs in the issue. Each painter gets the crash with its age and progress,
// fully visible at first. With reduced motion every crash shows its still picture for one tick instead.

// Where the crack lines run from the hit (angle, length) and the chips that fly off (angle, distance, size).
const CRACKS = [[-1.42, 1.5], [-0.95, 1.25], [-0.62, 0.8], [0.62, 0.85], [0.98, 1.35], [1.44, 1.6]];
const CHIPS = [[-0.9, 1.5, 0.2], [-0.35, 1.9, 0.15], [0.45, 1.75, 0.18], [1.05, 1.4, 0.13]];
const CRASH_SHRINK_MS = 110;  // the crashed snake shrinks away at the end of the effect

function clamp(value) {
  return Math.min(1, Math.max(0, value));
}

function easeOut(progress) {
  return 1 - (1 - clamp(progress)) ** 3;
}

function crashDuration(frame, board) {
  return frame.palette.effectMs || board.tickMs;
}

// The crashes this frame draws. A crash that ended the round keeps its last picture until the results open.
// Any other crash plays once, and then its snake pops up at its start (--duration).
function crashEffects(frame, memory, board) {
  const duration = crashDuration(frame, board);
  return board.effects
    .filter(function isCrashCB(effect) { return effect.kind === "crash" && effect.cause; })
    .map(function addAgeCB(effect) {
      const age = frame.now - (memory.effectStarts.get(effect.id) ?? frame.now);
      return { ...effect, age, duration, progress: clamp(age / duration), still: frame.calm };
    })
    .filter(function isShowingCB(crash) {
      return crash.age >= 0 && (crash.endsRound || crash.age < crash.duration + frame.palette.popMs);
    });
}

// True while the crash is drawn where it happened, so the snake that is already back at its start waits.
function playsAtCrash(crash) {
  return !crash.endsRound && crash.age < crash.duration;
}

// The wall the head hit, as a point on the wall and the direction into it. When a closing wall caught the body,
// it is where the wall crosses the body, as close to the head as possible.
function wallContact(frame, board, crash) {
  const area = board.safeArea ?? { left: 0, top: 0, right: board.columns - 1, bottom: board.rows - 1 };
  const outside = ({ x, y }) => x < area.left || x > area.right || y < area.top || y > area.bottom;
  const head = crash.body[0];
  const step = DIRECTIONS[crash.heading];
  if (outside(head)) {
    // The whole snake is outside: crack the new wall beside the head, facing the way the snake looks if it can.
    const inside = { x: Math.min(area.right, Math.max(area.left, head.x)), y: Math.min(area.bottom, Math.max(area.top, head.y)) };
    const across = { x: Math.sign(head.x - inside.x), y: Math.sign(head.y - inside.y) };
    const into = across.x && across.y ? (step.x === across.x ? { x: across.x, y: 0 } : { x: 0, y: across.y }) : across;
    return wallPoint(frame, inside, into);
  }
  const caught = crash.body.findIndex(outside);
  if (caught < 1) return wallPoint(frame, head, step);
  const before = crash.body[caught - 1];
  return wallPoint(frame, before, { x: crash.body[caught].x - before.x, y: crash.body[caught].y - before.y });
}

function wallPoint(frame, cell, step) {
  const centre = toPixels(frame, cell);
  return { x: centre.x + step.x * frame.cell / 2, y: centre.y + step.y * frame.cell / 2, angle: Math.atan2(step.y, step.x) };
}

// Ink outline first and the fill on top, so the outline shows only outside the shape.
function outline(context, fill, ink, width) {
  context.strokeStyle = ink;
  context.lineWidth = width * 2;
  context.stroke();
  context.fillStyle = fill;
  context.fill();
}

// 1. The wall: the wall shows for a moment, cracks where the head hit and drops a few chips into the board.
function paintWallCrack(frame, board, crash) {
  const { context, cell, palette } = frame;
  const contact = wallContact(frame, board, crash);
  const grow = crash.still ? 1 : easeOut(crash.progress / 0.35);
  const fly = crash.still ? 0.7 : easeOut(crash.progress);
  context.save();
  context.translate(contact.x, contact.y);
  context.rotate(contact.angle);
  context.scale(cell, cell);
  // A crash that ended the round keeps its crack. Otherwise it fades in the last fifth.
  context.globalAlpha = crash.still || crash.endsRound ? 1 : clamp((1 - crash.progress) / 0.2);
  context.strokeStyle = palette.ink;
  context.lineCap = "round";
  context.lineJoin = "round";
  // x points into the wall, so the cracks run back along minus x, into the board.
  CRACKS.forEach(function paintCrackCB([angle, length], index) {
    const reach = length * grow;
    const along = { x: -Math.cos(angle), y: Math.sin(angle) };
    const across = { x: -along.y, y: along.x };
    context.lineWidth = 0.1;
    context.beginPath();
    context.moveTo(0, 0);
    for (let step = 1; step <= 4; step += 1) {
      const bend = step < 4 ? (step % 2 ? 0.13 : -0.1) * (index % 2 ? 1 : -1) : 0;
      context.lineTo(along.x * reach * step / 4 + across.x * bend, along.y * reach * step / 4 + across.y * bend);
    }
    context.stroke();
    // A short branch from the middle of each crack.
    context.lineWidth = 0.07;
    context.beginPath();
    context.moveTo(along.x * reach * 0.55, along.y * reach * 0.55);
    context.lineTo(-Math.cos(angle + 0.55) * reach * 0.82, Math.sin(angle + 0.55) * reach * 0.82);
    context.stroke();
  });
  CHIPS.forEach(function paintChipCB([angle, distance, size], index) {
    context.save();
    context.translate(-Math.cos(angle) * distance * fly, Math.sin(angle) * distance * fly);
    context.rotate(index + fly * 3);
    context.beginPath();
    context.moveTo(-size, size * 0.7);
    context.lineTo(size, size * 0.5);
    context.lineTo(0, -size);
    context.closePath();
    outline(context, palette.surface, palette.ink, 0.05);
    context.restore();
  });
  // The wall itself, along the edge the head hit.
  context.lineWidth = 0.2;
  context.beginPath();
  context.moveTo(-0.04, -1.1 * grow);
  context.lineTo(-0.04, 1.1 * grow);
  context.stroke();
  context.restore();
}

function starPath(context, points, outer, inner) {
  context.beginPath();
  for (let index = 0; index < points * 2; index += 1) {
    const radius = index % 2 ? inner : outer;
    const angle = index * Math.PI / points - Math.PI / 2;
    context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  context.closePath();
}

// Where two snakes met: in front of the crashed head, or right between both heads after a head-on crash.
function bonkContact(frame, crash, crashes) {
  const head = toPixels(frame, crash);
  const other = crash.cause === "headOn" && crashes.find(item => item.cause === "headOn" && item.team !== crash.team);
  if (other) {
    const otherHead = toPixels(frame, other);
    return { x: (head.x + otherHead.x) / 2, y: (head.y + otherHead.y) / 2 };
  }
  const step = DIRECTIONS[crash.heading];
  return { x: head.x + step.x * frame.cell * 0.54, y: head.y + step.y * frame.cell * 0.54 };
}

// A head-on crash has two events but one star, drawn for Team A.
function drawsBonk(crash) {
  return crash.cause === "rival" || (crash.cause === "headOn" && crash.team === "a");
}

// 2. The other snake: a comic book star in the crashed team's colour, dark after a head-on crash. Under the snakes.
function paintBonkStar(frame, crash, crashes) {
  const { context, cell, palette } = frame;
  const pop = crash.still ? 1 : popIn(clamp(crash.age / 130)) * lerp(1, 0.92, crash.progress);
  if (pop <= 0) return;
  const contact = bonkContact(frame, crash, crashes);
  context.save();
  context.translate(contact.x, contact.y);
  context.rotate(0.12);
  context.scale(cell * pop, cell * pop);
  context.lineJoin = "round";
  starPath(context, 11, 1.65, 1.02);
  outline(context, palette.surface, palette.ink, 0.08);
  starPath(context, 11, 1.2, 0.74);
  context.fillStyle = crash.cause === "headOn" ? palette.ink : palette.team[crash.team];
  context.fill();
  context.restore();
}

// The word BONK above the star, kept on the board. It is drawn over the snakes, beside the heads.
function paintBonkWord(frame, crash, crashes) {
  const { context, cell, palette, boardWidth } = frame;
  const pop = crash.still ? 1 : popIn(clamp((crash.age - 40) / 140));
  if (pop <= 0) return;
  const contact = bonkContact(frame, crash, crashes);
  const step = DIRECTIONS[crash.heading];
  const headOn = crash.cause === "headOn";
  const above = contact.y - cell * (headOn ? 1.75 : 1.4);
  const x = contact.x - step.x * cell * (headOn ? 0 : 1.75);
  context.save();
  context.translate(Math.min(boardWidth - cell * 1.3, Math.max(cell * 1.3, x)), above < cell * 0.5 ? contact.y + cell * 1.6 : above);
  context.rotate(-0.1);
  context.scale(pop, pop);
  context.font = palette.displayWeight + " " + cell * 0.72 + "px " + palette.display;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.strokeStyle = palette.surface;
  context.lineWidth = cell * 0.26;
  context.strokeText("BONK", 0, 0);
  context.fillStyle = palette.ink;
  context.fillText("BONK", 0, 0);
  context.restore();
}

// The bubble's corner beside the head, up and left first. It picks the corner that covers the fewest snake
// cells and stays on the board, so it never hides the loop the snake just closed.
const BUBBLE_SIDES = [{ x: -1, y: -1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: 1, y: 1 }];

function bubbleSide(board, crash) {
  const taken = [...crash.body, ...board.snakes.flatMap(function bodyCB(snake) { return snake.body; })];
  function costCB(side) {
    // The bubble covers about two cells beside the head, one row up or down.
    const cells = [{ x: crash.x + side.x, y: crash.y + side.y }, { x: crash.x + side.x * 2, y: crash.y + side.y }];
    return cells.reduce(function addCostCB(cost, cell) {
      const offBoard = cell.x < 0 || cell.x >= board.columns || cell.y < 0 || cell.y >= board.rows;
      const onSnake = taken.some(function sameCellCB(part) { return part.x === cell.x && part.y === cell.y; });
      return cost + (offBoard ? 2 : 0) + (onSnake ? 1 : 0);
    }, 0);
  }
  return BUBBLE_SIDES.reduce(function bestCB(best, side) { return costCB(side) < costCB(best) ? side : best; });
}

// 3. Yourself: a speech bubble with "?!" pops up beside the head, on the side with room.
function paintOops(frame, board, crash) {
  const { context, cell, palette } = frame;
  const pop = crash.still ? 1 : popIn(clamp((crash.age - 40) / 170));
  if (pop <= 0) return;
  const head = toPixels(frame, crash);
  const { x, y } = bubbleSide(board, crash);
  context.save();
  context.translate(head.x + x * cell * 0.45, head.y + y * cell * 0.1);
  context.scale(pop * cell, pop * cell);
  context.lineJoin = "round";
  // The tail of the bubble points at the head.
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(x * 0.85, y * 0.2);
  context.lineTo(x * 0.6, y * 0.62);
  context.closePath();
  outline(context, palette.surface, palette.ink, 0.07);
  context.beginPath();
  context.roundRect(x < 0 ? -2.3 : 0.5, y < 0 ? -1.45 : 0.25, 1.8, 1.2, 0.4);
  outline(context, palette.surface, palette.ink, 0.07);
  // Cover the outline where the tail joins the bubble.
  context.beginPath();
  context.moveTo(x * 0.12, y * 0.06);
  context.lineTo(x * 0.85, y * 0.27);
  context.lineTo(x * 0.66, y * 0.56);
  context.closePath();
  context.fillStyle = palette.surface;
  context.fill();
  context.fillStyle = palette.ink;
  context.font = palette.displayWeight + " 0.8px " + palette.display;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("?!", x * 1.4, y < 0 ? -0.82 : 0.88);
  context.restore();
}

// Under apples, checkpoints and snakes: the crack and the star.
function paintCrashFloor(frame, board, crashes) {
  crashes.forEach(function paintFloorCB(crash) {
    if (!crash.endsRound && crash.age >= crash.duration) return;
    if (crash.cause === "wall") paintWallCrack(frame, board, crash);
    if (drawsBonk(crash)) paintBonkStar(frame, crash, crashes);
  });
}

// Over everything: the word BONK and the speech bubble.
function paintCrashTop(frame, board, crashes) {
  crashes.forEach(function paintTopCB(crash) {
    if (!crash.endsRound && crash.age >= crash.duration) return;
    if (drawsBonk(crash)) paintBonkWord(frame, crash, crashes);
    if (crash.cause === "self") paintOops(frame, board, crash);
  });
}

// The snake where it crashed, with crossed eyes, shrinking away at the end. Its team's real snake is already at its start.
function paintCrashedSnake(frame, crash) {
  const { context } = frame;
  const size = crash.still ? 1 : clamp((crash.duration - crash.age) / CRASH_SHRINK_MS);
  if (size <= 0) return;
  const facing = ANGLES[crash.heading] ?? 0;
  const points = crash.body.map(function pixelsCB(cell) { return toPixels(frame, cell); });
  const head = points[0];
  context.save();
  context.translate(head.x, head.y);
  context.scale(size, size);
  context.translate(-head.x, -head.y);
  paintSnake(frame, { team: crash.team, heading: crash.heading, crashed: true, points, swallows: [], face: { facing, looking: facing } });
  context.restore();
}

// After the effect the snake pops up at its start, growing from its middle.
function paintRespawnedSnake(frame, snake, crash) {
  const { context, palette } = frame;
  const grow = !crash || !palette.popMs ? 1 : popIn((crash.age - crash.duration) / palette.popMs);
  if (grow <= 0) return;
  const middle = snake.points[Math.floor(snake.points.length / 2)];
  context.save();
  context.translate(middle.x, middle.y);
  context.scale(grow, grow);
  context.translate(-middle.x, -middle.y);
  paintSnake(frame, snake);
  context.restore();
}

// --- One frame ---

// memory comes from GameBoard: the newest board, the one before it, when it arrived, and when each effect and apple began.
export function paintBoard(context, memory, palette, now, calm) {
  const board = memory.board;
  if (!board || !context.canvas.width) return;
  const canvas = context.canvas;
  const cell = canvas.width / board.columns;
  const frame = {
    context,
    palette,
    now,
    calm,
    night: board.weather?.night,
    width: canvas.width,
    height: canvas.height,
    cell,
    boardWidth: cell * board.columns,
    boardHeight: cell * board.rows,
    pixelRatio: canvas.width / (canvas.clientWidth || canvas.width),
    // How far faces turn this frame: all the way with reduced motion, otherwise a share based on the time since the last frame.
    turnShare: calm ? 1 : 1 - Math.exp(-(now - (memory.lastPaintAt ?? now)) / TURN_MS),
  };
  memory.lastPaintAt = now;
  memory.anchors ??= new Map();
  memory.cooldowns ??= new Map();
  // Forget where old effects started once they have left the board.
  for (const id of memory.anchors.keys()) {
    if (!board.effects.some(effect => effect.id === id)) memory.anchors.delete(id);
  }
  const progress = calm ? 1 : Math.min(1, (now - memory.changedAt) / board.tickMs);
  const effects = runningEffects(memory, now, palette, calm);
  const crashes = crashEffects(frame, memory, board);
  const snakes = board.snakes.map(function prepareCB(snake) {
    return prepareSnake(frame, memory, snake, progress, effects);
  });
  // A snake whose crash is still playing is drawn where it crashed, never also at its start.
  const waiting = crashes.filter(playsAtCrash);
  const shown = snakes.filter(function notWaitingCB(snake) {
    return !waiting.some(function sameTeamCB(crash) { return crash.team === snake.team; });
  });

  context.save();
  context.clearRect(0, 0, frame.width, frame.height);
  context.translate(shakeOffset(frame, effects), 0);
  paintFloor(frame, board);
  // Weather belongs to the floor. Pickups, snakes and other gameplay marks stay at full contrast above it.
  context.save();
  if (frame.night) paintNight(frame, memory, snakes, board);
  const weatherInk = frame.night ? palette.surface : palette.ink;
  if (board.weather?.wet) paintRain(frame, board.weather.wind, weatherInk);
  if (board.weather?.wind) paintWind(frame, board.weather.wind, weatherInk);
  context.restore();
  paintWalls(frame, board);
  paintAppleTarget(frame, board.appleHold);
  paintRainCues(frame, board.weatherCues);
  effects.forEach(function paintActionCB(effect) { paintAction(frame, effect, snakes); });
  paintAbilities(frame, memory, "floor", effects, snakes, board);
  paintCrashFloor(frame, board, crashes);
  paintCheckpoints(frame, board.checkpoints);
  // A hooked apple is drawn on its way in, so no board apple shows at either end of the lane until it lands.
  paintAbilities(frame, memory, "apple", effects, snakes, board);
  board.apples.forEach(function paintAppleCB(apple) {
    if (appleTakenByAbility(effects, apple)) return;
    const bob = calm ? 0 : Math.sin(now / 450 + apple.x) * cell * 0.04;
    const bornAt = memory.appleBirths.get(apple.x + ":" + apple.y) ?? now;
    if (apple.kind === "hot") paintHeatWaves(frame, apple, bob);
    paintPickup(frame, apple, bornAt, APPLE_ART, bob);
  });
  if (board.box) paintPickup(frame, board.box, memory.boxBornAt, board.box.kind === "refill" ? REFILL_CRATE_ART : CRATE_ART);
  waiting.forEach(function paintCrashedCB(crash) { paintCrashedSnake(frame, crash); });
  shown.forEach(function paintSnakeCB(snake) {
    const respawn = crashes.find(crash => crash.team === snake.team && !crash.endsRound);
    paintRespawnedSnake(frame, snake, respawn);
  });
  paintAppleHold(frame, board.appleHold, shown);
  paintSteering(frame, board, shown, effects);
  paintCooldowns(frame, memory, board, shown);
  paintAbilities(frame, memory, "top", effects, shown, board);
  effects.forEach(function paintEffectCB(effect) { paintBurst(frame, effect); });
  paintCrashTop(frame, board, crashes);
  context.restore();
}
