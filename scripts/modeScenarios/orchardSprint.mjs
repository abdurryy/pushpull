// Browser regression: the voted handoff switches action panels and a crash gives no point in Orchard Sprint.
import assert from "node:assert/strict";
import { DOUBLE_SNAKE, getRoundMode } from "../../src/model/roundModes.js";
export async function playOrchardSprint({ host, phones, step, holdStick, expectScore, startRound, voteForMode, openTestBallot }) {
  await step("Start the race to five apples", async function openRaceACB() {
    await startRound(getRoundMode(DOUBLE_SNAKE));
    const actions = phones[0].getByRole("group", { name: "Actions", exact: true });
    await actions.getByRole("button", { name: "Dash", exact: true }).waitFor();
    assert.equal(await actions.getByRole("button").count(), 4);
    try {
      await Promise.all(phones.slice(0, 2).map(phone => holdStick(phone, "up")));
      await host.getByRole("heading", { name: "Team B wins round 1", exact: true }).waitFor();
    } finally {
      await Promise.all(phones.slice(0, 2).map(phone => phone.mouse.up()));
    }
    await openTestBallot(host, phones, host.getByRole("button", { name: "Continue now" }));
    assert.equal(await actions.getByRole("button").count(), 0);
    await voteForMode(phones, "Orchard Sprint");
    await host.getByText("Orchard Sprint won the vote.", { exact: true }).waitFor();
    for (const phone of phones) assert.equal(await phone.locator(".controller-action").count(), 0);
    await host.getByText(/^Round 2( of \d+)?$/).waitFor();
    for (const phone of phones) {
      const panel = phone.getByRole("group", { name: "Actions", exact: true });
      for (const name of ["Sprint", "Reel apple"]) {
        await panel.getByRole("button", { name, exact: true }).and(phone.locator('[data-action-state="ready"]')).waitFor();
      }
      assert.equal(await panel.getByRole("button").count(), 2);
    }
    await host.getByText("0 of 5 apples", { exact: true }).first().waitFor();
    await expectScore(host, 0, 1);
    await host.evaluate(async function watchCrashACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      window.orchardCrashed = function sawCrashACB() {
        return demoModel.events.some(event => event.kind === "crash" && event.team === "a");
      };
    });
  });
  await step("Crash Team A without ending the race or awarding a point", async function crashACB() {
    try {
      await Promise.all(phones.slice(0, 2).map(phone => holdStick(phone, "up")));
      await host.waitForFunction(() => window.orchardCrashed());
    } finally {
      await Promise.all(phones.slice(0, 2).map(phone => phone.mouse.up()));
    }
    await expectScore(host, 0, 1);
    await host.getByText(/^Round 2( of \d+)?$/).waitFor();
  });
}
