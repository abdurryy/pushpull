// Game model: confirm the two Wraparound calls against the snake and the teammates' current inputs.
import { combineSticks, directions } from "./doubleSnakeRules.js";
import { crossesSeam, EDGE_HOOK, SLIPSTREAM } from "./wraparoundRules.js";

function confirmEdgeHook({ round, team, inputs }) {
  const snake = round[team];
  const direction = snake.heading;
  const turn = combineSticks(...inputs);
  if (!turn || !crossesSeam(snake, direction)) return null;
  const outward = directions[direction];
  const across = directions[turn];
  if (outward.x * across.x + outward.y * across.y !== 0) return null;
  return { ...snake.body[0], direction, turn };
}

function confirmSlipstream({ round, team, inputs }) {
  const [first, second] = inputs;
  const snake = round[team];
  if (first !== second || !Object.hasOwn(directions, first) || !crossesSeam(snake, first)) return null;
  return { ...snake.body[0], direction: first };
}

export const wraparoundActions = [
  { id: EDGE_HOOK, label: "Edge hook", icon: "turn_right", call: "Both sticks choose the same sideways turn", when: "when you reach the board edge.", confirm: confirmEdgeHook },
  { id: SLIPSTREAM, label: "Slipstream", icon: "fast_forward", call: "Push out across the edge together", when: "when both sticks point across an edge.", confirm: confirmSlipstream },
];
