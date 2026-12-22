// Model: describe a failed attempt at its last sampled board position.
import { directions } from "./doubleSnakeRules.js";
import { MIN_LENGTH } from "./luckyBoxRules.js";

const AIM_TOGETHER = [
  "dash", "shed", "orchard-sprint", "wrap-slipstream", "sync-echo-step", "sync-unison",
  "checkpoint-tag", "checkpoint-corner-cut", "wrap-edge-hook", "hot-apple-steady-grip", "hot-apple-rattle", "walls-tuck-tail", "switch-steady-stick",
];
const TAP_TOGETHER = ["sync-unison", "switch-pass-flip"];
const TAIL_ACTIONS = ["shed", "walls-tuck-tail"];
const BLOCKED_WHILE_FROZEN = ["dash", "shed", "hold", "orchard-sprint", "sync-echo-step", "sync-unison", "switch-steady-stick"];

export function missedAction(action, context) {
  const { team, round, inputs, presses } = context;
  const snake = round?.[team];
  if (!snake?.body.length) return null;
  const [first, second] = inputs;
  const together = first === second && Object.hasOwn(directions, first);
  const position = TAIL_ACTIONS.includes(action.id) ? snake.body.at(-1) : snake.body[0];
  const event = {
    kind: "action-miss", actionId: action.id, team,
    x: position.x, y: position.y, direction: together ? first : snake.heading,
  };
  if (action.miss) return { ...event, ...action.miss(context) };
  let reason = "check-conditions";
  if (snake.frozenTicks && BLOCKED_WHILE_FROZEN.includes(action.id)) reason = "frozen";
  else if (TAIL_ACTIONS.includes(action.id) && snake.body.length <= MIN_LENGTH) reason = "tail-too-short";
  else if (AIM_TOGETHER.includes(action.id) && !together) reason = "aim-together";
  else if (TAP_TOGETHER.includes(action.id) && presses.length < 2) reason = "tap-together";
  return { ...event, reason };
}
