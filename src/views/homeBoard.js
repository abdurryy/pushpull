// View helper: reuse the game's painter in a small canvas around each moving snake.
import { paintBoard, readPalette } from "./boardPainter.js";

// Include both poses so every part can glide to its next cell, even across a phone's edge.
export function snakeWindow(snake, before) {
  const cells = snake.body.concat(before.body);
  const xs = cells.map(function columnCB(cell) { return cell.x; });
  const ys = cells.map(function rowCB(cell) { return cell.y; });
  const left = Math.min(...xs);
  const top = Math.min(...ys);

  function localCB({ x, y }) {
    return { x: x - left, y: y - top };
  }

  return {
    left, top,
    columns: Math.max(...xs) - left + 1,
    rows: Math.max(...ys) - top + 1,
    snake: { ...snake, body: snake.body.map(localCB) },
    before: { ...before, body: before.body.map(localCB) },
  };
}

function prepareLayer(canvas, area, board, memory, tickMs, now) {
  const { columns, rows, left, top } = area;
  canvas.style.left = 100 * left / board.columns + "%";
  canvas.style.top = 100 * top / board.rows + "%";
  canvas.style.width = 100 * columns / board.columns + "%";
  canvas.style.height = 100 * rows / board.rows + "%";
  const cell = board.width * window.devicePixelRatio / board.columns;
  const width = Math.ceil(columns * cell);
  const height = Math.ceil(rows * cell);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  memory.previousBoard = { snakes: [area.before] };
  memory.changedAt = now;
  memory.board = {
    columns, rows, tickMs, snakes: [area.snake],
    apples: [], effects: [], pings: [], checkpoints: [], inputs: {},
  };
}

export function animateTitle(canvases, memories, board, previous, tickMs, paused) {
  const now = performance.now();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const layers = board.snakes.map(function layerCB(snake, index) {
    const canvas = canvases[index];
    const area = snakeWindow(snake, previous.snakes[index]);
    const memory = memories[index];
    prepareLayer(canvas, area, board, memory, tickMs, now);
    return { context: canvas.getContext("2d"), memory, palette: readPalette(canvas) };
  });

  let frame;
  function drawACB(time) {
    const still = reduced.matches || paused;
    for (const layer of layers) {
      paintBoard(layer.context, layer.memory, layer.palette, Math.max(time, now), still);
    }
    if (!still) frame = requestAnimationFrame(drawACB);
  }
  drawACB(now);
  return function stopACB() { cancelAnimationFrame(frame); };
}
