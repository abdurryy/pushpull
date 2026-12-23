// Model tests: every mode says why a snake crashed, so the board can pick the right crash effect (#664).
import assert from "node:assert/strict";
import { test } from "node:test";
import { listRoundModes } from "../src/model/roundModes.js";

const random = () => 0.99;
const modes = listRoundModes({ includePilots: true });

// Team A's head sits at (5, 4) in every board below. Team B stands still unless it is a head-on crash.
const boards = {
  wall: {
    a: { heading: "up", body: [{ x: 5, y: 0 }, { x: 5, y: 1 }, { x: 5, y: 2 }] },
    b: { heading: "left", body: [{ x: 12, y: 4 }, { x: 13, y: 4 }, { x: 14, y: 4 }] },
    inputs: ["up", "up", null, null],
    heading: "up",
  },
  self: {
    a: { heading: "up", body: [{ x: 5, y: 4 }, { x: 6, y: 4 }, { x: 6, y: 5 }, { x: 5, y: 5 }, { x: 4, y: 5 }] },
    b: { heading: "left", body: [{ x: 12, y: 4 }, { x: 13, y: 4 }, { x: 14, y: 4 }] },
    inputs: ["down", "down", null, null],
    heading: "down",
  },
  rival: {
    a: { heading: "right", body: [{ x: 5, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 4 }] },
    b: { heading: "up", body: [{ x: 6, y: 2 }, { x: 6, y: 3 }, { x: 6, y: 4 }, { x: 6, y: 5 }] },
    inputs: ["right", "right", null, null],
    heading: "right",
  },
  headOn: {
    a: { heading: "right", body: [{ x: 5, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 4 }] },
    b: { heading: "left", body: [{ x: 7, y: 4 }, { x: 8, y: 4 }, { x: 9, y: 4 }] },
    inputs: ["right", "right", "left", "left"],
    heading: "right",
  },
};

function crashOf(mode, cause) {
  const board = boards[cause];
  const round = { ...mode.setup({ a: 0, b: 0 }, random), a: board.a, b: board.b, apple: { x: 0, y: 8 }, box: null };
  const next = mode.step(round, { inputs: board.inputs, random, tick: 1, actions: [] });
  return { board, next, event: next.stepEvents.find(event => event.kind === "crash" && event.team === "a") };
}

for (const cause of Object.keys(boards)) {
  test("every mode gives a " + cause + " crash its cause, heading and body before the move", function () {
    for (const mode of modes) {
      if (mode.id === "wraparound" && cause === "wall") continue;
      const { board, event } = crashOf(mode, cause);
      assert.ok(event, mode.id);
      assert.equal(event.cause, cause, mode.id);
      assert.equal(event.heading, board.heading, mode.id);
      assert.deepEqual(event.body, board.a.body, mode.id);
      assert.deepEqual({ x: event.x, y: event.y }, board.a.body[0], mode.id);
    }
  });
}

test("a head-on crash gives both teams the headOn cause", function () {
  for (const mode of modes) {
    const { next } = crashOf(mode, "headOn");
    const causes = next.stepEvents.filter(event => event.kind === "crash").map(({ team, cause }) => [team, cause]);
    assert.deepEqual(causes, [["a", "headOn"], ["b", "headOn"]], mode.id);
  }
});

test("a closing wall that catches a snake standing still is a wall crash with the snake's own heading", function () {
  const walls = modes.find(mode => mode.id === "closing-walls");
  const a = { heading: "left", body: [{ x: 5, y: 0 }, { x: 6, y: 0 }, { x: 7, y: 0 }] };
  const round = { ...walls.setup({ a: 0, b: 0 }, random), a, safeArea: { left: 1, top: 1, right: 14, bottom: 7 } };
  const next = walls.step(round, { inputs: [null, null, null, null], random, tick: 1, actions: [] });
  const event = next.stepEvents.find(item => item.kind === "crash");
  assert.deepEqual([event.team, event.cause, event.heading, event.body], ["a", "wall", "left", a.body]);
});

test("Wraparound has no wall: the snake crosses the edge without crashing", function () {
  const wraparound = modes.find(mode => mode.id === "wraparound");
  const { event, next } = crashOf(wraparound, "wall");
  assert.equal(event, undefined);
  assert.equal(next.outcome, null);
});

test("only a crash that ends the round says so", function () {
  for (const mode of modes) {
    const { next, event } = crashOf(mode, "rival");
    assert.equal(event.endsRound, Boolean(next.outcome), mode.id);
  }
});
