// Model: weather highlights use the current board and leave its rules alone.
import { combineSticks } from "./doubleSnakeRules.js";
import { normalWrapExit } from "./wraparoundRules.js";

const teams = ["a", "b"];

export function closingRain({ weather, round }) {
  const next = round.wallWarning?.area;
  if (!weather.wet || !next) return;
  const { left, right, top, bottom } = round.safeArea;
  const puddles = [];
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      if (x < next.left || x > next.right || y < next.top || y > next.bottom) puddles.push({ x, y });
    }
  }
  return { puddles };
}

export function wrapRain({ weather, round, inputs }) {
  if (!weather.wet) return;
  const puddles = teams.flatMap(team => {
    const exit = normalWrapExit(round[team], combineSticks(...inputs[team]));
    return exit ? [{ ...exit, team }] : [];
  });
  return { puddles };
}

export function checkpointNight({ weather, checkpoints }) {
  if (!weather.night) return;
  return { lightCells: checkpoints.filter(marker => marker.active) };
}

export function switcherooNight({ weather, switcheroo }) {
  if (!weather.night) return;
  return { litHeads: teams.filter(team => switcheroo?.[team]?.warningSeat != null) };
}

export function inSyncRain({ weather, round, inputs }) {
  if (!weather.wet) return;
  const ripples = teams.filter(team => round[team].body.length && !round[team].frozenTicks && combineSticks(...inputs[team]));
  return { ripples };
}
