// Browser regression: Double Snake confirms Dash and resets controls at the next round.
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

export async function playDoubleSnake({ host, phones, step, holdStick, waitForRoomSticks, expectScore, startRound, voteForMode, capture }) {
  const [first, second] = phones;
  const dash = first.getByRole("button", { name: "Dash", exact: true });
  const slot = state => host.waitForFunction(function dashStateACB(expected) {
    return window.roomModel.liveRoundActions?.a[0]?.state === expected;
  }, state);
  const eventCount = () => host.evaluate(function dashEventsACB() {
    return Object.values(window.roomModel.liveRoundActions?.events ?? {}).filter(event => event.actionId === "dash").length;
  });

  await step("Expire a Dash with both sticks idle", async function missedDashACB() {
    await startRound();
    await expectScore(host, 0, 0);
    await dash.tap();
    await slot("pending");
    await slot("ready");
    await dash.locator('[data-feedback="denied"]').waitFor();
    assert.equal(await eventCount(), 0);
  });

  await step("Agree on Dash and reject a second press after it is spent", async function useDashACB() {
    try {
      await Promise.all([holdStick(first, "right"), holdStick(second, "right")]);
      await waitForRoomSticks(host, ["right", "right", null, null]);
      await dash.press("Enter");
      await slot("spent");
      assert.equal(await eventCount(), 1);
    } finally {
      await Promise.all([first.mouse.up(), second.mouse.up()]);
    }
    await waitForRoomSticks(host, [null, null, null, null]);
    await dash.press("Enter");
    await dash.locator('[data-feedback="denied"]').waitFor();
    assert.equal(await eventCount(), 1);
  });

  await step("Wait through the scorecard and restore fresh controls at the next Go", async function replayACB() {
    const portrait = phones[2];
    const portraitStick = portrait.getByRole("group", { name: "Joystick: idle" });
    const neutral = [null, null, null, null];
    const waiting = "Waiting for the next round";
    await waitForRoomSticks(host, neutral);
    const firstId = await host.evaluate(() => window.roomModel.liveMatch.activeRoundId);
    try {
      await Promise.all([holdStick(first, "up"), holdStick(second, "up")]);
      await host.getByRole("heading", { name: "Team B wins round 1", exact: true }).waitFor();
      await first.getByRole("heading", { name: waiting }).waitFor();
      await second.mouse.up();
      await expectScore(host, 0, 1);
      await waitForRoomSticks(host, neutral);

      await second.getByRole("button", { name: "Ready", exact: true }).click();
      await second.getByRole("heading", { name: "Ready", exact: true }).waitFor();
      const secondUid = await second.evaluate(() => window.roomModel.user.uid);
      await host.waitForFunction(uid => window.roomModel.readyPlayerIds.includes(uid), secondUid);

      // Chromium cannot change its emulated window bounds while fullscreen is active.
      await portrait.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); });
      await portrait.setViewportSize({ width: 390, height: 844 });
      await second.context().setOffline(true);
      try {
        await second.getByText("Reconnecting to the TV…", { exact: true }).waitFor();
        await host.waitForFunction(uid => !window.roomModel.readyPlayerIds.includes(uid), secondUid);
      } finally {
        await second.context().setOffline(false);
      }
      await second.waitForFunction(() => window.roomModel.inputReady);

      await host.getByRole("button", { name: "Continue now" }).click();
      // Keep the first phone's old pointer down while the other three send their votes.
      await voteForMode(phones.slice(1), "Double Snake");
      await delay(8_200);
      for (const screen of [host, ...phones]) {
        await screen.getByRole("region", { name: "Still voting" }).getByText("Ada", { exact: true }).waitFor();
        await screen.getByRole("region", { name: "Double Snake votes" }).getByText("Kim", { exact: true }).waitFor();
      }
      await capture(host, "tv-three-votes");
      await first.getByRole("button", { name: "Double Snake", exact: true }).press("Enter");
      for (const screen of [host, ...phones]) {
        await screen.getByText("Double Snake won the vote.", { exact: true }).waitFor();
        await screen.getByRole("region", { name: "Double Snake votes" }).getByText("Ada", { exact: true }).waitFor();
      }
      await capture(host, "tv-vote-reveal");
      await portrait.getByText("Turn your phone sideways", { exact: true }).waitFor();
      await portrait.getByText("Double Snake", { exact: true }).waitFor();
      await portrait.getByRole("heading", { name: waiting }).waitFor();
      await second.getByRole("heading", { name: "Ready", exact: true }).waitFor();
      await second.getByText("Double Snake", { exact: true }).waitFor();
      await Promise.all([
        host.locator(".countdown").getByText("1", { exact: true }).waitFor(),
        second.getByText("Starts in 1", { exact: true }).waitFor(),
      ]);

      await host.getByText(/^Round 2( of \d+)?$/).waitFor();
      await first.getByRole("group", { name: "Joystick: idle" }).waitFor();
      await first.mouse.move(260, 100);
      assert.equal(await first.getByRole("group", { name: "Joystick: idle" }).isVisible(), true);
      await waitForRoomSticks(host, neutral);
      await portrait.setViewportSize({ width: 844, height: 390 });

      await portraitStick.waitFor();
      await expectScore(host, 0, 1);
      await slot("ready");
      assert.notEqual(await host.evaluate(() => window.roomModel.liveMatch.activeRoundId), firstId);
      assert.equal(await eventCount(), 0);
    } finally {
      await Promise.all([first.mouse.up(), second.mouse.up()]);
    }

    try {
      await holdStick(first, "right");
      await waitForRoomSticks(host, ["right", null, null, null]);
    } finally {
      await first.mouse.up();
    }
  });
}
