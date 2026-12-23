// View regression: the two snakes on Home must reach each apple without jumping.
import assert from "node:assert/strict";
import test from "node:test";
import { previewBoard, previews, revealClip, titleBoard } from "../src/views/homeScenes.js";
import { snakeWindow } from "../src/views/homeBoard.js";

for (const [width, height] of [[390, 844], [844, 390], [1280, 720], [2559, 1197]]) {
  test(`Home snakes follow the track and bite on contact at ${width} × ${height}`, function () {
    let before = titleBoard(width, height);
    let bites = 0;
    for (let step = 1; step <= 120; step++) {
      const board = titleBoard(width, height, step);
      if (board.biting) bites++;
      for (const [index, snake] of board.snakes.entries()) {
        const previous = before.snakes[index].body;
        const area = snakeWindow(snake, before.snakes[index]);
        for (const cell of area.snake.body.concat(area.before.body)) {
          assert.ok(cell.x >= 0 && cell.x < area.columns);
          assert.ok(cell.y >= 0 && cell.y < area.rows);
        }
        assert.ok(area.columns * area.rows < board.columns * board.rows / 2);
        const head = snake.body[0];
        const dx = Math.abs(head.x - previous[0].x);
        const dy = Math.abs(head.y - previous[0].y);
        assert.equal(Math.min(dx, board.columns - dx) + dy, 1);
        assert.deepEqual(snake.body.slice(1), previous.slice(0, -1));

        if (board.biting) {
          assert.deepEqual(head, before.fruit[index]);
          assert.deepEqual(head, board.fruit[index]);
        }
        for (const apple of board.fruit) {
          assert.ok(!previous.some(function coversCB(cell) {
            return cell.x === apple.x && cell.y === apple.y;
          }), "An apple appeared under a moving snake");
        }
      }
      before = board;
    }
    assert.ok(bites > 1);
  });
}

test("Double Snake's preview opens its Lucky Box on contact, and Team B grows three tiles from it (#692)", function () {
  const mode = previews.find(candidate => candidate.id === "double-snake");
  const boards = Array.from({ length: 13 }, (_, step) => previewBoard(mode, step));
  const opened = boards.findIndex(board => !board.box);
  const [event] = boards[opened].effects.filter(effect => effect.outcome);
  assert.deepEqual({ x: event.x, y: event.y }, boards[opened - 1].box);
  assert.deepEqual(boards[opened].snakes[1].body[0], boards[opened - 1].box);
  assert.equal(event.team, "b");
  // Like the real rules: one tile longer on each move after the box.
  assert.deepEqual(boards.slice(opened, opened + 4).map(board => board.snakes[1].body.length), [4, 5, 6, 7]);
  assert.ok(boards.slice(0, opened).every(board => !board.effects?.some(effect => effect.outcome)));
});

test("The vote reveal plays the overview and both abilities once, then holds", function () {
  assert.deepEqual([0, 15, 16, 23, 24, 31, 40].map(step => revealClip(step, 2)), [
    { ability: -1, step: 0 }, { ability: -1, step: 15 },
    { ability: 0, step: 0 }, { ability: 0, step: 7 },
    { ability: 1, step: 0 }, { ability: 1, step: 7 }, { ability: 1, step: 7 },
  ]);
  assert.deepEqual(revealClip(40, 0), { ability: -1, step: 15 });
});

// Browse modes (#657): every playable mode shows both of its real abilities, and each clip sets up a press the
// game's own rules accept (teamAbilities.js), then shows the result.
import { modeCatalogue, getRoundMode } from "../src/model/roundModes.js";
import { ACTION_STEP, CLIP_STEPS, abilityBoard, abilityThumbnail, clipResult } from "../src/views/homeScenes.js";

function roundFromClip(board, modeId) {
  const [a, b] = board.snakes;
  const round = { a: { body: a.body }, b: { body: b.body }, apple: board.apples[0] ?? null, box: null };
  if (modeId === "checkpoint-chase") {
    const next = board.checkpoints.find(flag => flag.team === "a" && flag.active);
    round.course = { a: [next], b: [] };
    round.progress = { a: 0, b: 0 };
  }
  return round;
}

const playable = modeCatalogue().filter(mode => mode.playable);

// Switcheroo flips P1 (seat 0) in the clip, and Dash and Hook read the flipped steering, as switcherooSteering does.
const REVERSED = { up: "down", down: "up", left: "right", right: "left" };
function steeringInClip(modeId, sticks) {
  return modeId === "switcheroo" ? [REVERSED[sticks[0]], sticks[1]] : sticks;
}

test("Every playable mode lists two abilities, the same as its rules", function () {
  assert.ok(playable.length > 0);
  for (const mode of playable) {
    assert.deepEqual(mode.abilities.map(ability => ability.id), getRoundMode(mode.id).actions.map(action => action.id));
    assert.equal(mode.abilities.length, 2);
    assert.equal(mode.abilities[0].id, "dash");
  }
});

