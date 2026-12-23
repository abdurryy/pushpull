// Browser checks: observe a wall respawn during play, then use an ordinary length-based timeout.
export async function waitForWallRespawn(page, team) {
  await page.evaluate(async () => {
    const { demoModel } = await import("/src/model/DemoModel.js");
    window.wallRespawnGame = demoModel;
  });
  await page.waitForFunction(side => {
    const game = window.wallRespawnGame;
    return game.playing && game.round[side].body.length === 3 && game.events.some(event =>
      event.kind === "crash" && event.cause === "wall" && event.team === side);
  }, team);
}

// Freezes a snake when its head reaches a cell, so it stays there however long the phones take to let go.
// Leave out x or y to match a whole column or row, or both to stop it where it is.
export async function stopSnakeAt(page, team, cell = {}) {
  await page.evaluate(async () => {
    const { demoModel } = await import("/src/model/DemoModel.js");
    window.stopSnakeGame = demoModel;
  });
  await page.waitForFunction(({ side, target }) => {
    const snake = window.stopSnakeGame.round[side];
    const head = snake.body[0];
    if (!head || (target.x ?? head.x) !== head.x || (target.y ?? head.y) !== head.y) return false;
    snake.frozenTicks = 100;
    return true;
  }, { side: team, target: cell });
}

export function releaseSnake(page, team) {
  return page.evaluate(async side => {
    const { demoModel } = await import("/src/model/DemoModel.js");
    demoModel.round[side].frozenTicks = 0;
  }, team);
}

// A call normally runs out after a few ticks. This keeps every waiting call open, so a slow machine has time for
// the other presses and sticks. Check an expired call before you use it, and stop it with stopKeepingCallsOpen.
export async function keepCallsOpen(page) {
  await page.evaluate(async () => {
    const { demoModel } = await import("/src/model/DemoModel.js");
    const { reaction } = await import("/node_modules/.vite/deps/mobx.js");
    window.stopKeepingCallsOpen = reaction(() => demoModel.ticks, function extendCallsACB() {
      if (!demoModel.roundActions) return;
      for (const slot of [...demoModel.roundActions.a, ...demoModel.roundActions.b]) {
        for (const press of slot.pending) press.until = demoModel.ticks + 3;
      }
    });
  });
}

export function stopKeepingCallsOpen(page) {
  return page.evaluate(() => window.stopKeepingCallsOpen());
}

export async function finishLengthRound(page, winner) {
  await page.evaluate(async side => {
    const { demoModel } = await import("/src/model/DemoModel.js");
    const round = demoModel.round;
    if (!demoModel.playing) throw new Error("Expected an active round to finish at timeout.");
    const other = round[side === "a" ? "b" : "a"];
    const ahead = Math.max(1, other.body.length + (other.growth ?? 0) - round[side].body.length + 1);
    round[side].growth = ahead;
    demoModel.deadline = 0;
    demoModel.tick();
  }, winner);
}
