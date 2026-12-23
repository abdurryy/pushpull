// Model rules: two teammates steer each cursor and hold a direction together to submit.
export const ANSWER_DIRECTIONS = ["up", "left", "down", "right"];
const HOLD_TICKS = 3;

function freshCursor() {
  return { index: null, ticks: 0, needsRelease: true, wrong: null };
}

export function newTriviaCursors() {
  return { a: freshCursor(), b: freshCursor() };
}

export function triviaAim([first, second]) {
  const firstIndex = ANSWER_DIRECTIONS.indexOf(first);
  const secondIndex = ANSWER_DIRECTIONS.indexOf(second);
  // One teammate can aim alone. Submitting still needs both sticks.
  if (firstIndex >= 0 && secondIndex >= 0 && Math.abs(firstIndex - secondIndex) === 2) return -1;
  return firstIndex >= 0 ? firstIndex : secondIndex;
}

function moveCursor(cursor, inputs) {
  const [first, second] = inputs;
  if (!first && !second) return { ...cursor, index: null, ticks: 0, needsRelease: false };
  if (cursor.needsRelease) return cursor;
  const index = triviaAim(inputs);
  if (index === -1) return { ...cursor, index: null, ticks: 0 };
  const previousTicks = cursor.index === index ? cursor.ticks : 0;
  return { ...cursor, index, ticks: first === second ? previousTicks + 1 : 0, wrong: null };
}

export function checkTriviaTick(previous, inputs, question) {
  const correct = [];
  const cursors = {};
  for (const team of ["a", "b"]) {
    const cursor = moveCursor(previous[team], inputs[team]);
    cursors[team] = cursor;
    if (cursor.ticks < HOLD_TICKS) continue;
    if (question.answers[cursor.index] === question.correctAnswer) {
      correct.push(team);
    } else {
      cursors[team] = { ...cursor, ticks: 0, needsRelease: true, wrong: cursor.index };
    }
  }
  return { cursors, correct };
}
