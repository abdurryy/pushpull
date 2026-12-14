// Model rules: two teammates steer each cursor and hold a direction together to submit.
export const ANSWER_DIRECTIONS = ["up", "left", "down", "right"];
const HOLD_TICKS = 3;

function freshCursor() {
  return { index: null, ticks: 0, needsRelease: true, wrong: null };
}

export function newTriviaCursors() {
  return { a: freshCursor(), b: freshCursor() };
}

function moveCursor(cursor, [first, second], requireAgreement) {
  if (!first && !second) return { ...cursor, index: null, ticks: 0, needsRelease: false };
  if (cursor.needsRelease) return cursor;
  const firstIndex = ANSWER_DIRECTIONS.indexOf(first);
  const secondIndex = ANSWER_DIRECTIONS.indexOf(second);
  // Standard trivia lets one teammate aim; In Sync requires agreement even for aiming.
  const cancelled = requireAgreement ? first !== second : Math.abs(firstIndex - secondIndex) === 2 && firstIndex >= 0 && secondIndex >= 0;
  const index = cancelled ? -1 : firstIndex >= 0 ? firstIndex : secondIndex;
  if (index === -1) return { ...cursor, index: null, ticks: 0 };
  const previousTicks = cursor.index === index ? cursor.ticks : 0;
  return { ...cursor, index, ticks: first === second ? previousTicks + 1 : 0, wrong: null };
}

export function checkTriviaTick(previous, inputs, requireAgreement, question) {
  const correct = [];
  const cursors = {};
  for (const team of ["a", "b"]) {
    const cursor = moveCursor(previous[team], inputs[team], requireAgreement);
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
