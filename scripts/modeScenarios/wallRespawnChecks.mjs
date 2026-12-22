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

export async function finishLengthRound(page, winner) {
  await page.evaluate(async side => {
    const { demoModel } = await import("/src/model/DemoModel.js");
    const round = demoModel.round;
    if (!demoModel.playing) throw new Error("Expected the round to keep playing after a wall crash.");
    const other = round[side === "a" ? "b" : "a"];
    const ahead = Math.max(1, other.body.length + (other.growth ?? 0) - round[side].body.length + 1);
    round[side].growth = ahead;
    demoModel.deadline = 0;
    demoModel.tick();
  }, winner);
}