for (const mode of playable) {
  for (const ability of mode.abilities) {
    test(`${mode.label}: the ${ability.label} clip sets up a press the game accepts`, function () {
      const action = getRoundMode(mode.id).actions.find(candidate => candidate.id === ability.id);
      const setup = abilityBoard(mode.id, ability.id, ACTION_STEP - 1);
      const hit = abilityBoard(mode.id, ability.id, ACTION_STEP);
      const effect = hit.effects.find(candidate => candidate.kind === ability.id);
      const inputs = steeringInClip(mode.id, setup.inputs.a);
      const confirmed = action.confirm({ team: "a", round: roundFromClip(setup, mode.id), inputs });

      assert.ok(confirmed, "The game would miss this press");
      assert.deepEqual({ x: effect.x, y: effect.y, direction: effect.direction },
        { x: confirmed.x, y: confirmed.y, direction: confirmed.direction });
      if (ability.id === "hook") {
        assert.deepEqual(effect.apple, { x: confirmed.apple.x, y: confirmed.apple.y });
        assert.deepEqual(effect.to, confirmed.to);
      }
      if (ability.id === "reach") {
        assert.deepEqual(effect.target, { x: confirmed.target.x, y: confirmed.target.y });
        assert.deepEqual([effect.side, effect.label], [confirmed.side, confirmed.label]);
      }
      assert.ok(clipResult(mode.id, ability.id).length > 0);
    });

    test(`${mode.label}: the ${ability.label} clip moves one tile a tick, and two on a Dash`, function () {
      for (let step = 1; step < CLIP_STEPS; step++) {
        const [before, now] = [abilityBoard(mode.id, ability.id, step - 1), abilityBoard(mode.id, ability.id, step)];
        const [from, to] = [before.snakes[0].body[0], now.snakes[0].body[0]];
        const dx = Math.abs(to.x - from.x);
        const moved = Math.min(dx, 16 - dx) + Math.abs(to.y - from.y);
        assert.equal(moved, ability.id === "dash" && step === ACTION_STEP ? 2 : 1);
        for (const snake of now.snakes) {
          for (const cell of snake.body) assert.ok(cell.x >= 0 && cell.x < 16 && cell.y >= 0 && cell.y < 8);
        }
      }
      assert.equal(abilityBoard(mode.id, ability.id, ACTION_STEP - 1).effects.length, 0);
    });
  }
}

test("Hook and Dash take their apple, and Reach and Dash clear the flag", function () {
  assert.equal(abilityBoard("double-snake", "dash", ACTION_STEP).apples.length, 0);
  assert.equal(abilityBoard("double-snake", "hook", ACTION_STEP).apples.length, 0);
  for (const ability of ["dash", "reach"]) {
    const after = abilityBoard("checkpoint-chase", ability, ACTION_STEP).checkpoints;
    assert.ok(!after.some(flag => flag.label === "A1"));
    assert.ok(after.some(flag => flag.label === "A2" && flag.active));
  }
});

test("Each ability's still picture holds its effect inside the small board", function () {
  for (const ability of ["dash", "hook", "reach"]) {
    const thumb = abilityThumbnail(ability);
    const [effect] = thumb.effects;
    assert.equal(effect.kind, ability);
    assert.ok(effect.hold);
    assert.ok(effect.x >= 0 && effect.x < thumb.columns && effect.y >= 0 && effect.y < thumb.rows);
  }
});

test("Closing Walls: the Dash clip's tail is inside the new safe area when the wall moves in", function () {
  const closed = abilityBoard("closing-walls", "dash", ACTION_STEP + 1);
  const tail = closed.snakes[0].body.at(-1);
  const area = closed.safeArea;
  assert.ok(tail.x >= area.left && tail.x <= area.right && tail.y >= area.top && tail.y <= area.bottom);
});

test("Switcheroo: the flipped player pushes the other way, and only the flipped steering agrees", function () {
  for (const ability of ["dash", "hook"]) {
    const sticks = abilityBoard("switcheroo", ability, ACTION_STEP - 1).inputs.a;
    assert.notEqual(sticks[0], sticks[1]);
    assert.deepEqual(steeringInClip("switcheroo", sticks), ["right", "right"]);
  }
});

test("Hot Apple: hooking the apple makes Team A the carrier without growing it", function () {
  const [before, after] = [abilityBoard("hot-apple", "hook", ACTION_STEP - 1), abilityBoard("hot-apple", "hook", ACTION_STEP)];
  assert.equal(after.snakes[0].body.length, before.snakes[0].body.length);
  assert.equal(after.appleHold.team, "a");
  assert.ok(!after.effects.some(effect => effect.kind === "eat"));
});
