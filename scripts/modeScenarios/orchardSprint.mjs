// Browser regression: a crash in Orchard Sprint respawns the snake and awards no point.
export async function playOrchardSprint({ host, phones, step, holdStick, expectScore, startRound }) {
  await step("Start the race to five apples", async function openRaceACB() {
    await startRound();
    await host.getByText("0 of 5 apples", { exact: true }).first().waitFor();
    await expectScore(host, 0, 0);
    await host.evaluate(async function watchCrashACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      window.orchardCrashed = function sawCrashACB() {
        return demoModel.events.some(event => event.kind === "crash" && event.team === "a");
      };
    });
  });
  await step("Crash Team A without ending the race or awarding a point", async function crashACB() {
    try {
      await holdStick(phones[0], "left");
      await host.waitForFunction(() => window.orchardCrashed());
    } finally {
      await phones[0].mouse.up();
    }
    await expectScore(host, 0, 0);
    await host.getByText("Round 1", { exact: true }).waitFor();
  });
}
