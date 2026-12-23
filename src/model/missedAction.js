// Model: describe a failed attempt at its last sampled board position.
import { agreedDirection } from "./teamAbilities.js";

// Each ability's own miss check adds the reason the phone shows, like "aim-together" or "out-of-reach".
export function missedAction(action, context) {
  const { team, round, inputs } = context;
  const snake = round?.[team];
  if (!snake?.body.length) return null;
  const head = snake.body[0];
  return {
    kind: "action-miss", actionId: action.id, team,
    x: head.x, y: head.y, direction: agreedDirection(inputs) ?? snake.heading,
    ...(action.miss ? action.miss(context) : { reason: "aim-together" }),
  };
}
