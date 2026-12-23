// View data: choreographed positions for the title and the mode previews, drawn by GameBoard.
export function titleBoard(width, height, step = 0) {
  // Keep the grid square and centre the title between two rows, even on a wide, short TV.
  const narrow = height >= width || width < 560;
  const columns = narrow ? Math.max(9, Math.round(18 * width / height)) : Math.max(20, Math.ceil(11 * width / height));
  const rows = 2 * Math.ceil(height * columns / width / 2);
  const x = Math.floor(columns / 2) - (narrow ? 0 : 7);
  const y = rows / 2 - (narrow ? 5 : 4);
  function mirrorCB({ x, y }) {
    return { x: columns - 1 - x, y: rows - 1 - y };
  }

  // On wide screens the two halves join at the sides. Phones wrap above and below the text.
  const edge = x === 3 ? 0 : 1;
  const path = [narrow ? { x: 0, y } : { x: edge, y: y + 3 }];
  function lineTo(endX, endY) {
    let { x, y } = path.at(-1);
    while (x !== endX || y !== endY) {
      x += Math.sign(endX - x);
      y += Math.sign(endY - y);
      path.push({ x, y });
    }
  }
  if (narrow) {
    const top = y - (height < 520 ? 1 : 2);
    lineTo(0, top);
    lineTo(x - 2, top);
    lineTo(x - 2, y);
    lineTo(columns - 1, y);
  } else {
    lineTo(x, y + 3);
    lineTo(x, y);
    lineTo(columns - 1 - edge, y);
    lineTo(columns - 1 - edge, rows / 2 - 1);
    path.push(...path.map(mirrorCB));
  }

  const start = path.findIndex(function startCB(cell) {
    return cell.x === x + (narrow ? 1 : 3) && cell.y === y;
  });
  function point(index) {
    return path[(start + index + path.length) % path.length];
  }
  const body = Array.from({ length: narrow ? 8 : 10 }, function partCB(_, index) {
    return point(step - index);
  });
  const a = snakePose("a", body);
  const b = snakePose("b", body.map(mirrorCB));

  // The first fruit is two moves ahead. Leave room for the tail before another appears.
  const spacing = narrow ? 8 : Math.floor(path.length / 4);
  const nextBite = 2 + Math.ceil((step - 2) / spacing) * spacing;
  const apple = point(nextBite);
  const tailClear = nextBite - step < path.length - body.length;
  return {
    columns, rows, snakes: [a, b],
    fruit: tailClear ? [apple, mirrorCB(apple)] : [],
    biting: step === nextBite,
  };
}

export const previews = [
  { id: "double-snake", rule: "Eat apples to grow. Outlast the other team." },
  { id: "orchard-sprint", still: 4, rule: "Race to five apples. Crash and you go back to the start." },
  { id: "wraparound", still: 5, rule: "Leave one edge and come back on the opposite side." },
  { id: "checkpoint-chase", rule: "Race through your three checkpoints in order." },
  { id: "hot-apple", still: 7, rule: "Carry the apple to the marked quarter and keep moving inside it." },
  { id: "closing-walls", rule: "Get inside the dashed line before the walls close in." },
  { id: "switcheroo", rule: "One player’s controls reverse. Steer together to move." },
];

