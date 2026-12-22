// View component: the two snakes on the sign-in screen, circling the live game board. Pure decoration (#638).
import { GameBoard } from "./gameBoard.jsx";
import { snakePose } from "./homeScenes.js";
import { PREVIEW_TICK_MS, useSceneStep } from "./modePreviewBoard.jsx";

const SIZE = 7;
const LENGTH = 6;

// Both snakes follow the same closed lap, half a lap apart, so they never meet.
const halfLap = [
  { x: 0, y: 5 }, { x: 0, y: 4 }, { x: 0, y: 3 }, { x: 1, y: 3 }, { x: 2, y: 3 }, { x: 2, y: 2 },
  { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }, { x: 5, y: 1 }, { x: 6, y: 1 },
];
const lap = [...halfLap, ...halfLap.map(turnAroundCB)];
const apples = [{ x: 2, y: 1 }, { x: 4, y: 6 }];

function turnAroundCB({ x, y }) {
  return { x: 6 - x, y: 7 - y };
}

// The cells a snake covers when its tail is at this place on the lap, with the head first.
function bodyFrom(tail) {
  const body = [];
  for (let part = LENGTH - 1; part >= 0; part -= 1) {
    body.push(lap[(tail + part) % lap.length]);
  }
  return body;
}

// failed stops both snakes with crossed eyes. They carry on when the player tries again.
export function SignInBoard({ failed }) {
  const step = useSceneStep(0, failed);
  const snakes = [
    { ...snakePose("a", bodyFrom(step)), crashed: failed },
    { ...snakePose("b", bodyFrom(step + halfLap.length)), crashed: failed },
  ];

  // Both apples are eaten on step 1 of every half lap. New ones wait until the bodies have left their cells.
  const round = step % halfLap.length;
  const eaten = round >= 2 && round <= 6;

  return (
    <div className="login-board" aria-hidden="true">
      <GameBoard columns={SIZE} rows={SIZE} snakes={snakes} apples={eaten ? [] : apples} tickMs={PREVIEW_TICK_MS} />
    </div>
  );
}
