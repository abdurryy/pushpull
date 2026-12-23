// View helper: shows on the board what came out of a crate, who it touched and what changed (#692).
// Every result is told the same way: the crate opens, a white badge with the result pops up beside it, and a small
// team-coloured tag shows the change where it happens. Then it stands still until it leaves. The model's event says
// what happened. This file only decides how it looks.

import {
  DIRECTIONS, bodyPoint, circle, clamp, easeInOut, easeOut, lerp, paintBadge, paintIcon, paintPickupArt, paintWasHere,
  popIn, tailOf, toPixels,
} from "./boardShapes.js";
import { LUCKY_CRATE, OUTCOME_ART, REFILL_CRATE, SCISSORS_SHUT } from "./pickupArt.js";

// The timeline in milliseconds. A result moves for about 0.6 seconds and then stands still for the rest of --result-hold.
const OPEN_MS = 240;       // the crate gives a little and its lid hops off
const BADGE_AT = 80;       // the badge pops up
const TAG_AT = 260;        // the change is written at the tail
const MOVE_AT = 360;       // scissors, a snowflake or stolen tiles set off...
const LAND_AT = 620;       // ...and arrive
const LEAVE_MS = 140;
const BADGE_SIZE = 1.15;   // a little bigger than the cooldown badge on a snake's back
const FROZEN_SIZE = 0.9;

function otherTeam(team) {
  return team === "a" ? "b" : "a";
}

function snakeOf(snakes, team) {
  return snakes.find(function sameTeamCB(snake) { return snake.team === team; });
}

// Which snakes got longer or shorter, and by how much. Empty when nothing changed, so no false number shows.
export function lengthChanges({ outcome, kind, team, amount = 0 }) {
  const rival = otherTeam(team);
  const changes = {
    growth: [{ team, amount }],
    shrink: [{ team, amount: -amount }],
    steal: [{ team: rival, amount: -amount }, { team, amount }],
    snip: [{ team: rival, amount: -amount }],
    swap: [{ team, amount }, { team: rival, amount: -amount }],
  }[outcome] ?? (kind === "eat" ? [{ team, amount }] : []);
  return changes.filter(function changedCB(change) { return change.amount !== 0; });
}

// A Triple bite apple shows its +3 at the tail too. An ordinary apple keeps only its burst.
function isResult(effect) {
  return effect.x !== undefined && Boolean(effect.outcome || (effect.kind === "eat" && effect.amount > 1));
}

function nothingChanged({ outcome, amount, targetWaiting }) {
  return Boolean(outcome) && (amount === 0 || Boolean(targetWaiting));
}

// --- Finding clear space ---

// How much a round mark at a spot (in cells) would sit on: snakes, the cells just ahead of them, apples and checkpoints.
// Outside the board is worst, and the top rows belong to the TV's scoreboard.
function crowding(board, spot, radius) {
  const ahead = board.snakes.flatMap(function aheadCB({ body: [head], heading }) {
    const step = DIRECTIONS[heading];
    return [1, 2, 3].map(function cellAheadCB(count) { return { x: head.x + step.x * count, y: head.y + step.y * count }; });
  });
  const bodies = board.snakes.flatMap(function bodyCB(snake) { return snake.body; });
  const covered = [...bodies, ...ahead, ...board.apples, ...board.checkpoints].filter(function touchesCB(cell) {
    return Math.hypot(cell.x - spot.x, cell.y - spot.y) < radius + 0.45;
  });
  const outside = spot.x < radius - 0.5 || spot.y < radius - 0.5
    || spot.x > board.columns - 0.5 - radius || spot.y > board.rows - 0.5 - radius;
  return covered.length + (outside ? 100 : 0) + (spot.y < 1.6 ? 2 : 0);
}

function clearest(board, spots, radius) {
  return spots.reduce(function clearerCB(best, spot) {
    return crowding(board, spot, radius) < crowding(board, best, radius) ? spot : best;
  });
}

// Beside the crate first, then a little further away. The first spot with the least in the way wins.
const SIDES = [[0, -1], [0, 1], [-1, 0], [1, 0], [-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]];

export function badgeSpot(board, crate) {
  const spots = [1.5, 2.4].flatMap(function ringCB(distance) {
    return SIDES.map(function spotCB([x, y]) { return { x: crate.x + x * distance, y: crate.y + y * distance }; });
  });
  return clearest(board, spots, 0.8);
}

// How far from the tail a number sits, and the scissors that cut there.
const TAG_SPACE = { distance: 1, radius: 0.4 };
const SCISSORS_SPACE = { distance: 1.25, radius: 0.8 };

