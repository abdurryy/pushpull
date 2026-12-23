// Tests for what floats on the TV board: where the controls sit and what the event pill says (#616).
import test from "node:test";
import assert from "node:assert/strict";
import { overlayPlace, visibleCells } from "../src/views/overlayPlace.js";
import { eventMessage } from "../src/views/roundEventCopy.js";
import { listRoundModes } from "../src/model/roundModes.js";
import { COLUMNS, ROWS } from "../src/model/doubleSnakeRules.js";

const bar = { left: 2, right: 13, row: 0 };
const empty = { columns: COLUMNS, snakes: [], apples: [], checkpoints: [], box: null };

function place(board) { return overlayPlace(visibleCells({ ...empty, ...board }), bar, ROWS); }

test("the scoreboard stays at the top until a head is one cell away or something lies under it", () => {
  assert.equal(place({}), "top");
  assert.equal(place({ snakes: [{ body: [{ x: 5, y: 2 }, { x: 5, y: 3 }] }] }), "top");
  assert.equal(place({ snakes: [{ body: [{ x: 5, y: 1 }, { x: 5, y: 2 }] }] }), "bottom");
  assert.equal(place({ snakes: [{ body: [{ x: 5, y: 3 }, { x: 5, y: 1 }] }] }), "top");
  assert.equal(place({ apples: [{ x: 13, y: 0 }] }), "bottom");
  assert.equal(place({ apples: [{ x: 14, y: 0 }] }), "top");
  assert.equal(place({ box: { x: 7, y: 0 } }), "bottom");
});

test("the scoreboard keeps clear of a wall crash while its snake is already back at its start", () => {
  const crash = { kind: "crash", team: "a", x: 7, y: 0, cause: "wall" };
  const atStart = { team: "a", body: [{ x: 3, y: 4 }, { x: 2, y: 4 }, { x: 1, y: 4 }] };
  assert.equal(place({ snakes: [{ ...atStart, crashed: true }], events: [crash] }), "bottom");
  assert.equal(place({ snakes: [atStart], events: [crash] }), "top", "Once the next tick comes the crash is over");
  assert.equal(place({ snakes: [{ ...atStart, crashed: true }], events: [{ ...crash, y: 2 }] }), "bottom", "BONK and the crack reach two cells");
});

test("the scoreboard keeps clear of a coin, of flames and of the five pickups", () => {
  function snake(team, x, y) { return { team, body: [{ x, y }, { x, y: y + 1 }, { x, y: y + 2 }] }; }
  const coin = { kind: "checkpoint", team: "a", x: 5, y: 3 };
  assert.equal(place({ snakes: [snake("a", 5, 3)] }), "top");
  assert.equal(place({ snakes: [snake("a", 5, 3)], events: [coin] }), "bottom", "The coin jumps up from row 3");
  assert.equal(place({ snakes: [snake("a", 5, 5)], events: [{ ...coin, y: 5 }] }), "top");

  assert.equal(place({ snakes: [snake("b", 5, 2)] }), "top");
  assert.equal(place({ snakes: [snake("b", 5, 2)], events: [{ kind: "grab", team: "b", x: 5, y: 2 }] }), "bottom");
  assert.equal(place({ snakes: [snake("b", 5, 4)], events: [{ kind: "grab", team: "b", x: 5, y: 4 }] }), "top");

  const five = { kind: "five", team: "a", x: 1, y: 4 };
  assert.equal(place({ snakes: [snake("a", 5, 3)], events: [five] }), "top", "In the top rows the arc hangs below the head");
  assert.equal(place({ snakes: [snake("a", 5, 6)], events: [five] }), "top");
  // Beside the left wall the arc moves inwards, so it reaches a control that starts at column 4.
  const news = { left: 4, right: 10, row: 1 };
  const board = { ...empty, snakes: [snake("a", 0, 4)], events: [five] };
  assert.equal(overlayPlace(visibleCells(board), news, ROWS), "bottom");
});

test("with something at both edges the scoreboard stays at the top and lets the board show through", () => {
  assert.equal(place({ apples: [{ x: 5, y: 0 }], box: { x: 5, y: ROWS - 1 } }), "faded");
});

test("the event pill says who did what, with the actual growth", () => {
  const { actions } = listRoundModes()[0];
  function text(event) { return eventMessage(event, actions)?.text ?? null; }
  assert.equal(text({ kind: "dash", actionId: "dash", team: "a" }), "Team A used Dash");
  assert.equal(text({ kind: "action-miss", actionId: "dash", team: "b" }), "Team B missed Dash");
  assert.equal(text({ kind: "eat", team: "b", amount: 1 }), "Team B ate an apple · +1 tile");
  assert.equal(text({ kind: "eat", team: "a", amount: 3 }), "Team A ate an apple · +3 tiles");
  // A crate's result has no font icon: the pill shows the same badge as the board.
  assert.deepEqual(eventMessage({ kind: "luckyGain", outcome: "freeze", team: "b" }, actions),
    { text: "Team B froze Team A with a Lucky Box" });
  assert.equal(text({ kind: "luckyGain", outcome: "steal", amount: 0, targetWaiting: true, team: "a" }),
    "Team A opened a Lucky Box · Team B is waiting");
  assert.equal(text({ kind: "go" }), null);
  assert.equal(text({ kind: "sync", team: "a" }), null);
});

test("every mode starts inside the board with its goals on free cells", () => {
  for (const mode of listRoundModes()) {
    const round = mode.setup();
    const snakes = [...round.a.body, ...round.b.body];
    const goals = [round.apple, ...(round.course ? [...round.course.a, ...round.course.b] : [])].filter(Boolean);
    for (const { x, y } of [...snakes, ...goals]) {
      assert.ok(x >= 0 && x < COLUMNS && y >= 0 && y < ROWS, mode.id + " " + x + "," + y);
    }
    const cells = [...snakes, ...goals].map(cell => cell.x + "," + cell.y);
    assert.equal(new Set(cells).size, cells.length, mode.id);
  }
});
