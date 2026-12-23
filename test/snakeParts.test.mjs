// Model regression: a player's snake survives being saved as text, and text we can't read gives the plain snake (#679).
import assert from "node:assert/strict";
import test from "node:test";
import {
  makeSnakePart, randomSnake, SNAKE_COLORS, SNAKE_PARTS, SNAKE_PATTERNS, SNAKE_SLOTS, snakeFromText, snakeToText,
} from "../src/model/snakeParts.js";

const PLAIN = {
  hat: { id: "none" }, eyes: { id: "normal", color: "ink" }, mouth: { id: "smile", color: "ink" },
  skin: { id: "plain" }, extra: { id: "none" },
};
// The database refuses a longer text (database.rules.json).
const LONGEST_SAVED_SNAKE = 120;

test("there are as many choices as the design says", function () {
  assert.deepEqual(SNAKE_SLOTS.map(slot => SNAKE_PARTS[slot].length), [16, 12, 10, 8, 10]);
  assert.equal(SNAKE_COLORS.length, 8);
  assert.equal(SNAKE_PATTERNS.length, 4);
});

test("a snake becomes text and comes back the same", function () {
  const text = "propeller.red.stripes,normal.ink,tongue.red,spots.red,bowtie.yellow.dots";
  const snake = snakeFromText(text);
  assert.deepEqual(snake.hat, { id: "propeller", color: "red", pattern: "stripes" });
  assert.deepEqual(snake.extra, { id: "bowtie", color: "yellow", pattern: "dots" });
  assert.equal(snakeToText(snake), text);
});

test("no text and unknown parts give the plain ones", function () {
  assert.deepEqual(snakeFromText(null), PLAIN);
  assert.deepEqual(snakeFromText(""), PLAIN);
  assert.deepEqual(snakeFromText(42), PLAIN);
  assert.deepEqual(snakeFromText("jetpack.red.dots,laser.ink,none,fur.red,constructor"), PLAIN);
  // The parts we do know are kept.
  assert.deepEqual(snakeFromText("crown.orange.plaid").hat, { id: "crown", color: "yellow", pattern: "plain" });
});

test("a part only has the colour and pattern it can use", function () {
  assert.deepEqual(makeSnakePart("hat", "none", "red", "dots"), { id: "none" });
  assert.deepEqual(makeSnakePart("eyes", "shades", "pink", "dots"), { id: "shades", color: "pink" });
  const patterned = SNAKE_PARTS.extra.filter(part => part.pattern).map(part => part.id);
  assert.deepEqual(patterned, ["bowtie", "scarf", "tie", "bell"]);
});

test("every random snake can be saved and read back", function () {
  for (let round = 0; round < 200; round += 1) {
    const snake = randomSnake();
    assert.deepEqual(snakeFromText(snakeToText(snake)), snake);
  }
});

test("the longest possible snake still fits in the database", function () {
  const longest = SNAKE_SLOTS.map(function longestPartCB(slot) {
    const texts = SNAKE_PARTS[slot].map(function longestTextCB(part) {
      return [part.id, part.color && "yellow", part.pattern && "stripes"].filter(Boolean).join(".");
    });
    return Math.max(...texts.map(text => text.length));
  });
  const commas = SNAKE_SLOTS.length - 1;
  assert.ok(longest.reduce((sum, length) => sum + length, commas) <= LONGEST_SAVED_SNAKE);
});