// The board when a team's tail has moved on a few cells along its own body.
function afterMoves(board, team, moves) {
  return { ...board, snakes: board.snakes.map(function movedCB(snake) {
    return snake.team === team ? { ...snake, body: snake.body.slice(0, Math.max(1, snake.body.length - moves)) } : snake;
  }) };
}

// The side of a team's tail with the most room. What stands there follows the tail, so the side has to be free now
// and three moves later.
export function tailSide(board, team, { distance, radius }) {
  if (!snakeOf(board.snakes, team)) return DIRECTIONS.up;
  const moments = [board, afterMoves(board, team, 3)];
  function crowdedness(side) {
    return moments.reduce(function addCB(sum, moment) {
      const tail = snakeOf(moment.snakes, team).body.at(-1);
      return sum + crowding(moment, { x: tail.x + side.x * distance, y: tail.y + side.y * distance }, radius);
    }, 0);
  }
  return Object.values(DIRECTIONS).reduce(function clearerCB(best, side) {
    return crowdedness(side) < crowdedness(best) ? side : best;
  });
}

// --- The results on the board now ---

// Chosen once per result, when it starts, so nothing jumps while the snakes move on.
function startResult(memory, board, effect, still) {
  const apple = board.apples[0];
  const before = memory.previousBoard?.apples[0];
  const moved = apple && before && (apple.x !== before.x || apple.y !== before.y);
  const appleFrom = effect.outcome === "appleDelivery" && effect.amount && moved ? before : null;
  // A delivered apple needs its whole way clear, so the badge doesn't hide it.
  const way = appleFrom ? [0, 0.25, 0.5, 0.75].map(function onTheWayCB(share) { return between(appleFrom, apple, share); }) : [];
  const spot = badgeSpot({ ...board, apples: [...board.apples, ...way] }, effect);
  // The numbers keep clear of the badge too. It is wider than a cell, so its four edges count as well.
  const edges = Object.values(DIRECTIONS).map(function edgeCB(side) { return { x: spot.x + side.x / 2, y: spot.y + side.y / 2 }; });
  const taken = { ...board, apples: [...board.apples, ...edges] };
  const rivalSpace = effect.outcome === "snip" && !still ? SCISSORS_SPACE : TAG_SPACE;
  const rival = otherTeam(effect.team);
  return { spot, appleFrom, sides: { [effect.team]: tailSide(taken, effect.team, TAG_SPACE), [rival]: tailSide(taken, rival, rivalSpace) } };
}

export function boxResults(frame, memory, board) {
  return board.effects
    .filter(isResult)
    .map(function addAgeCB(effect) {
      return { ...effect, age: frame.now - (memory.effectStarts.get(effect.id) ?? frame.now), still: frame.calm };
    })
    .filter(function isShowingCB(result) { return result.age >= 0 && result.age < frame.palette.resultMs; })
    .map(function addPlacesCB(result) {
      if (!memory.anchors.has(result.id)) memory.anchors.set(result.id, startResult(memory, board, result, result.still));
      return { ...result, ...memory.anchors.get(result.id) };
    });
}

// From 0 to 1 when something arrives at "start", and back to 0 when the result leaves.
function shownSize(frame, result, start) {
  if (result.still) return 1;
  return popIn((result.age - start) / frame.palette.popMs) * clamp((frame.palette.resultMs - result.age) / LEAVE_MS);
}

function travelShare(result) {
  return result.still ? 0 : easeInOut((result.age - MOVE_AT) / (LAND_AT - MOVE_AT));
}

function between(from, to, share) {
  return { x: lerp(from.x, to.x, share), y: lerp(from.y, to.y, share) };
}

// --- The parts ---

// The crate gives a little, its lid hops off and both are gone before the head covers the cell.
function paintOpening(frame, result) {
  const progress = result.age / OPEN_MS;
  if (result.still || progress >= 1 || !result.outcome) return;
  const { context, cell } = frame;
  const { base, lid } = result.outcome === "refill" ? REFILL_CRATE : LUCKY_CRATE;
  const centre = toPixels(frame, result);
  const hop = easeOut((progress - 0.2) / 0.8);
  const squash = 1 - 0.14 * Math.sin(Math.PI * clamp(progress * 2));
  context.save();
  context.globalAlpha = clamp((1 - progress) / 0.4);
  context.translate(centre.x, centre.y + cell * 0.4);
  context.scale(1, squash);
  paintPickupArt(frame, { x: 0, y: -cell * 0.4 }, cell / 32, base);
  context.translate(0, -cell * (0.4 + 0.4 * hop));
  context.rotate(-0.25 * hop);
  paintPickupArt(frame, { x: 0, y: 0 }, cell / 32, lid);
  context.restore();
}

