// Browser regression: Double Snake confirms Dash only when the two sticks agree.
import assert from "node:assert/strict";

export async function playDoubleSnake({ host, phones, step, holdStick, waitForRoomSticks, expectScore, startRound, voteForMode }) {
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

  await step("Crash, carry the score over and reset Dash on replay", async function replayACB() {
    await waitForRoomSticks(host, [null, null, null, null]);
    const firstId = await host.evaluate(() => window.roomModel.liveMatch.activeRoundId);
    try {
      await Promise.all([holdStick(first, "up"), holdStick(second, "up")]);
      await host.getByRole("heading", { name: "Team B wins round 1", exact: true }).waitFor();
      await expectScore(host, 0, 1);
    } finally {
      await Promise.all([first.mouse.up(), second.mouse.up()]);
    }
    await waitForRoomSticks(host, [null, null, null, null]);
    await host.getByRole("button", { name: "Continue now" }).click();
    await voteForMode(phones, "Double Snake");
    await host.getByText("Round 2", { exact: true }).waitFor();
    await expectScore(host, 0, 1);
    await slot("ready");
    assert.notEqual(await host.evaluate(() => window.roomModel.liveMatch.activeRoundId), firstId);
    assert.equal(await eventCount(), 0);
  });
}
