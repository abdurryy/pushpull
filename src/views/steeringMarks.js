// View geometry: keep each initials badge and its outward chevron together on the board.
export const steeringMark = {
  radius: 0.29,
  font: 0.278,
  reach: 0.92,
  gap: 0.48,
  depth: 0.16,
  span: 0.40,
  stroke: 0.098,
  seatOffset: 0.37,
};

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

function makeMark(head, aim, lane, cell) {
  const { step } = aim;
  // A fixed sideways axis keeps seat 1 above seat 2 (horizontal) or to its left (vertical).
  const badge = move(head, cell * (step.x * steeringMark.reach + Math.abs(step.y) * lane),
    cell * (step.y * steeringMark.reach + Math.abs(step.x) * lane));
  const chevron = move(badge, step.x * cell * steeringMark.gap, step.y * cell * steeringMark.gap);
  return { ...aim, badge, chevron };
}

function footprints(mark, cell) {
  const depth = cell * (steeringMark.depth + steeringMark.stroke) / 2;
  const span = cell * (steeringMark.span + steeringMark.stroke) / 2;
  return [
    box(mark.badge, cell * steeringMark.radius),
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