// A small chip like the team chips on the other screens. Without a team it is white: nothing changed.
function paintTag(frame, point, text, team, size) {
  if (size <= 0) return;
  const { context, cell, palette, boardWidth, boardHeight } = frame;
  const unit = cell * size;
  context.save();
  context.font = palette.bold + " " + unit * 0.4 + "px " + palette.numbers;
  context.textAlign = "center";
  context.textBaseline = "middle";
  const width = context.measureText(text).width + unit * 0.36;
  const height = unit * 0.54;
  // Keep the whole tag on the board.
  const x = Math.min(boardWidth - width / 2 - cell * 0.08, Math.max(width / 2 + cell * 0.08, point.x));
  const y = Math.min(boardHeight - height / 2 - cell * 0.08, Math.max(height / 2 + cell * 0.08, point.y));
  context.beginPath();
  context.roundRect(x - width / 2, y - height / 2, width, height, unit * 0.16);
  context.strokeStyle = palette.ink;
  context.lineWidth = unit * 0.12;
  context.stroke();
  context.fillStyle = team ? palette.team[team] : palette.surface;
  context.fill();
  context.fillStyle = team ? palette.teamInk[team] : palette.ink;
  context.fillText(text, x, y + unit * 0.02);
  context.restore();
}

function changeText(amount) {
  return (amount > 0 ? "+" : "−") + Math.abs(amount);
}

// Beside a team's tail, on the side that had room when the result started. It follows the tail.
function besideTail(frame, snake, side, { distance }) {
  const { point } = tailOf(snake);
  return { x: point.x + side.x * distance * frame.cell, y: point.y + side.y * distance * frame.cell };
}

// Where the badge is now. Scissors go to the rival's tail and a snowflake to its back. Every other badge stays put.
function badgePoint(frame, result, snakes) {
  const spot = toPixels(frame, result.spot);
  const rival = snakeOf(snakes, otherTeam(result.team));
  if (!rival || nothingChanged(result)) return spot;
  if (result.outcome === "snip") return between(spot, besideTail(frame, rival, result.sides[rival.team], SCISSORS_SPACE), travelShare(result));
  if (result.outcome === "freeze") return between(spot, bodyPoint(frame, rival, 1.25), travelShare(result));
  return spot;
}

function badgeArt(result) {
  const cut = result.outcome === "snip" && !result.still && result.age >= LAND_AT && !nothingChanged(result);
  return cut ? SCISSORS_SHUT : OUTCOME_ART[result.outcome];
}

// What hangs under the badge itself: a charge, a cut, or that nothing changed.
function badgeTag(result) {
  if (nothingChanged(result)) return { text: "No change", team: null, at: TAG_AT };
  if (result.outcome === "refill") return { text: "+1", team: result.team, at: TAG_AT };
  if (cutsAtTail(result)) return { text: changeText(-result.amount), team: otherTeam(result.team), at: LAND_AT };
  return null;
}

// The scissors carry their number to the tail. With reduced motion they stay by the crate and the number stands alone.
function cutsAtTail(result) {
  return result.outcome === "snip" && !result.still;
}

function paintResultBadge(frame, result, snakes) {
  // Once the snowflake has landed, paintFrozen draws it for as long as the snake is frozen.
  if (result.outcome === "freeze" && !result.still && result.age >= LAND_AT && !nothingChanged(result)) return;
  const { context, cell } = frame;
  const size = BADGE_SIZE * shownSize(frame, result, BADGE_AT);
  if (size <= 0) return;
  const point = badgePoint(frame, result, snakes);
  paintBadge(frame, point, result.team, 1, size);
  if (result.outcome === "refill") {
    paintIcon(frame, point, result.icon, size);
  } else {
    context.save();
    context.translate(point.x, point.y);
    // The two arrows trade places as the lengths do.
    if (result.outcome === "swap" && !nothingChanged(result)) context.rotate(Math.PI * travelShare(result));
    paintPickupArt(frame, { x: 0, y: 0 }, cell * 0.72 * size / 32, badgeArt(result), result.team);
    context.restore();
  }
  const tag = badgeTag(result);
  if (!tag) return;
  // Scissors above a tail carry their number on top, so it doesn't land on the snake.
  const above = cutsAtTail(result) && result.sides[otherTeam(result.team)] === DIRECTIONS.up && !nothingChanged(result);
  paintTag(frame, { x: point.x, y: point.y + cell * (above ? -0.74 : 0.74) }, tag.text, tag.team, shownSize(frame, result, tag.at));
}

// The numbers at the tails, and where each one stands now.
function tailNumbers(frame, result, snakes) {
  if (result.targetWaiting || cutsAtTail(result)) return [];
  return lengthChanges(result)
    .filter(function isOnBoardCB({ team }) { return snakeOf(snakes, team); })
    .map(function addPointCB({ team, amount }) {
      return { team, amount, point: besideTail(frame, snakeOf(snakes, team), result.sides[team], TAG_SPACE) };
    });
}

