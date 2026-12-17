// Tests: verify seeded ordering and the rules for choosing available modes.
import assert from "node:assert/strict";
import test from "node:test";

import { createMatchSeries, nextPlaylistMode, recordMatchRound } from "../src/model/matchRules.js";
import { buildPlaylist } from "../src/model/playlist.js";
import { DOUBLE_SNAKE, listRoundModes, ORCHARD_SPRINT_CRATES, WRAPAROUND } from "../src/model/roundModes.js";

test("the same seed and catalogue produce the same seven-round playlist", function sameSeedCB() {
  const options = { seed: 42, roundCount: 7 };
  const playlist = buildPlaylist(options);

  assert.equal(playlist.length, 7);
  assert.deepEqual(buildPlaylist({ ...options }), playlist);
  assert.notDeepEqual(buildPlaylist({ ...options, seed: 0xffffffff }), playlist);
});

test("the released catalogue plays every mode once before refilling, with no adjacent repeats", function allModesCB() {
  const released = listRoundModes().map(function modeIdCB(mode) { return mode.id; });
  const playlist = buildPlaylist({ seed: 0, roundCount: released.length * 2 });

  assert.equal(released.length, 8);
  assert.deepEqual(new Set(playlist.slice(0, released.length)), new Set(released));
  assert.deepEqual(new Set(playlist.slice(released.length)), new Set(released));
  for (let index = 1; index < playlist.length; index += 1) {
    assert.notEqual(playlist[index], playlist[index - 1]);
  }
});

test("a seven-round playlist alternates between its two available modes", function alternateCB() {
  const modeIds = [DOUBLE_SNAKE, "unavailable-mode", ORCHARD_SPRINT_CRATES, WRAPAROUND, WRAPAROUND];
  const options = { seed: 42, roundCount: 7, modeIds };
  const playlist = buildPlaylist(options);

  assert.equal(playlist.length, 7);
  assert.deepEqual(new Set(playlist), new Set([DOUBLE_SNAKE, WRAPAROUND]));
  for (let index = 2; index < playlist.length; index += 1) {
    assert.equal(playlist[index], playlist[index - 2]);
  }
  assert.notEqual(playlist[0], playlist[1]);
  assert.deepEqual(buildPlaylist({ ...options, modeIds: [...modeIds].reverse() }), playlist);
});

test("a single available mode can repeat and an empty selection produces no playlist", function smallCatalogueCB() {
  const options = { seed: 42, roundCount: 3 };
  assert.deepEqual(buildPlaylist({ ...options, modeIds: [WRAPAROUND] }), [WRAPAROUND, WRAPAROUND, WRAPAROUND]);
  assert.deepEqual(buildPlaylist({ ...options, modeIds: [ORCHARD_SPRINT_CRATES, "unavailable-mode"] }), []);
  assert.deepEqual(buildPlaylist({ ...options, modeIds: [] }), []);
});

test("invalid seeds and round counts produce no playlist", function invalidOptionsCB() {
  assert.deepEqual(buildPlaylist({ seed: -1, roundCount: 3 }), []);
  assert.deepEqual(buildPlaylist({ seed: 0x100000000, roundCount: 3 }), []);
  assert.deepEqual(buildPlaylist({ seed: 42, roundCount: 0 }), []);
  assert.deepEqual(buildPlaylist({ seed: 42, roundCount: 1.5 }), []);
});

test("only completed rounds consume a playlist slot and the queue cycles through draws", function nextModeCB() {
  const playlist = buildPlaylist({ seed: 42, modeIds: [DOUBLE_SNAKE, WRAPAROUND] });
  let series = createMatchSeries(3, playlist);

  for (let index = 0; index < 7; index += 1) {
    const next = playlist[index % playlist.length];
    assert.equal(nextPlaylistMode(series), next);
    series = recordMatchRound(series, "interrupted-" + index, "interrupted", next);
    assert.equal(nextPlaylistMode(series), next);
    series = recordMatchRound(series, "round-" + index, "tie", next);
    assert.equal(recordMatchRound(series, "round-" + index, "tie", next), series);
    assert.deepEqual(series.score, { a: 0, b: 0 });
  }
  series = recordMatchRound(series, "win-1", "a", nextPlaylistMode(series));
  series = recordMatchRound(series, "win-2", "a", nextPlaylistMode(series));
  assert.equal(series.winner, "a");
  assert.equal(nextPlaylistMode(series), null);
});
