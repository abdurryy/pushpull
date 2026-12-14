// Browser regression: a Hot Apple vote, phone action states and a single hold point.
import assert from "node:assert/strict";

export async function playHotApple({ host, phones, step, holdStick, waitForRoomSticks, startRound }) {
  const [caller, partner, chaser] = phones;
  const grip = caller.getByRole("button", { name: "Steady grip", exact: true });
  const teammateGrip = partner.getByRole("button", { name: "Steady grip", exact: true });
  const rattle = chaser.getByRole("button", { name: "Rattle", exact: true });
  await step("Vote for Hot Apple and check an unconfirmed Rattle", async function startHotAppleACB() {
    await startRound();
    await host.getByText("Apple is up for grabs", { exact: true }).waitFor();
    await grip.and(caller.locator('[data-action-state="ready"]')).waitFor();
    await rattle.and(chaser.locator('[data-action-state="ready"]')).waitFor();
    await rattle.click();
    await rattle.and(chaser.locator('[data-action-state="pending"]')).waitFor();
    await rattle.and(chaser.locator('[data-action-state="ready"]')).waitFor();
    await host.evaluate(async function watchHoldACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      window.hotAppleState = function readHoldACB() {
        return {
          carrier: demoModel.round?.carrier,
          hold: demoModel.round?.holdTicks,
          grips: demoModel.events.filter(function gripCB(event) { return event.actionId === "hot-apple-steady-grip"; }).length,
        };
      };
    });
  });
  await step("Hold the apple with Steady grip and record one round win", async function holdAppleACB() {
    try {
      await Promise.all([holdStick(caller, "right"), holdStick(partner, "right")]);
      await waitForRoomSticks(host, ["right", "right", null, null]);
      await host.waitForFunction(() => window.hotAppleState().carrier === "a");
      await grip.press("Enter");
      await grip.locator('[data-feedback="confirmed"]').waitFor();
      await teammateGrip.locator('[data-feedback="confirmed"]').waitFor();
      await grip.and(caller.locator('[data-action-state="spent"]')).waitFor();
    } finally {
      await Promise.all([caller.mouse.up(), partner.mouse.up()]);
    }
    const state = await host.evaluate(() => window.hotAppleState());
    assert.equal(state.grips, 1);
    assert.ok(state.hold >= 2);
    await host.getByRole("heading", { name: "Team A wins round 1", exact: true }).waitFor();
    await host.getByText("Team A now has 1 win.", { exact: true }).waitFor();
  });
}
