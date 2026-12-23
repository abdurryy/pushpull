// View component: the Double Snake board, drawn on a canvas so snakes glide between ticks and the board feels alive
// (design.md, Board). The model says where everything is. This View only remembers the last board, to slide between
// the two, and when effects and apples appeared. That is UI-only state, which the course allows in a View.
import { useLayoutEffect, useRef } from "react";
import { paintBoard, readPalette } from "./boardPainter.js";
import { appleTargetLabel } from "./roundCopy.js";
import { playerInitials } from "./playerInitials.js";
import { makeFaceImage } from "./steeringFace.jsx";
import "./gameBoard.css";

const DEFAULT_TICK_MS = 240;
const inputDirections = ["up", "down", "left", "right"];

// Changes whenever a snake moves or grows, so the View knows a new tick arrived (not just a re-render).
function snakesSignature(snakes) {
  return snakes.map(function headCB(snake) {
    const head = snake.body[0];
    return snake.team + head.x + "," + head.y + "," + snake.body.length + snake.heading;
  }).join("|");
}

function cellKeyCB({ x, y }) {
  return x + ":" + y;
}

// Keeps only the entries whose key is still on the board, and adds new ones with the current time.
function rememberStarts(starts, keys, now) {
  keys.forEach(function addNewCB(key) {
    if (!starts.has(key)) starts.set(key, now);
  });
  [...starts.keys()].forEach(function dropOldCB(key) {
    if (!keys.includes(key)) starts.delete(key);
  });
}

// Each player's face as an image (#678). It is made once per team and snake and then kept, so the painter
// only draws it on every frame. A player without a snake keeps the initials.
function addFaceImages(playerAims, images, element) {
  function teamFacesCB([team, aims]) {
    function faceCB(aim) {
      if (!aim.snake) return aim;
      const key = team + JSON.stringify(aim.snake);
      if (!images.has(key)) images.set(key, makeFaceImage(element, team, aim.snake));
      return { ...aim, face: images.get(key) };
    }
    return [team, aims.map(faceCB)];
  }
  return Object.fromEntries(Object.entries(playerAims).map(teamFacesCB));
}

export function GameBoard(props) {
  const canvas = useRef(null);
  const playerAims = Object.fromEntries(Object.entries(props.inputs ?? {}).map(function teamAimsCB([team, directions]) {
    const aims = directions.flatMap(function aimCB(direction, seat) {
      const player = props.inputPlayers?.[team]?.[seat];
      if (!inputDirections.includes(direction) || !player?.name?.trim()) return [];
      return [{ name: player.name, initials: playerInitials(player.name), snake: player.snake ?? null, direction }];
    });
    return [team, aims];
  }));
  const memory = useRef({ board: null, previousBoard: null, changedAt: 0, effectStarts: new Map(), appleBirths: new Map(), boxBornAt: 0, faces: {}, faceImages: new Map(), anchors: new Map(), cooldowns: new Map() });

  // Both effects are layout effects, because the browser takes its picture of a new screen before the others run.
  // After every render: store the newest board. When the snakes moved, the old board becomes "previous" to slide from.
  useLayoutEffect(function rememberBoardACB() {
    const now = performance.now();
    const remembered = memory.current;
    const snakes = (props.snakes || []).filter(function hasBodyCB(snake) { return snake.body.length > 0; });
    const board = {
      columns: props.columns,
      rows: props.rows,
      snakes,
      signature: snakesSignature(snakes),
      apples: props.apples || [],
      appleHold: props.appleHold ?? null,
      checkpoints: props.checkpoints || [],
      box: props.box ?? null,
      effects: props.effects || [],
      flipCues: props.flipCues ?? [],
      playerAims: addFaceImages(playerAims, remembered.faceImages, canvas.current),
      weather: props.weather || null,
      weatherCues: props.weatherCues,
      safeArea: props.safeArea,
      nextSafeArea: props.nextSafeArea,
      inputs: props.inputs || {},
      // Each team's ability slots, for the cooldown badge on its snake's back (#656).
      abilities: props.abilities ?? {},
      tickMs: props.tickMs || DEFAULT_TICK_MS,
    };
    // Events that were already there when the board first appeared are old news: they don't play.
    const effectsStartAt = remembered.board ? now : -Infinity;
    if (!remembered.board || remembered.board.signature !== board.signature) {
      remembered.previousBoard = remembered.board;
      remembered.changedAt = now;
    }
    const oldBox = remembered.board?.box;
    if (board.box && (!oldBox || cellKeyCB(oldBox) !== cellKeyCB(board.box))) {
      remembered.boxBornAt = now;
    }
    remembered.board = board;
    rememberStarts(remembered.effectStarts, board.effects.map(function idCB(effect) { return effect.id; }), effectsStartAt);
    rememberStarts(remembered.appleBirths, board.apples.map(cellKeyCB), now);
  });

  // Once: paint a frame on every screen refresh, and keep the canvas as sharp as the screen when it changes size.
  useLayoutEffect(function startPaintingACB() {
    const element = canvas.current;
    const context = element.getContext("2d");
    const palette = readPalette(element);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frameId = 0;

    function resizeACB() {
      const ratio = window.devicePixelRatio || 1;
      element.width = Math.round(element.clientWidth * ratio);
      element.height = Math.round(element.clientHeight * ratio);
      palette.textPx = parseFloat(getComputedStyle(element).fontSize) * ratio;
    }

    function paintACB(now) {
      paintBoard(context, memory.current, palette, now, reducedMotion.matches);
      frameId = requestAnimationFrame(paintACB);
    }

    const resizeObserver = new ResizeObserver(resizeACB);
    resizeObserver.observe(element);
    resizeACB();
    paintACB(performance.now());

    return function stopPaintingACB() {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
    };
  }, []);

  const { weather } = props;
  const weatherLabel = [weather?.wet && "Rain", weather?.wind && "Wind " + weather.wind,
    weather?.night && "Night"].filter(Boolean);
  const cues = props.weatherCues;
  if (cues?.puddles?.some(cell => !cell.team)) weatherLabel.push("Puddles mark the closing wall cells");
  for (const cell of cues?.puddles?.filter(cell => cell.team) ?? []) {
    weatherLabel.push("Team " + cell.team.toUpperCase() + " wraps to column " + (cell.x + 1) + ", row " + (cell.y + 1));
  }
  if (cues?.lightCells?.length) weatherLabel.push("The next checkpoints are lit");
  for (const team of cues?.litHeads ?? []) weatherLabel.push("Team " + team.toUpperCase() + " is about to switch");
  const checkpointLabels = (props.checkpoints || []).map(function describeCheckpointCB({ team, label, active, x, y }) {
    const which = active ? " next checkpoint " : " later checkpoint ";
    return "Team " + team.toUpperCase() + which + label + " at column " + (x + 1) + ", row " + (y + 1);
  });
  const inputLabels = Object.entries(playerAims).flatMap(([team, aims]) => aims.map(aim =>
    "Team " + team.toUpperCase() + " " + aim.name + " aims " + aim.direction));
  const boardLabel = [props.label || "Game board", appleTargetLabel(props.appleHold), ...weatherLabel, ...checkpointLabels, ...inputLabels].filter(Boolean).join(". ");

  return (
    <div className="game-board" style={{ "--columns": props.columns, "--rows": props.rows }}>
      <canvas ref={canvas} className="game-board-canvas" role="img" aria-label={boardLabel} />
    </div>
  );
}
