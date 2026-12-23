// Test fixture: the smallest two-action mode that can exercise shared round inputs.
import { DOUBLE_SNAKE, getRoundMode } from "../../src/model/roundModes.js";

const base = getRoundMode(DOUBLE_SNAKE);

export const fixtureDuo = {
  id: "fixture-duo", label: "Duo", icon: "bolt", call: "Tap together",
  confirm({ round, team, presses }) {
    return presses.length === 2 ? round[team].body[0] : null;
  },
  miss() { return { reason: "tap-together" }; },
};

export const fixtureSolo = {
  id: "fixture-solo", label: "Solo", icon: "radar", call: "Tap when ready",
  charges: 2, cooldown: 4,
  confirm({ presses }) { return { seat: presses[0].seat }; },
  miss() { return { reason: "check-conditions" }; },
};

export const fixture = {
  ...base, id: "fixture", weather: [], actions: [fixtureDuo, fixtureSolo],
  step(round, { actions, ...options }) {
    return { ...base.step(round, options), fixtureActions: actions.length };
  },
};
