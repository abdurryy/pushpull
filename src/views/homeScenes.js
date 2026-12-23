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
  { id: "in-sync", rule: "Your snake only moves when both of you steer the same way." },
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
        board.box = { x: 3, y: 5 };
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
    case "in-sync":
    case "switcheroo": {
      const waiting = step < 5;
      a = pose("a", race, Math.max(0, step - 5));
      a.torn = waiting;
      board.apples = [{ x: 10, y: 1 }];
      if (mode.id === "switcheroo") board.flipCues = [{ team: "a", text: "P1 flipped" }];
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

  const disagreement = mode.id === "switcheroo" ? ["left", "right"] : ["up", "down"];
  return {
    ...board, snakes: [a, b],
    inputs: { a: a.torn ? disagreement : [a.heading, a.heading], b: [b.heading, b.heading] },
  };
}
