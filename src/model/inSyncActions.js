// Game model: confirm Echo step and Unison against the teammates' current inputs.
import { combineInSyncSticks, ECHO_STEP, UNISON } from "./inSyncRules.js";

function isNeutral(direction) {
  return direction == null || direction === "idle";
}

function confirmEchoStep({ round, team, inputs }) {
  const [first, second] = inputs;
  const snake = round[team];
  const direction = round.lastAgreed[team];
  if (!direction || snake.frozenTicks || isNeutral(first) === isNeutral(second)) return null;
  const held = isNeutral(first) ? second : first;
  if (held !== direction) return null;
  return { ...snake.body[0], direction };
}

function confirmUnison({ round, team, inputs, seats, presses }) {
  const snake = round[team];
  const direction = combineInSyncSticks(...inputs);
  if (!direction || snake.frozenTicks || seats.length !== 2) return null;
  const bothTapped = seats.every(function tappedCB(seat) {
    return presses.some(function byPlayerCB(press) { return press.seatKey === seat; });
  });
  return bothTapped ? { ...snake.body[0], direction } : null;
}

export const inSyncActions = [
  { id: ECHO_STEP, label: "Echo step", icon: "sync_alt", call: "One holds the last direction while the other lets go", when: "right after you have moved together.", confirm: confirmEchoStep },
  { id: UNISON, label: "Unison", icon: "double_arrow", call: "Tap together and push the same way", when: "when both players agree on a direction.", confirm: confirmUnison },
];
