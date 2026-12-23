// View helper: shows on the board that a team scored (#669). Claiming a checkpoint flips it up like a coin,
// the ring of a grabbed hot apple burns for a moment, and the fifth pickup counts all five.
// The model's event comes at the start of the tick, but the head needs a moment to get to the tile. So every effect waits
// for the touch, and until then the pickup stays where it was. Only the drawing waits: the rules have already counted it.

import { DESIGN_MS, DIRECTIONS, clamp, easeOut, inLocalSpace, lerp, outline, paintPickupArt, popIn } from "./boardShapes.js";
import { APPLE_ART } from "./pickupArt.js";

// How far into the tick the pickup is touched: by the head on the next tile, by the head on a Dash's second tile,
// or when Hook's line or Reach's glove is back.
const TOUCH = 0.25;
const TOUCH_WITH = { dash: 0.75, hook: 1, reach: 1 };
export const GLOVE_GRABS_MS = 285;   // Reach's glove closes round the checkpoint here, on the designs' timeline
const COIN_LANDS = 0.72;             // shares of the coin's time: it stops beside the snake...
const COIN_BURSTS = 0.76;            // ...and bursts
const NEXT_POP_MS = 220;
const HOP_MS = 150;                  // the hot apple jumps from the floor to its ring
const FIRE_MS = 540;                 // the flames are gone this long after the touch
// The five flames round the ring: how far to the side and up each one goes, and where in its flicker it starts.
const FLAMES = [[-0.62, -0.55, 0.1], [-0.34, -0.95, 1.7], [0, -1.25, 3.1], [0.34, -0.95, 4.4], [0.62, -0.55, 5.9]];
const SCORE_KINDS = ["checkpoint", "grab", "five"];
const FIVE = [0, 1, 2, 3, 4];
const ARC = 2.15;                    // how far from the head the five pickups land, in cells
const LOW_ROWS = 4;                  // in this many rows from the top the arc hangs below the head
const POP_START_MS = 40;             // the first pickup pops out here, the next ones 115 ms apart...
const POP_GAP_MS = 115;
const POP_MS = 170;
const JUMP_START_MS = 640;           // ...and then all five jump once
const JUMP_MS = 220;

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
    .filter(function isScoreCB(effect) { return SCORE_KINDS.includes(effect.kind); })
    .map(function addTimesCB(effect) {
      const age = frame.now - (memory.effectStarts.get(effect.id) ?? frame.now);
      const sinceTouch = age - board.tickMs * (TOUCH_WITH[effect.by] ?? TOUCH);
      return { ...effect, age, sinceTouch, still: frame.calm, start: coinStart(memory, board, effect) };
    });
}

// --- 1. Claiming a checkpoint: Coin flip ---

