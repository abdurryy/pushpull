// View regression: the two snakes on Home must reach each apple without jumping.
import assert from "node:assert/strict";
import test from "node:test";
import { titleBoard } from "../src/views/homeScenes.js";

for (const [width, height] of [[390, 844], [844, 390], [1280, 720], [2559, 1197]]) {
  test(`Home snakes follow the track and bite on contact at ${width} × ${height}`, function () {
    let before = titleBoard(width, height);
    let bites = 0;
    for (let step = 1; step <= 120; step++) {
      const board = titleBoard(width, height, step);
      if (board.biting) bites++;
      for (const [index, snake] of board.snakes.entries()) {
        const previous = before.snakes[index].body;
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
