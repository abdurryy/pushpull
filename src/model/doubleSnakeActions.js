// Game model: confirms Double Snake action calls against the team's inputs and starting snake.
import { COLUMNS, ROWS, directions } from "./doubleSnakeRules.js";
import { MIN_LENGTH } from "./luckyBoxRules.js";

function agreedDirection([first, second]) {
  return first === second && Object.hasOwn(directions, first) ? first : null;
}

function confirmDash({ round, team, inputs }) {
  const snake = round[team];
  const direction = agreedDirection(inputs);
  if (!direction || snake.frozenTicks) return null;
  return { ...snake.body[0], direction };
}

function confirmPing({ round, team, inputs }) {
  const direction = agreedDirection(inputs);
  if (!direction) return null;

  const head = round[team].body[0];
  const step = directions[direction];
  const cells = [];
  for (let distance = 1; distance <= 3; distance += 1) {
    const x = head.x + step.x * distance;
    const y = head.y + step.y * distance;
    if (x < 0 || x >= COLUMNS || y < 0 || y >= ROWS) break;
    cells.push({ x, y });
  }
  return cells.length ? { ...head, direction, cells } : null;
}

function confirmShed({ round, team, inputs }) {
  const snake = round[team];
  const direction = agreedDirection(inputs);
  if (!direction || snake.frozenTicks || snake.body.length <= MIN_LENGTH) return null;
  const turn = directions[direction];
  const heading = directions[snake.heading];
  if (turn.x * heading.x + turn.y * heading.y !== 0) return null;

  const tail = snake.body.at(-1);
  const ahead = snake.body.at(-2);
  const tailDirection = Object.keys(directions).find(function towardBodyCB(key) {
    const step = directions[key];
    return tail.x + step.x === ahead.x && tail.y + step.y === ahead.y;
  });
  return { ...tail, direction: tailDirection ?? snake.heading };
}

function confirmHold({ round, team, inputs, seats, presses }) {
  const snake = round[team];
  if (snake.frozenTicks || seats.length !== 2) return null;

  for (const press of presses) {
    const caller = seats.indexOf(press.seatKey);
    if (caller === -1) continue;
    const direction = inputs[caller];
    const partner = inputs[1 - caller];
    if (Object.hasOwn(directions, direction) && (partner == null || partner === "idle")) {
      return { ...snake.body[0], direction };
    }
  }
  return null;
}

// "call" is what the pair agrees on, on the TV and the phones. "when" finishes the sentence on the TV rules card (#104).
export const doubleSnakeActions = [
  { id: "dash", label: "Dash", icon: "bolt", call: "Aim down the same lane", when: "when you race for an apple.", confirm: confirmDash },
  { id: "ping", label: "Ping", icon: "radar", call: "Point out the route together", when: "before a tight turn.", charges: 2, cooldown: 4, confirm: confirmPing },
  { id: "shed", label: "Shed", icon: "content_cut", call: "Agree on a tight turn", when: "when your own tail boxes you in.", confirm: confirmShed },
  { id: "hold", label: "Hold up", icon: "front_hand", call: "Call a stop and let go", when: "one move before a crash.", confirm: confirmHold },
];