function isClaimCB(effect) {
  return effect.kind === "checkpoint";
}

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
  const claims = scores.filter(isClaimCB);
  // The fifth checkpoint gets no coin, but it waits on its tile like the others.
  const taken = scores.filter(function isMarkerCB(effect) { return isClaimCB(effect) || effect.labels; });
  const waiting = taken.filter(function isWaitingCB(claim) { return claim.sinceTouch < 0; });
  function firstWaiting(team) { return waiting.find(function sameTeamCB(claim) { return claim.team === team; }); }
  const claimed = waiting.map(function markerCB(claim) {
    return { x: claim.x, y: claim.y, team: claim.team, label: claim.label ?? claim.labels.at(-1), active: claim === firstWaiting(claim.team), inGlove: isInGlove(frame, claim) };
  });
  const later = board.checkpoints.map(function laterCB(marker) {
    return firstWaiting(marker.team) ? { ...marker, active: false } : marker;
  });
  return [...claimed.filter(function isOnTileCB(marker) { return !marker.inGlove; }), ...later].map(function addSizeCB(marker) {
    return { ...marker, size: marker.active ? nextSize(claims, marker.team) : 1 };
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

// The cell where a coin comes to rest. It flies up and towards its own team's side wall, so two teams' coins never meet,
// and lower near the top, so it stays on the screen.
export function coinLanding(team, { x, y }) {
  return { x: x + (team === "a" ? -1.3 : 1.3), y: y - Math.min(1.5, y - 1) };
}

function paintCoinFlip(frame, claim) {
  const { cell, palette } = frame;
  const progress = claim.still ? 0.5 : claim.sinceTouch / effectMs(frame);
  const flight = clamp(progress / COIN_LANDS);
  const { start } = claim;
  const landing = coinLanding(claim.team, start);
  const x = lerp(start.x, landing.x, easeOut(flight));
  const y = lerp(start.y, landing.y, Math.sin(Math.min(flight / 0.62, 1) * Math.PI / 2));
  inLocalSpace(frame, { x: (x + 0.5) * cell, y: (y + 0.5) * cell }, DIRECTIONS.right, function drawCB(context) {
    if (progress >= COIN_BURSTS) paintCoinBurst(context, palette.team[claim.team], (progress - COIN_BURSTS) / (1 - COIN_BURSTS));
    else paintSpinningCoin(context, palette, claim, claim.still ? 1 : Math.cos(progress * DESIGN_MS / 40));
  });
}

// On the floor, under the checkpoints and both snakes.
export function paintCoinFlips(frame, scores) {
  scores.filter(isClaimCB)
    .filter(function isFlyingCB(claim) { return claim.sinceTouch >= 0 && claim.sinceTouch < effectMs(frame); })
    .forEach(function paintCoinCB(claim) { paintCoinFlip(frame, claim); });
}

// --- 2. Grabbing the hot apple: On fire ---

// The grab whose effect is still playing, or nothing once its flames are gone or the apple is dropped.
export function currentGrab(scores, hold) {
  return scores.findLast(function isBurningCB(effect) {
    return effect.kind === "grab" && effect.team === hold?.team && effect.sinceTouch < FIRE_MS;
  });
}

// The hot apple stays on its tile until it is touched. A hooked one is drawn by the hook, on its way in.
export function isAppleWaiting(grab) {
  return Boolean(grab) && grab.sinceTouch < 0 && grab.by !== "hook";
}

// The ring shows when the apple has reached it.
export function isAppleInRing(grab) {
  return !grab || grab.sinceTouch >= (grab.still ? 0 : HOP_MS);
}

function traceFlames(context, size, height, lickTime, room) {
  context.beginPath();
  context.moveTo(-0.5 * size, 0.2);
  FLAMES.forEach(function flameCB([x, y, offset], index) {
    const lick = 1 + 0.14 * Math.sin(lickTime + offset);
    const isLast = index === FLAMES.length - 1;
    context.quadraticCurveTo((x - 0.2) * size, y * 0.5 * size * height * room, x * size, y * size * lick * height * room);
    context.quadraticCurveTo((x + 0.1) * size, y * 0.45 * size * height * room, (x + 0.17) * size, (isLast ? 0.1 : -0.42) * size * height);
  });
  context.quadraticCurveTo(0.6 * size, 0.45 * size, 0, 0.46 * size);
  context.quadraticCurveTo(-0.6 * size, 0.45 * size, -0.5 * size, 0.2);
  context.closePath();
}

// Over the body and under the ring. On the top row the ring hangs below the head, so the flames point down.
function paintFlames(frame, grab, head, ring) {
  const { cell, palette } = frame;
  const time = grab.sinceTouch;
  const height = grab.still ? 1 : clamp((time - HOP_MS + 40) / 70) * clamp((FIRE_MS - time) / 130);
  if (!height) return;
  const above = ring.y < head.y;
  const room = above ? clamp(Math.max(0.5, ring.y / cell / 1.5)) : 1;   // lower on the second row, where the screen ends
  const lickTime = grab.still ? 0 : time / 34;
  inLocalSpace(frame, ring, DIRECTIONS.right, function drawCB(context) {
    if (!above) context.scale(1, -1);
    traceFlames(context, 1.05, height, lickTime, room);
    outline(context, palette.team[grab.team], palette.ink, 0.05);
    traceFlames(context, 0.72, height, lickTime, room);
    context.fillStyle = palette.teamSoft[grab.team];
    context.fill();
  });
}

// The apple jumps in a small arc away from the head, so it never covers the eyes.
function paintAppleHop(frame, grab, head, ring) {
  const progress = grab.sinceTouch / HOP_MS;
  const start = grab.by === "hook" ? head : { x: (grab.x + 0.5) * frame.cell, y: (grab.y + 0.5) * frame.cell };
  const away = ring.y > head.y ? 1 : -1;
  const point = {
    x: lerp(start.x, ring.x, easeOut(progress)),
    y: lerp(start.y, ring.y, easeOut(progress)) + away * Math.sin(progress * Math.PI) * frame.cell * 0.35,
  };
  paintPickupArt(frame, point, frame.cell / 32, APPLE_ART);
}

// head and ring are the middles of the carrier's head and of its ring, in canvas pixels.
export function paintOnFire(frame, grab, head, ring) {
  if (!grab || grab.sinceTouch < 0) return;
  paintFlames(frame, grab, head, ring);
  if (!isAppleInRing(grab)) paintAppleHop(frame, grab, head, ring);
}

// --- 3. The fifth pickup: Count to five ---

// Where the five pickups land round a head, in cells from the board's top left corner. Near a side wall the arc moves
// inwards and a little away from the head, and near the top it hangs below, so it is always whole on the screen.
export function fiveSpots(head, columns) {
  const slide = Math.min(Math.max(head.x, ARC + 0.75), columns - ARC - 0.75) - head.x;
  const lift = Math.min(0.5, Math.abs(slide) * 0.5);
  const way = head.y < LOW_ROWS ? 1 : -1;
  return FIVE.map(function spotCB(index) {
    const angle = (162 - index * 36) * Math.PI / 180;
    return { x: head.x + slide + Math.cos(angle) * ARC, y: head.y + way * (lift + Math.sin(angle) * ARC) };
  });
}

// A checkpoint is a coin in the team's colour with its label, and an apple sits on a soft disc.
function paintCounted(frame, team, point, size, label) {
  const { cell, palette } = frame;
  inLocalSpace(frame, point, DIRECTIONS.right, function drawCB(context) {
    context.scale(size, size);
    context.beginPath();
    context.arc(0, 0, 0.46, 0, Math.PI * 2);
    outline(context, label ? palette.team[team] : palette.teamSoft[team], palette.ink, 0.05);
    if (!label) return;
    context.beginPath();
    context.arc(0, 0, 0.35, 0, Math.PI * 2);
    context.strokeStyle = palette.teamSoft[team];
    context.lineWidth = 0.04;
    context.stroke();
    paintLabel(context, palette, label, 0.44, palette.teamInk[team]);
  });
  if (!label) paintPickupArt(frame, point, cell * size * 0.03, APPLE_ART);
}

// One pickup pops out of the head after another, and then all five jump once. The count always starts at the first
// touch, also after an ability, because the winner screen opens at the same time every round.
function paintCount(frame, board, five, headPoint) {
  const { cell } = frame;
  const head = { x: headPoint.x / cell, y: headPoint.y / cell };
  const time = five.age - board.tickMs * TOUCH;
  const jump = five.still ? 0 : 0.3 * Math.sin(clamp((time - JUMP_START_MS) / JUMP_MS) * Math.PI);
  fiveSpots(head, board.columns).forEach(function countCB(spot, index) {
    const out = five.still ? 1 : clamp((time - POP_START_MS - index * POP_GAP_MS) / POP_MS);
    if (!out) return;
    const way = easeOut(out);
    const point = { x: lerp(head.x, spot.x, way) * cell, y: lerp(head.y, spot.y, way) * cell };
    paintCounted(frame, five.team, point, (five.still ? 1 : popIn(out)) * (1 + jump), five.labels?.[index]);
  });
}

// On top of everything, for as long as the board stays up after the round.
export function paintCountToFive(frame, board, scores, snakes) {
  scores.filter(function isFiveCB(effect) { return effect.kind === "five"; }).forEach(function paintCB(five) {
    const snake = snakes.find(function sameTeamCB({ team }) { return team === five.team; });
    if (snake) paintCount(frame, board, five, snake.points[0]);
  });
}
