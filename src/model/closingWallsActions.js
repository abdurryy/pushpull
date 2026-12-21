// Game model: confirm tail trimming and the shared delay against the wall schedule.
import { directions } from "./doubleSnakeRules.js";
import { MIN_LENGTH } from "./luckyBoxRules.js";
import { HOLD_WALL, TUCK_TAIL, wallWarningAt } from "./closingWallsRules.js";

function confirmTuckTail({ round, team, inputs, tick }) {
  const [first, second] = inputs;
  const snake = round[team];
  if (!wallWarningAt(round, tick) || snake.body.length <= MIN_LENGTH
    || first !== second || !Object.hasOwn(directions, first)) return null;
  const head = snake.body[0];
  const { left, right, top, bottom } = round.safeArea;
  const { x, y } = directions[first];
  const inward = x * (left + right - 2 * head.x) + y * (top + bottom - 2 * head.y);
  if (inward <= 0) return null;
  return { ...snake.body.at(-1), direction: first };
}

function confirmHoldWall({ round, team, seats, presses, tick }) {
  if (tick !== round.nextShrinkAt || round.wallDelayed || seats.length !== 2) return null;
  const bothTapped = seats.every(function tappedCB(seat) {
    return presses.some(function byPlayerCB(press) { return press.seatKey === seat; });
  });
  return bothTapped ? { ...round[team].body[0] } : null;
}

function missedWall({ round, tick, presses }) {
  if (tick < round.nextShrinkAt) return { reason: "too-early" };
  return { reason: presses.length < 2 ? "tap-together" : "check-conditions" };
}

export const closingWallsActions = [
  { id: TUCK_TAIL, label: "Tuck tail", icon: "content_cut", call: "Push toward the centre during the warning", when: "before the marked boundary closes.", confirm: confirmTuckTail },
  { id: HOLD_WALL, label: "Hold wall", icon: "front_hand", call: "Both tap just before the wall closes", windowTicks: 3, when: "in the last second of the wall warning.", confirm: confirmHoldWall, miss: missedWall },
];
