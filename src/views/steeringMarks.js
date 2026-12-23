// View geometry: keep each player's badge (their snake's face, or their initials) and its outward chevron
// together on the board. All sizes are in board cells.
export const steeringMark = {
  radius: 0.29,       // the team-coloured circle, which is the snake's head
  font: 0.278,
  hat: 0.34,          // the tallest hat reaches this far above the circle (#678)
  halfWidth: 0.43,    // and the widest one this far to each side of the face's centre
  reach: 0.63,        // from the snake's head to the nearest edge of the badge's room
  gap: 0.57,          // badge centre to chevron centre, so a wide hat never touches the chevron
  gapAbove: 0.8,      // a chevron above the badge also clears the tallest hat
  depth: 0.16,
  span: 0.40,
  stroke: 0.098,
  seatOffset: 0.57,   // teammates steering the same way: the lower hat never covers the upper face
};

// Where the head sits in the snake drawing (snakeArt.jsx, 100 units wide): its circle, and the crop that holds
// the tallest and widest hats above it. The badge's circle is drawn at the size of this head circle.
export const faceArt = { x: 50, y: 74, radius: 34, view: { x: 0, y: -2, width: 100, height: 112 } };

const nearby = [];
for (let y = -10; y <= 10; y += 1) {
  for (let x = -10; x <= 10; x += 1) nearby.push({ x: x / 4, y: y / 4 });
}
nearby.sort((a, b) => a.x ** 2 + a.y ** 2 - b.x ** 2 - b.y ** 2);

function box({ x, y }, halfWidth, halfHeight = halfWidth) {
  return { left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight };
}

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function move(point, x, y) {
  return { x: point.x + x, y: point.y + y };
}

// How far the badge's room reaches from its centre towards the snake's head. The hat makes it reach
// further on the top, so a badge below the head sits further down.
function headSideOfBadge(step) {
  if (step.x) return steeringMark.halfWidth;
  return step.y > 0 ? steeringMark.radius + steeringMark.hat : steeringMark.radius;
}

function makeMark(head, aim, lane, cell) {
  const { step } = aim;
  const out = steeringMark.reach + headSideOfBadge(step);
  // A fixed sideways axis keeps seat 1 above seat 2 (horizontal) or to its left (vertical).
  const badge = move(head, cell * (step.x * out + Math.abs(step.y) * lane),
    cell * (step.y * out + Math.abs(step.x) * lane));
  const gap = step.y < 0 ? steeringMark.gapAbove : steeringMark.gap;
  const chevron = move(badge, step.x * cell * gap, step.y * cell * gap);
  return { ...aim, badge, chevron };
}

// The badge always stands upright, so its room is the circle plus the hat above it, whichever way the player steers.
function badgeRoom({ x, y }, cell) {
  return {
    left: x - cell * steeringMark.halfWidth,
    right: x + cell * steeringMark.halfWidth,
    top: y - cell * (steeringMark.radius + steeringMark.hat),
    bottom: y + cell * steeringMark.radius,
  };
}

function footprints(mark, cell) {
  const depth = cell * (steeringMark.depth + steeringMark.stroke) / 2;
  const span = cell * (steeringMark.span + steeringMark.stroke) / 2;
  return [
    badgeRoom(mark.badge, cell),
    box(mark.chevron, mark.step.x ? depth : span, mark.step.x ? span : depth),
  ];
}

function translated(marks, x, y) {
  return marks.map(mark => ({ ...mark, badge: move(mark.badge, x, y), chevron: move(mark.chevron, x, y) }));
}

function fits(marks, cell, arena, occupied) {
  const reserved = [...occupied];
  for (const mark of marks) {
    for (const shape of footprints(mark, cell)) {
      if (shape.left < arena.left || shape.right > arena.right || shape.top < arena.top || shape.bottom > arena.bottom
        || reserved.some(other => overlaps(shape, other))) return false;
      reserved.push(shape);
    }
  }
  return true;
}

function nearbyPlacement(marks, cell, arena, occupied) {
  const shapes = marks.flatMap(mark => footprints(mark, cell));
  const x = Math.max(arena.left - Math.min(...shapes.map(shape => shape.left)),
    Math.min(0, arena.right - Math.max(...shapes.map(shape => shape.right))));
  const y = Math.max(arena.top - Math.min(...shapes.map(shape => shape.top)),
    Math.min(0, arena.bottom - Math.max(...shapes.map(shape => shape.bottom))));
  for (const offset of nearby) {
    const candidate = translated(marks, x + offset.x * cell, y + offset.y * cell);
    if (fits(candidate, cell, arena, occupied)) return candidate;
  }
  return [];
}

export function placeSteeringMarks({ head, aims, cell, arena, occupied }) {
  const matching = aims.length === 2 && aims[0].direction === aims[1].direction;
  const preferred = aims.map((aim, index) => makeMark(head, aim, matching ? (index ? 1 : -1) * steeringMark.seatOffset : 0, cell));
  if (matching) {
    // At a checkpoint the two marks can bracket the objective while keeping their seat order.
    for (const spacing of [1, 2, 3]) {
      const pair = aims.map((aim, index) => makeMark(head, aim, (index ? 1 : -1) * steeringMark.seatOffset * spacing, cell));
      if (fits(pair, cell, arena, occupied)) return pair;
    }
    const pair = nearbyPlacement(preferred, cell, arena, occupied);
    if (pair.length) return pair;
  }
  const reserved = [...occupied];
  const placed = [];
  for (const mark of preferred) {
    const [available] = nearbyPlacement([mark], cell, arena, reserved);
    if (!available) continue;
    placed.push(available);
    reserved.push(...footprints(available, cell));
  }
  return placed;
}

export function steeringFootprints(marks, cell) {
  return marks.flatMap(mark => footprints(mark, cell));
}
