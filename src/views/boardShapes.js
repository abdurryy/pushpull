// View helper: the small shapes and curves that the board's painters share (boardPainter.js, boxResults.js and scoringEffects.js).
// "frame" is one picture of the board: its canvas context, colours, cell size and time.

const pickupPaths = new WeakMap();
export const DESIGN_MS = 420;   // the effect length the designs were timed for (--duration-effect)
export const DIRECTIONS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

export function lerp(from, to, progress) {
  return from + (to - from) * progress;
}

export function clamp(value) {
  return Math.min(1, Math.max(0, value));
}

export function easeOut(progress) {
  return 1 - (1 - clamp(progress)) ** 3;
}

export function easeInOut(progress) {
  const value = clamp(progress);
  return value < 0.5 ? 2 * value * value : 1 - (2 - 2 * value) ** 2 / 2;
}

// A curve from 0 to 1 that overshoots a little and settles, so new things pop in.
export function popIn(progress) {
  const t = Math.min(Math.max(progress, 0), 1) - 1;
  return 1 + 2.7 * t * t * t + 1.7 * t * t;
}

export function circle(context, x, y, radius, colour) {
  context.fillStyle = colour;
  context.beginPath();
  context.arc(x, y, Math.max(radius, 0), 0, Math.PI * 2);
  context.fill();
}

// Draws with the canvas turned to face "step" and scaled to cells, so the shapes keep the designs' numbers.
export function inLocalSpace(frame, point, step, paintCB) {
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

// Ink outline first and the fill on top, so the outline shows only outside the shape.
export function outline(context, fill, ink, width) {
  context.strokeStyle = ink;
  context.lineWidth = width * 2;
  context.stroke();
  context.fillStyle = fill;
  context.fill();
}

// The centre of a cell, in canvas pixels.
export function toPixels(frame, cell) {
  return { x: (cell.x + 0.5) * frame.cell, y: (cell.y + 0.5) * frame.cell };
}

export function acrossSeam(delta, span, unit) {
  return Math.abs(delta) > span / 2 && span - Math.abs(delta) <= unit * 1.5
    ? Math.sign(delta) * span
    : 0;
}

export function wrap(value, span) {
  return (value % span + span) % span;
}

// Follow the body from head to tail, taking the short route across a seam.
export function pointAlong(frame, points, fraction) {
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

// A point a number of cells behind the head, along the body.
export function bodyPoint(frame, snake, cellsBack) {
  const last = snake.points.length - 1;
  return last ? pointAlong(frame, snake.points, Math.min(1, cellsBack / last)) : snake.points[0];
}

// The tail and the direction the body leaves it in, so the rocket clips on straight even on a bent snake.
export function tailOf(snake) {
  const tail = snake.points[snake.points.length - 1];
  const before = snake.points[snake.points.length - 2] ?? tail;
  const size = Math.hypot(before.x - tail.x, before.y - tail.y) || 1;
  return { point: tail, step: { x: (before.x - tail.x) / size, y: (before.y - tail.y) / size } };
}

// Reduced motion: a dashed ring marks the tile the apple came from.
export function paintWasHere(frame, point) {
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

// "own" and "rival" in the artwork are the team that opened the crate and the other team.
function artColour(palette, name, team) {
  if (name === "own") return palette.team[team];
  if (name === "rival") return palette.team[team === "a" ? "b" : "a"];
  return palette.pickup[name];
}

export function paintPickupArt({ context, palette }, centre, scale, art, team) {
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
      context.fillStyle = artColour(palette, shape.fill, team);
      context.fill(path);
    }
    if (shape.stroke) {
      context.strokeStyle = artColour(palette, shape.stroke, team);
      context.lineWidth = shape.width;
      context.stroke(path);
    }
  });
  context.restore();
}

// The white badge with an ink edge and a ring in the team colour. "ring" is how much of the ring is filled, from 0 to 1.
export function paintBadge(frame, point, team, ring, size) {
  const { context, cell, palette } = frame;
  const radius = cell * 0.56 * size;
  if (radius <= 0) return;
  circle(context, point.x, point.y, radius + cell * 0.1 * size, palette.ink);
  circle(context, point.x, point.y, radius, palette.surface);
  context.save();
  context.lineCap = "butt";
  context.lineWidth = cell * 0.13 * size;
  context.strokeStyle = palette.team[team];
  context.beginPath();
  context.arc(point.x, point.y, radius - cell * 0.065 * size, -Math.PI / 2, -Math.PI / 2 + ring * Math.PI * 2);
  context.stroke();
  context.restore();
}

// An ability's icon from the icon font, centred on a point.
export function paintIcon(frame, point, icon, size) {
  const { context, cell, palette } = frame;
  if (size <= 0) return;
  context.save();
  context.fillStyle = palette.ink;
  context.font = cell * 0.62 * size + "px " + palette.icons;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(icon, point.x, point.y + cell * 0.01);
  context.restore();
}
