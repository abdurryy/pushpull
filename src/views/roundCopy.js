// View text: the words the keyboard board and the TV board show about a running round.

export function outcomeText(outcome) {
  if (outcome === "tie") return "Round tied.";
  if (outcome === "a") return "Team A wins the round!";
  return "Team B wins the round!";
}

export function appleHoldLabel(hold) {
  if (!hold) return null;
  if (!hold.team) return "Apple is up for grabs";
  return "Team " + hold.team.toUpperCase() + " holds the apple";
}

const dropReasons = {
  crash: "Crashed",
  idle: "Stopped",
  exit: "Left the target",
  miss: "Missed the target",
};

export function appleTargetLabel(hold) {
  if (hold?.target) {
    const { quarter, movesLeft, reached } = hold.target;
    const name = quarter[0].toUpperCase() + quarter.slice(1).replace("-", " ");
    const instruction = reached ? "Stay inside" : movesLeft + (movesLeft === 1 ? " move left" : " moves left");
    return name + " · " + instruction;
  }
  if (hold?.waitingForApple) return "Waiting for a free cell";
  if (hold?.lastDrop) return dropReasons[hold.lastDrop.reason] + " · Apple dropped";
  return null;
}

// A team's total hold time in Hot Apple. Tenths, so two close totals never look the same.
export function heldText(seconds) {
  return "Held " + seconds.toFixed(1) + "s";
}

// The board is a picture, so screen readers get the same facts in words.
export function boardLabel(snakes, box) {
  if (snakes.length === 0) return "Empty game board";
  const descriptions = snakes.map(function describeSnakeCB(snake) {
    const team = "Team " + snake.team.toUpperCase();
    if (snake.waitingForSpawn) return team + " is waiting for a clear start";
    const length = snake.body.length + (snake.growth ?? 0);
    let state = " has " + length + " length";
    if (snake.crashed) state += " and crashed";
    if (snake.frozenTicks) state += " and is frozen";
    return team + state;
  });
  // The Orchard Sprint crate gives an action back, so it is named like its notice, not as a Lucky Box.
  const boxName = box?.kind === "refill" ? "Action crate" : "Lucky Box";
  if (box) descriptions.push(boxName + " at column " + (box.x + 1) + ", row " + (box.y + 1));
  return descriptions.join(". ");
}

// The round's weather as icon and word pairs, so the whole room sees what is changing the board.
export function weatherParts(weather) {
  const parts = [];
  if (weather?.wet) parts.push({ icon: "rainy", text: "Rain" });
  if (weather?.wind) parts.push({ icon: "air", text: "Wind " + weather.wind });
  if (weather?.night) parts.push({ icon: "bedtime", text: "Night" });
  return parts.length > 0 ? parts : [{ icon: "sunny", text: "Clear" }];
}

// Round music while playing, the results track after a round, nothing before the first one.
export function musicFor(playing, round) {
  if (playing) return "round";
  return round?.outcome ? "results" : null;
}

// Closing Walls (#88): the size of the safe area, or how long until the walls move in. Null in other modes.
export function wallText(round, tickMs) {
  if (!round?.safeArea) return null;
  const { safeArea, wallWarning: warning } = round;
  if (!warning) {
    const columns = safeArea.right - safeArea.left + 1;
    const rows = safeArea.bottom - safeArea.top + 1;
    return columns + " × " + rows + " safe area";
  }
  const seconds = (warning.ticksLeft * tickMs / 1000).toFixed(1);
  return (round.wallDelayed ? "Wall held · closes in " : "Walls close in ") + seconds + "s";
}

// Keep the passed flip beside the team's score until it lands.
export function teamActionStates(round, switcherooCue, team) {
  const switchAtTick = switcherooCue?.[team]?.switchAtTick;
  if (switchAtTick !== null && switchAtTick !== undefined && round?.passedFlipAt?.[team] === switchAtTick) {
    return [{ icon: "swap_horiz", text: "Flip passed" }];
  }
  return [];
}
