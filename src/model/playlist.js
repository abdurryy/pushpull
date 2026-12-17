// Model: builds a repeatable queue of released modes for a multi-round match.
import { listRoundModes } from "./roundModes.js";

export function buildPlaylist({ seed, roundCount, modeIds } = {}) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return [];
  if (roundCount !== undefined && (!Number.isSafeInteger(roundCount) || roundCount < 1)) return [];
  if (modeIds !== undefined && !Array.isArray(modeIds)) return [];

  const released = listRoundModes().map(function modeIdCB(mode) { return mode.id; });
  const available = released.filter(function selectedCB(id) {
    return modeIds === undefined || modeIds.includes(id);
  });
  if (available.length === 0) return [];

  const playlist = [];
  let remaining = [];
  let previous;
  let state = seed;

  while (playlist.length < (roundCount ?? available.length)) {
    if (remaining.length === 0) remaining = [...available];

    // Use every mode once per pass. On refill, skip the previous mode if there is another choice.
    const choices = remaining.length === 1 ? remaining : remaining.filter(function differentModeCB(id) {
      return id !== previous;
    });
    // The same seeded generator is used by the room playtest.
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const modeId = choices[Math.floor((state / 0x100000000) * choices.length)];
    remaining.splice(remaining.indexOf(modeId), 1);
    playlist.push(modeId);
    previous = modeId;
  }

  return playlist;
}
