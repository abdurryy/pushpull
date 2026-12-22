// Browser regression: a Hot Apple vote, both calls, a drop for standing still and a win on total hold time.
import assert from "node:assert/strict";
import { callAction, replay, waitForDenial } from "./actionChecks.mjs";

export async function playHotApple({ host, phones, step, holdStick, waitForRoomSticks, startRound, expectScore, voteForMode }) {
  const [caller, partner, chaser, chasePartner] = phones;
  const grip = caller.getByRole("button", { name: "Steady grip", exact: true });
  const teammateGrip = partner.getByRole("button", { name: "Steady grip", exact: true });
  const rattle = chaser.getByRole("button", { name: "Rattle", exact: true });
  await step("Vote for Hot Apple and check an unconfirmed Rattle", async function startHotAppleACB() {
    await startRound();
    await host.getByLabel("Apple is up for grabs").waitFor();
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
          hold: demoModel.round?.holds.a,
          grips: demoModel.events.filter(function gripCB(event) { return event.actionId === "hot-apple-steady-grip"; }).length,
        };
      };
    });
  });
  await step("Hold the apple and add time with Steady grip", async function holdAppleACB() {
    try {
      await Promise.all([holdStick(caller, "right"), holdStick(partner, "right")]);
      await waitForRoomSticks(host, ["right", "right", null, null]);
      await host.waitForFunction(() => window.hotAppleState().carrier === "a");
      await grip.press("Enter");
      await grip.locator('[data-feedback="confirmed"]').waitFor();
      await teammateGrip.locator('[data-feedback="confirmed"]').waitFor();
      await host.getByRole("status", { name: "Latest event" }).getByText("Team A used Steady grip", { exact: true }).waitFor();
      await grip.and(caller.locator('[data-action-state="spent"]')).waitFor();
    } finally {
      await Promise.all([caller.mouse.up(), partner.mouse.up()]);
    }
    const state = await host.evaluate(() => window.hotAppleState());
    assert.equal(state.grips, 1);
    assert.ok(state.hold >= 7);
  });
  await step("Use Rattle beside the carrier to take time off its total", async function rattleHoldACB() {
    await host.evaluate(async function placeChaserACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      runInAction(function placeBesideCarrierACB() {
        demoModel.round = {
          ...demoModel.round,
          a: { heading: "right", body: [{ x: 10, y: 6 }, { x: 9, y: 6 }, { x: 8, y: 6 }] },
          b: { heading: "left", body: [{ x: 11, y: 5 }, { x: 12, y: 5 }, { x: 13, y: 5 }] },
          apple: null, carrier: "a", idleTicks: 0, holds: { a: 60, b: 0 },
        };
      });
    });
    await callAction({ host, phones, holdStick, waitForRoomSticks },
      { label: "Rattle", team: "b", callers: [2], sticks: [null, null, "left", "left"], pressFirst: true });
    assert.ok(await host.evaluate(() => window.hotAppleState().hold) <= 60);
  });
  await step("Drop the apple by standing still and win on total hold time", async function dropAndWinACB() {
    await host.getByLabel("Apple is up for grabs").waitFor();
    assert.ok(await host.evaluate(() => window.hotAppleState().hold) > 0);
    await host.evaluate(async function finishByTimeoutACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      runInAction(() => { demoModel.deadline = performance.now(); });
      demoModel.tick();
    });
    await host.getByRole("heading", { name: "Team A wins round 1", exact: true }).waitFor();
  });
  await step("Keep the hold point and reset both calls on the next Hot Apple round", async function replayACB() {
    await expectScore(host, 1, 0);
    await replay({ host, phones, expectScore, voteForMode, waitForRoomSticks },
      { mode: "Hot Apple", score: [1, 0], labels: ["Steady grip", "Rattle"] });
    await host.getByLabel("Apple is up for grabs").waitFor();
  });

}