// Each strip is a sequence of cells, starting with the tail. GameBoard glides between poses.
// These are twelve-step illustrations of the rules, independent of any room or running round.
const race = [
  [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3],
  [7, 2], [7, 1], [8, 1], [9, 1], [10, 1], [11, 1], [12, 1], [13, 1],
];
const wrap = [
  [6, 5], [5, 5], [4, 5], [3, 5], [2, 5], [1, 5], [0, 5], [15, 5],
  [14, 5], [13, 5], [12, 5], [12, 4], [12, 3], [11, 3], [10, 3], [9, 3],
];
const escape = [
  [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [4, 3],
  [5, 3], [6, 3], [7, 3], [8, 3], [9, 3], [10, 3], [11, 3], [12, 3],
];
const wall = [
  [15, 4], [14, 4], [13, 4], [12, 4], [12, 5], [12, 6], [12, 7],
];

function cellCB([x, y]) {
  return { x, y };
}

function oppositeCB([x, y]) {
  return [15 - x, 7 - y];
}

function pose(team, trail, step, length = 4) {
  const end = step + 4;
  const body = trail.slice(end - length, end).reverse().map(cellCB);
  return snakePose(team, body);
}

export function snakePose(team, body) {
  const [head, neck] = body;
  let heading = head.x > neck.x ? "right" : "left";
  if (head.y !== neck.y) heading = head.y > neck.y ? "down" : "up";
  if (Math.abs(head.x - neck.x) > 1) heading = head.x === 0 ? "right" : "left";
  return { team, heading, body };
}

function checkpoints(team, trail, step) {
  const markers = [];
  for (const [index, time] of [3, 6, 12].entries()) {
    if (step < time) {
      markers.push({
        ...cellCB(trail[time + 3]), team,
        label: team.toUpperCase() + (index + 1), active: markers.length === 0,
      });
    }
  }
  return markers;
}

// Double Snake: Team B's head reaches the Lucky Box on this step and gets Growth spurt, with the same event as a
// real round (luckyBoxRules.js).
const BOX_STEP = 9;
const BOX_CELL = { x: 5, y: 6 };

function openBox(board, step) {
  if (step < BOX_STEP) {
    board.box = BOX_CELL;
    return;
  }
  board.effects.push({ kind: "luckyGain", outcome: "growth", amount: 3, team: "b", id: 2, ...BOX_CELL });
}

export function previewBoard(mode, step) {
  const other = race.map(oppositeCB);
  let a = pose("a", race, step);
  let b = pose("b", other, step);
  const board = { columns: 16, rows: 8, apples: [{ x: 7, y: 3 }] };

  switch (mode.id) {
    case "double-snake":
    case "orchard-sprint":
      if (step >= 4) {
        a = pose("a", race, step, 5);
        board.apples = [{ x: 14, y: 1 }];
        board.effects = [{ kind: "eat", team: "a", id: 1, x: 7, y: 3 }];
      }
      if (mode.id === "double-snake") {
        openBox(board, step);
        // Growth keeps the tail in place, so the snake gets one tile longer on each move after the box.
        if (step > BOX_STEP) b = pose("b", other, step, Math.min(4 + step - BOX_STEP, 7));
      } else if (step < 5) {
        b = pose("b", wall, Math.min(step, 3));
        b.crashed = step === 4;
      } else {
        b = pose("b", other, step - 5);
      }
      break;
    case "wraparound":
      a = pose("a", wrap, step);
      b = pose("b", wrap.map(oppositeCB), step);
      break;
    case "switcheroo": {
      const waiting = step < 5;
      a = pose("a", race, Math.max(0, step - 5));
      a.torn = waiting;
      board.apples = [{ x: 10, y: 1 }];
      board.flipCues = [{ team: "a", text: "P1 flipped" }];
      break;
    }
    case "checkpoint-chase":
      board.apples = [];
      board.checkpoints = [...checkpoints("a", race, step), ...checkpoints("b", other, step)];
      break;
    case "hot-apple":
      board.apples = [{ x: 7, y: 3, kind: "hot" }];
      if (step >= 4) {
        board.apples = [];
        const reached = step >= 7;
        board.appleHold = { team: "a", ticksLeft: 16, limit: 16,
          target: { quarter: "top-right", movesLeft: reached ? 0 : 11 - step, reached,
            area: { left: 8, right: 15, top: 0, bottom: 3 } } };
      }
      break;
    case "closing-walls": {
      a = pose("a", escape, step);
      b = pose("b", escape.map(oppositeCB), step);
      const inner = { left: 1, top: 1, right: 14, bottom: 6 };
      board.apples = [{ x: 8, y: 2 }];
      board.safeArea = step < 7 ? { left: 0, top: 0, right: 15, bottom: 7 } : inner;
      if (step < 7) board.nextSafeArea = inner;
      break;
    }
  }

  return {
    ...board, snakes: [a, b],
    inputs: { a: a.torn ? ["left", "right"] : [a.heading, a.heading], b: [b.heading, b.heading] },
  };
}

// --- Ability clips (#657): how to use Dash, Hook and Reach in each mode, for Browse modes ---
// Each clip is eight ticks of team A on row 3, steering right with both sticks. On tick 3 the ability lands, with
// the same effect the game draws (#656). The ticks before it set the scene, the ones after show the result.
// The round plays for twelve moves and then holds before the first ability.
export const OVERVIEW_STEPS = 16;
export const CLIP_STEPS = 8;
export const ACTION_STEP = 3;

// The vote reveal plays each clip once, then holds the last frame for the countdown.
export function revealClip(step, abilityCount) {
  if (step < OVERVIEW_STEPS || abilityCount === 0) {
    return { ability: -1, step: Math.min(step, OVERVIEW_STEPS - 1) };
  }
  const abilityStep = Math.min(step - OVERVIEW_STEPS, abilityCount * CLIP_STEPS - 1);
  return { ability: Math.floor(abilityStep / CLIP_STEPS), step: abilityStep % CLIP_STEPS };
}

// The cells of a row from one column to another, one column at a time.
function rowCells(y, columns) {
  return columns.map(function cellOfRowCB(x) { return [x, y]; });
}

function count(from, to) {
  const step = from < to ? 1 : -1;
  return Array.from({ length: Math.abs(to - from) + 1 }, function columnCB(_, index) { return from + index * step; });
}

function at(path, index) {
  return cellCB(path[index]);
}

// A snake whose head is at path[head], with the cells behind it as its body.
function trailPose(team, path, head, length) {
  return snakePose(team, path.slice(head - length + 1, head + 1).reverse().map(cellCB));
}

// The way to set up each mode's two clips. "apple" is the apple the ability takes, "start" the head's place on
// the path at tick 0. Everything else is drawn by the mode's own extras below.
function clipSetup(modeId, abilityId) {
  const setup = {
    path: rowCells(3, count(0, 15)), start: 3, length: 4,
    other: rowCells(6, count(15, 0)), spare: [], apple: abilityId === "dash" ? 2 : abilityId === "hook" ? 4 : null,
  };
  if (modeId === "orchard-sprint" && abilityId === "dash") {
    // Team B races up to the same apple, one tick too late, and turns away.
    setup.other = [[10, 7], [9, 7], [8, 7], [7, 7], [7, 6], [7, 5], [7, 4], [6, 4], [5, 4], [4, 4], [3, 4]];
  }
  if (modeId === "wraparound" && abilityId === "dash") {
    // The head is on the right edge when the team dashes, so the extra step lands on the left side.
    setup.path = rowCells(3, [...count(10, 15), ...count(0, 7)]);
    setup.apple = null;
    setup.spare = [{ x: 3, y: 1 }];
  }
  if (modeId === "hot-apple" && abilityId === "dash") {
    // Team A carries the hot apple. The extra step takes it into the marked quarter on the press.
    setup.start = 4;
    setup.apple = null;
  }
  if (modeId === "closing-walls" && abilityId === "dash") {
    // A longer snake, whose tail only clears the closing edge with the extra step.
    setup.start = 4;
    setup.length = 5;
    setup.apple = null;
    setup.spare = [{ x: 10, y: 1 }];
  }
  if (modeId === "checkpoint-chase") setup.apple = null;
  return setup;
}

// The effect the game emits for the ability (teamAbilities.js): where it starts, which way, and what it takes.
function abilityEffect(abilityId, path, before) {
  const effect = { id: 1, kind: abilityId, actionId: abilityId, team: "a", direction: "right", ...at(path, before) };
  if (abilityId === "hook") return { ...effect, apple: at(path, before + 4), to: at(path, before + 1) };
  if (abilityId === "reach") {
    const next = at(path, before + 1);
    return { ...effect, ...next, side: "up", target: { x: next.x, y: next.y - 1 }, label: "A1" };
  }
  return effect;
}

// Mode details around the clip: the hot apple's quarter, the closing walls, the flags and the flip cue.
function addModeExtras(board, modeId, abilityId, step, head) {
  const acted = step >= ACTION_STEP;
  if (modeId === "hot-apple") {
    const area = abilityId === "dash"
      ? { quarter: "top-right", area: { left: 8, right: 15, top: 0, bottom: 3 } }
      : { quarter: "bottom-right", area: { left: 8, right: 15, top: 4, bottom: 7 } };
    if (abilityId === "dash" || acted) {
      const reached = head.x >= area.area.left && head.y >= area.area.top && head.y <= area.area.bottom;
      const movesLeft = Math.max(0, area.area.left - head.x) + Math.max(0, area.area.top - head.y);
      board.appleHold = { team: "a", ticksLeft: Math.max(1, 6 - step), limit: 16,
        target: { ...area, movesLeft, reached } };
    }
    board.apples = board.apples.map(function hotCB(apple) { return { ...apple, kind: "hot" }; });
  }
  if (modeId === "closing-walls") {
    const inner = abilityId === "dash" ? { left: 5, top: 1, right: 14, bottom: 6 } : { left: 1, top: 1, right: 14, bottom: 6 };
    const closed = abilityId === "dash" && step > ACTION_STEP;
    board.safeArea = closed ? inner : { left: 0, top: 0, right: 15, bottom: 7 };
    if (!closed) board.nextSafeArea = inner;
  }
  if (modeId === "checkpoint-chase") {
    // Dash crosses the next flag on its first step. Reach collects the one beside the next cell.
    const flag = abilityId === "dash" ? { x: 6, y: 3 } : { x: 6, y: 2 };
    board.checkpoints = [
      ...(acted ? [] : [{ ...flag, team: "a", label: "A1", active: true }]),
      { x: 13, y: 1, team: "a", label: "A2", active: acted },
      { x: 2, y: 4, team: "b", label: "B2", active: true },
    ];
  }
  if (modeId === "switcheroo") board.flipCues = [{ team: "a", text: "P1 flipped" }];
}

// One tick of a clip, in the same shape previewBoard returns, so GameBoard can draw it.
export function abilityBoard(modeId, abilityId, step) {
  const setup = clipSetup(modeId, abilityId);
  const acted = step >= ACTION_STEP;
  const before = setup.start + ACTION_STEP - 1;   // the head's place on the press
  const headIndex = setup.start + step + (abilityId === "dash" && acted ? 1 : 0);
  const ate = acted && setup.apple !== null;
  // A Hot Apple pickup makes the team the carrier without growing (hotAppleRules.js). Every other apple grows it.
  const grows = ate && modeId !== "hot-apple";
  const a = trailPose("a", setup.path, headIndex, setup.length + (grows ? 1 : 0));
  const b = trailPose("b", setup.other, 3 + step, 4);
  const apples = ate || setup.apple === null ? [...setup.spare] : [at(setup.path, before + setup.apple), ...setup.spare];
  const board = { columns: 16, rows: 8, apples, snakes: [a, b], effects: [] };

  // The effect stays for the press and the tick after it, so it can play to the end.
  if (step === ACTION_STEP || step === ACTION_STEP + 1) {
    board.effects.push(abilityEffect(abilityId, setup.path, before));
    if (grows) board.effects.push({ id: 2, kind: "eat", team: "a", ...a.body[0] });
  }
  addModeExtras(board, modeId, abilityId, step, a.body[0]);
  // In Switcheroo, P1's controls are flipped and the abilities read the flipped steering, so P1 pushes left to go right.
  const sticks = modeId === "switcheroo" ? ["left", "right"] : ["right", "right"];
  return { ...board, inputs: { a: sticks, b: [b.heading, b.heading] } };
}

// What the clip shows, for a screen reader: the board's description while it plays.
const clipResults = {
  "double-snake": {
    dash: "Team A dashes and takes the apple two tiles ahead in one tick.",
    hook: "Team A hooks the apple four tiles ahead, pulls it in and eats it.",
  },
  "orchard-sprint": {
    dash: "Team A dashes and takes the apple just before Team B can reach it.",
    hook: "Team A hooks an apple four tiles away and collects it.",
  },
  wraparound: {
    dash: "Team A dashes across the right edge and takes its extra step on the left side.",
    hook: "Team A hooks an apple down a clear lane and eats it.",
  },
  "hot-apple": {
    dash: "Team A dashes into the marked quarter with the hot apple before time runs out.",
    hook: "Team A hooks the loose hot apple, and the bottom-right quarter becomes its target.",
  },
  "closing-walls": {
    dash: "Team A dashes so its tail clears the closing edge before the wall moves in.",
    hook: "Team A hooks an apple inside the safe area and eats it.",
  },
  switcheroo: {
    dash: "P1's controls are flipped, so P1 pushes left and P2 right. Both steer right, and Team A dashes one extra tile.",
    hook: "During the flip P1 pushes left to aim right with P2, and Team A hooks the apple in.",
  },
  "checkpoint-chase": {
    dash: "Team A dashes across flag A1 on the first step and finishes the second step.",
    reach: "Team A drives past flag A1 and Reach collects it from the side without turning.",
  },
};

export function clipResult(modeId, abilityId) {
  return clipResults[modeId]?.[abilityId] ?? "";
}

// The small picture on each ability's button: the ability's own moment, held still, in a strip six columns wide
// and the board's full height. Every apple mode shares one.
const THUMB_COLUMNS = 6;
const THUMB_ROWS = 8;

function shiftCell(cell, left, top) {
  return cell && { ...cell, x: cell.x - left, y: cell.y - top };
}

export function abilityThumbnail(abilityId) {
  const board = abilityBoard(abilityId === "reach" ? "checkpoint-chase" : "double-snake", abilityId, ACTION_STEP);
  const effect = board.effects.find(function isAbilityCB(candidate) { return candidate.kind === abilityId; });
  const snake = board.snakes[0];
  const tail = snake.body[snake.body.length - 1];
  const left = { dash: tail.x - 2, hook: effect.x - 1, reach: effect.x - 3 }[abilityId];
  const top = 0;
  function moveCB(cell) { return shiftCell(cell, left, top); }
  // A hooked apple stays in the hook in the still picture, as on the TV with reduced motion.
  const apples = abilityId === "hook" ? [effect.apple] : board.apples;
  return {
    columns: THUMB_COLUMNS, rows: THUMB_ROWS,
    snakes: [{ ...snake, body: snake.body.map(moveCB) }],
    apples: apples.map(moveCB),
    checkpoints: (board.checkpoints ?? []).map(moveCB),
    // "hold" draws the effect as its still picture and keeps it (boardPainter.js).
    effects: [{ ...moveCB(effect), apple: moveCB(effect.apple), to: moveCB(effect.to), target: moveCB(effect.target), hold: true }],
  };
}