// The collector's gain from a heist waits until the tiles are there.
function paintChanges(frame, result, snakes) {
  tailNumbers(frame, result, snakes).forEach(function paintChangeCB({ team, amount, point }) {
    const arrives = result.outcome === "steal" && team === result.team;
    paintTag(frame, point, changeText(amount), team, shownSize(frame, result, arrives ? LAND_AT : TAG_AT));
  });
}

// What a result covers now, with its reach in cells, so the players' faces and arrows keep out of its way.
export function resultAreas(frame, result, snakes) {
  const numbers = tailNumbers(frame, result, snakes).map(function areaCB({ point }) { return { point, reach: 0.5 }; });
  return result.outcome ? [{ point: badgePoint(frame, result, snakes), reach: 0.8 }, ...numbers] : numbers;
}

// Length heist: one dot in the rival's colour for each stolen tile, from the rival's tail to the collector's.
function paintStolenTiles(frame, result, snakes) {
  const from = snakeOf(snakes, otherTeam(result.team));
  const to = snakeOf(snakes, result.team);
  if (result.outcome !== "steal" || result.still || !from || !to) return;
  for (let index = 0; index < result.amount; index += 1) {
    const share = easeInOut((result.age - MOVE_AT - index * 40) / (LAND_AT - MOVE_AT));
    if (share <= 0 || share >= 1) continue;
    const point = between(tailOf(from).point, tailOf(to).point, share);
    circle(frame.context, point.x, point.y, frame.cell * 0.22, frame.palette.ink);
    circle(frame.context, point.x, point.y, frame.cell * 0.16, frame.palette.team[from.team]);
  }
}

export function paintBoxResults(frame, results, snakes) {
  results.forEach(function paintResultCB(result) {
    paintOpening(frame, result);
    if (result.appleFrom && (result.still || result.age < frame.palette.effectMs)) paintWasHere(frame, toPixels(frame, result.appleFrom));
    paintStolenTiles(frame, result, snakes);
    paintChanges(frame, result, snakes);
    if (result.outcome) paintResultBadge(frame, result, snakes);
  });
}

// Apple delivery: the apple slides from its old cell to the new one. Null when it already lies where the board says.
export function deliveredApple(frame, results, apple) {
  const delivery = results.find(function movesAppleCB(result) { return result.appleFrom; });
  if (!delivery || delivery.still || delivery.age >= frame.palette.effectMs) return null;
  return between(delivery.appleFrom, apple, easeInOut(delivery.age / frame.palette.effectMs));
}

// Triple bite: while a team has the bonus, the apple carries that team's +3.
export function paintBonusTags(frame, snakes, apples) {
  snakes.filter(function hasBonusCB(snake) { return snake.bonusApples; }).forEach(function paintBonusCB(snake) {
    const side = snake.team === "a" ? -1 : 1;
    apples.forEach(function paintAtAppleCB(apple) {
      const point = toPixels(frame, apple);
      paintTag(frame, { x: point.x + side * frame.cell * 0.55, y: point.y - frame.cell * 0.42 }, "+3", snake.team, 0.8);
    });
  });
}

// Freeze: the snowflake rides behind the head until the snake moves again. Its ring empties as the time runs out.
export function paintFrozen(frame, memory, board, snakes) {
  const { now, calm, palette, cell } = frame;
  for (const snake of snakes) {
    const last = board.effects.findLast(function aboutSnakeCB(effect) {
      return (effect.outcome === "freeze" && !effect.targetWaiting && effect.team !== snake.team)
        || (effect.kind === "crash" && effect.team === snake.team);
    });
    // Only a Lucky Box freezes with a snowflake. A snake waiting after a crash has no badge.
    const places = last?.outcome === "freeze" && memory.anchors.get(last.id);
    if (!places || (!calm && now - memory.effectStarts.get(last.id) < LAND_AT)) continue;
    if (snake.frozenTicks) places.ticks ??= snake.frozenTicks;
    else places.thawedAt ??= now;
    const size = snake.frozenTicks ? FROZEN_SIZE : FROZEN_SIZE * (calm ? 0 : 1 - clamp((now - places.thawedAt) / LEAVE_MS));
    if (size <= 0) continue;
    const point = bodyPoint(frame, snake, 1.25);
    const passed = calm ? 0 : clamp((now - memory.changedAt) / board.tickMs);
    const ring = snake.frozenTicks ? clamp((snake.frozenTicks - passed) / places.ticks) : 0;
    paintBadge(frame, point, last.team, ring, size);
    paintPickupArt(frame, point, cell * 0.72 * size / 32, OUTCOME_ART.freeze, last.team);
  }
}
