// Browser regression: a Hot Apple vote, a contested hold and a single hold point.
import assert from "node:assert/strict";
import { replay, waitForDenial } from "./actionChecks.mjs";

export async function playHotApple({ host, phones, step, holdStick, waitForRoomSticks, startRound, expectScore, voteForMode }) {
  const [caller, partner, chaser, chasePartner] = phones;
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
    await waitForDenial(chaser, "Rattle");
    await host.evaluate(async function watchHoldACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      window.hotAppleState = function readHoldACB() {
        return {
          carrier: demoModel.round?.carrier,
          hold: demoModel.round?.holdTicks,
          carrierX: demoModel.round?.a.body[0].x,
          chaserX: demoModel.round?.b.body[0].x,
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
      await host.getByRole("list", { name: "Latest events" }).getByText("A · Steady grip", { exact: true }).waitFor();
      await grip.and(caller.locator('[data-action-state="spent"]')).waitFor();
    } finally {
      await Promise.all([caller.mouse.up(), partner.mouse.up()]);
    }
    const state = await host.evaluate(() => window.hotAppleState());
    assert.equal(state.grips, 1);
    assert.ok(state.hold >= 2);
  });
  await step("Use Rattle after the old grip deadline and verify the winning hold", async function contestHoldACB() {
    try {
      await Promise.all([holdStick(chaser, "left"), holdStick(chasePartner, "left")]);
      await waitForRoomSticks(host, [null, null, "left", "left"]);
      await host.waitForFunction(function nearCarrierACB() {
        const { carrierX, chaserX } = window.hotAppleState();
        return chaserX - carrierX === 2;
      });
    } finally {
      await Promise.all([chaser.mouse.up(), chasePartner.mouse.up()]);
    }
    await host.getByText(/^Team A holds the apple \((8|9|10|11|12|13) of 16\)$/).waitFor();
    try {
      await rattle.press("Enter");
      await Promise.all([holdStick(chaser, "left"), holdStick(chasePartner, "left")]);
      await rattle.and(chaser.locator('[data-action-state="spent"]')).waitFor();
      await host.getByRole("list", { name: "Latest events" }).getByText("B · Rattle", { exact: true }).waitFor();
    } finally {
      await Promise.all([chaser.mouse.up(), chasePartner.mouse.up()]);
    }
    await host.getByRole("heading", { name: "Team A wins round 1", exact: true }).waitFor();
    await host.getByText("Team A now has 1 win.", { exact: true }).waitFor();
    assert.equal(await host.evaluate(() => window.hotAppleState().hold), 16);
  });
  await step("Keep the hold point and reset both calls on the next Hot Apple round", async function replayACB() {
    await expectScore(host, 1, 0);
    await replay({ host, phones, expectScore, voteForMode, waitForRoomSticks },
      { mode: "Hot Apple", score: [1, 0], labels: ["Steady grip", "Rattle"] });
    await host.getByText("Apple is up for grabs", { exact: true }).waitFor();
  });

}
