// Game model: confirm the two Wraparound calls against the snake and the teammates' current inputs.
import { directions } from "./doubleSnakeRules.js";
import { crossesSeam, EDGE_HOOK, SLIPSTREAM } from "./wraparoundRules.js";

function confirmEdgeHook({ round, team, inputs, seats, presses }) {
  const snake = round[team];
  const direction = snake.heading;
  if (!crossesSeam(snake, direction)) return null;

  for (const press of presses) {
    const caller = seats.indexOf(press.seatKey);
    if (caller === -1 || inputs[caller] !== direction) continue;
    const turn = inputs[1 - caller];
    if (!Object.hasOwn(directions, turn)) continue;
    const outward = directions[direction];
    const across = directions[turn];
    if (outward.x * across.x + outward.y * across.y === 0) {
      return { ...snake.body[0], direction, turn };
    }
  }
  return null;
}

function confirmSlipstream({ round, team, inputs }) {
  const [first, second] = inputs;
  const snake = round[team];
  if (first !== second || !Object.hasOwn(directions, first) || !crossesSeam(snake, first)) return null;
  return { ...snake.body[0], direction: first };
}

export const wraparoundActions = [
  { id: EDGE_HOOK, label: "Edge hook", icon: "turn_right", call: "Caller holds out, partner turns at the exit", when: "when you reach the board edge.", confirm: confirmEdgeHook },
  { id: SLIPSTREAM, label: "Slipstream", icon: "fast_forward", call: "Push out across the edge together", when: "when both sticks point across an edge.", confirm: confirmSlipstream },
];
