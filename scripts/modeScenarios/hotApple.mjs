// Browser regression: a Hot Apple vote, both calls, a drop for standing still and a win on total hold time.
import assert from "node:assert/strict";
import { callAction, replay, waitForDenial } from "./actionChecks.mjs";

export async function playHotApple({ host, phones, step, holdStick, waitForRoomSticks, startRound, expectScore, voteForMode, capture }) {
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
  await step("Use the target from four controllers and measure the four-move allowance", async function checkTargetACB() {
    await host.locator(".countdown").getByText("Go!", { exact: true }).waitFor({ state: "hidden" });
    // Let Playwright send real phone inputs between ticks so an extra runner frame cannot spend a move.
    await host.evaluate(async function installTargetFixtureACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      const pause = () => { demoModel.pausedAt = performance.now(); };
      window.targetFixture = {
        prepare() {
          runInAction(() => {
            pause();
            demoModel.round = {
              ...demoModel.round,
              a: { heading: "right", body: [{ x: 5, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 4 }] },
              b: { heading: "up", body: [{ x: 13, y: 6 }, { x: 13, y: 7 }, { x: 13, y: 8 }] },
              apple: { x: 6, y: 4 }, carrier: null, target: null, lastDrop: null, idleTicks: 0,
            };
          });
        },
        tick() {
          const random = Math.random;
          Math.random = () => 0;
          try {
            runInAction(() => {
              demoModel.pausedAt = null;
              demoModel.tick();
              pause();
            });
          } finally {
            Math.random = random;
          }
          const { target, apple, carrier, lastDrop, holds, a, b } = demoModel.round;
          return { target, apple, carrier, lastDrop, holds, head: a.body[0], rival: b.body[0] };
        },
        finish() {
          runInAction(() => {
            demoModel.pausedAt = null;
            demoModel.deadline = 0;
            demoModel.tick();
          });
        },
        resume() { runInAction(() => { demoModel.pausedAt = null; }); },
      };
    });

    async function move(direction, rival = null) {
      const inputs = [direction, direction, rival, rival];
      try {
        await Promise.all(phones.map((phone, index) => inputs[index] && holdStick(phone, inputs[index])));
        await waitForRoomSticks(host, inputs);
        return await host.evaluate(() => window.targetFixture.tick());
      } finally {
        await Promise.all(phones.map(phone => phone.mouse.up()));
        await waitForRoomSticks(host, [null, null, null, null]);
      }
    }

    async function pickup() {
      await host.evaluate(() => window.targetFixture.prepare());
      const state = await move("right", "up");
      assert.deepEqual(state.rival, { x: 13, y: 5 });
      assert.deepEqual(state.target, { quarter: "top-left", movesLeft: 5, reached: false });
      await host.getByText(/Top left · 5 moves left/).waitFor();
      await host.getByRole("img", { name: /Top left · 5 moves left/ }).waitFor();
    }

    try {
      await pickup();
      await capture(host, "target-1920");
      await host.setViewportSize({ width: 1280, height: 720 });
      await host.emulateMedia({ reducedMotion: "reduce" });
      await capture(host, "target-1280-reduced-motion");
      const direct = await move("up");
      assert.equal(direct.target.reached, true);
      await host.getByText(/Top left · Stay inside/).waitFor();
      await capture(host, "target-reached");
      await move("up");
      await move("right");
      await move("down");
      const left = await move("down");
      assert.equal(left.carrier, null);
      assert.equal(left.lastDrop.reason, "exit");
      await host.getByText(/Left the target · Apple dropped/).waitFor();

      await pickup();
      for (const [index, direction] of ["right", "right", "up", "up", "left"].entries()) {
        const state = await move(direction);
        assert.equal(state.target.movesLeft, 4 - index);
        assert.equal(state.target.reached, index === 4);
        if (index === 3) await host.getByText(/Top left · 1 move left/).waitFor();
      }
      console.log("Hot Apple allowance: a one-move direct route and a five-move detour both reached the target.");

      await pickup();
      for (const direction of ["right", "right", "right", "up"]) await move(direction);
      const missed = await move("left");
      assert.equal(missed.carrier, null);
      assert.equal(missed.target, null);
      assert.equal(missed.lastDrop.reason, "miss");
      assert.ok(Math.abs(missed.head.x - missed.apple.x) + Math.abs(missed.head.y - missed.apple.y) >= 8);
      await host.getByText(/Missed the target · Apple dropped/).waitFor();
      await capture(host, "target-missed");

      await pickup();
      await host.evaluate(() => window.targetFixture.finish());
      await host.getByRole("heading", { name: "Team A wins the match", exact: true }).waitFor();
    } finally {
      await host.evaluate(() => window.targetFixture.resume());
    }
  });


}
