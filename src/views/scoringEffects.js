// View helper: shows on the board that a team scored (#669). Claiming a checkpoint flips it up like a coin.
// The model's event comes at the start of the tick, but the head needs a moment to get to the tile. So every effect waits
// for the touch, and until then the pickup stays where it was. Only the drawing waits: the rules have already counted it.

import { DESIGN_MS, DIRECTIONS, clamp, easeOut, inLocalSpace, outline } from "./boardShapes.js";

// How far into the tick the pickup is touched: by the head on the next tile, by the head on a Dash's second tile,
// or when Hook's line or Reach's glove is back.
const TOUCH = 0.25;
const TOUCH_WITH = { dash: 0.75, hook: 1, reach: 1 };
export const GLOVE_GRABS_MS = 285;   // Reach's glove closes round the checkpoint here, on the designs' timeline
const COIN_LANDS = 0.72;             // shares of the coin's time: it stops beside the snake...
const COIN_BURSTS = 0.76;            // ...and bursts
const NEXT_POP_MS = 220;

// Reduced motion turns the token to 0, but its still picture shows for as long as the effect.
function effectMs(frame) {
  return frame.palette.effectMs || DESIGN_MS;
}

// Where the coin starts: on the checkpoint, or on the snake's body when the glove brought the checkpoint in.
// The body is remembered from the first frame, because the snake may move on before the glove is back.
function coinStart(memory, board, effect) {
  if (effect.by !== "reach") return effect;
  if (!memory.anchors.has(effect.id)) {
    const snake = board.snakes.find(function sameTeamCB({ team }) { return team === effect.team; });
    memory.anchors.set(effect.id, snake?.body[1] ?? effect);
  }
  return memory.anchors.get(effect.id);
}

// The scoring events on the board, with their age and the time since the touch, which is negative before it.
export function scoringEffects(frame, memory, board) {
  return board.effects
    .filter(function isScoreCB(effect) { return effect.kind === "checkpoint"; })
    .map(function addTimesCB(effect) {
      const age = frame.now - (memory.effectStarts.get(effect.id) ?? frame.now);
      const sinceTouch = age - board.tickMs * (TOUCH_WITH[effect.by] ?? TOUCH);
      return { ...effect, age, sinceTouch, still: frame.calm, start: coinStart(memory, board, effect) };
    });
}

// --- 1. Claiming a checkpoint: Coin flip ---

function isInGlove(frame, claim) {
  return claim.by === "reach" && (claim.still || claim.age >= GLOVE_GRABS_MS * effectMs(frame) / DESIGN_MS);
}

// The next checkpoint pops once as the last one is claimed, so both players see where to go.
function nextSize(claims, team) {
  const last = claims.findLast(function isTouchedCB(claim) { return claim.team === team && claim.sinceTouch >= 0; });
  if (!last || last.still) return 1;
  return 1 + 0.45 * Math.sin(clamp(last.sinceTouch / NEXT_POP_MS) * Math.PI);
}

// The checkpoints to draw. A claimed one stays on its tile as the team's next one until it is touched.
export function shownCheckpoints(frame, board, scores) {
  const waiting = scores.filter(function isWaitingCB(claim) { return claim.sinceTouch < 0; });
  function firstWaiting(team) { return waiting.find(function sameTeamCB(claim) { return claim.team === team; }); }
  const claimed = waiting.map(function markerCB(claim) {
    return { x: claim.x, y: claim.y, team: claim.team, label: claim.label, active: claim === firstWaiting(claim.team), inGlove: isInGlove(frame, claim) };
  });
  const later = board.checkpoints.map(function laterCB(marker) {
    return firstWaiting(marker.team) ? { ...marker, active: false } : marker;
  });
  return [...claimed.filter(function isOnTileCB(marker) { return !marker.inGlove; }), ...later].map(function addSizeCB(marker) {
    return { ...marker, size: marker.active ? nextSize(scores, marker.team) : 1 };
  });
}

// One side has the label and the other is plain. "turn" goes from 1 (front) to -1 (back): the spin is only the width.
function paintSpinningCoin(context, palette, claim, turn) {
  const front = turn > 0;
  const colour = palette.team[claim.team];
  const soft = palette.teamSoft[claim.team];
  context.scale(Math.max(0.12, Math.abs(turn)), 1);
  context.beginPath();
  context.arc(0, 0, 0.62, 0, Math.PI * 2);
  outline(context, front ? soft : colour, palette.ink, 0.06);
  context.beginPath();
  context.arc(0, 0, 0.47, 0, Math.PI * 2);
  context.strokeStyle = front ? colour : soft;
  context.lineWidth = 0.06;
  context.stroke();
  if (front) paintLabel(context, palette, claim.label, 0.5, palette.ink);
}

function paintLabel(context, palette, label, size, colour) {
  context.fillStyle = colour;
  context.font = palette.bold + " " + size + "px " + palette.numbers;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(label, 0, 0.02);
}

// Eight short lines that fly out and get thinner.
function paintCoinBurst(context, colour, progress) {
  context.strokeStyle = colour;
  context.lineWidth = 0.13 * (1 - progress) + 0.02;
  context.beginPath();
  for (let index = 0; index < 8; index += 1) {
    const angle = (index + 0.5) * Math.PI / 4;
    const from = 0.25 + 0.45 * progress;
    const to = 0.62 + 0.4 * progress;
    context.moveTo(Math.cos(angle) * from, Math.sin(angle) * from);
    context.lineTo(Math.cos(angle) * to, Math.sin(angle) * to);
  }
  context.stroke();
}

// The coin flies up and towards its own team's side wall, so two teams' coins never meet.
function paintCoinFlip(frame, claim) {
  const { cell, palette } = frame;
  const progress = claim.still ? 0.5 : claim.sinceTouch / effectMs(frame);
  const flight = clamp(progress / COIN_LANDS);
  const start = { x: claim.start.x + 0.5, y: claim.start.y + 0.5 };
  const out = (claim.team === "a" ? -1.3 : 1.3) * easeOut(flight);
  const height = Math.min(1.5, start.y - 1.5);   // lower near the top, so the coin stays on the screen
  const up = height * Math.sin(Math.min(flight / 0.62, 1) * Math.PI / 2);
  inLocalSpace(frame, { x: (start.x + out) * cell, y: (start.y - up) * cell }, DIRECTIONS.right, function drawCB(context) {
    if (progress >= COIN_BURSTS) paintCoinBurst(context, palette.team[claim.team], (progress - COIN_BURSTS) / (1 - COIN_BURSTS));
    else paintSpinningCoin(context, palette, claim, claim.still ? 1 : Math.cos(progress * DESIGN_MS / 40));
  });
}

// On the floor, under the checkpoints and both snakes.
export function paintCoinFlips(frame, scores) {
  scores
    .filter(function isFlyingCB(claim) { return claim.sinceTouch >= 0 && claim.sinceTouch < effectMs(frame); })
    .forEach(function paintCoinCB(claim) { paintCoinFlip(frame, claim); });
}
