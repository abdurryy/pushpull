// Browser regression: a wall warning, confirmed team calls and a safe respawn after contraction in a four-controller room.
import assert from "node:assert/strict";
import { finishLengthRound, releaseSnake, stopSnakeAt, waitForWallRespawn } from "./wallRespawnChecks.mjs";
import { START_ROW } from "../../src/model/boardGrid.js";
import { pressReady } from "./actionChecks.mjs";
import { HOLD_WALL, TUCK_TAIL, WARNING_TICKS } from "../../src/model/closingWallsRules.js";

const neutral = [null, null, null, null];
// Far enough away that the walls wait while the script moves the phones.
const WALLS_WAIT = 100;

export async function playClosingWalls({ host, phones, step, holdStick, waitForRoomSticks, expectScore, startRound, voteForMode, capture }) {
  const [first, second, third, fourth] = phones;
  const tuck = first.getByRole("button", { name: "Tuck tail", exact: true });
  const thirdHold = third.getByRole("button", { name: "Hold wall", exact: true });
  const fourthHold = fourth.getByRole("button", { name: "Hold wall", exact: true });
  const pill = host.getByRole("status", { name: "Latest event" });
  let firstRoundId;

  function waitForSlot(team, index, state) {
    return host.waitForFunction(function slotACB(expected) {
      return window.roomModel.liveRoundActions?.[expected.team]?.[expected.index]?.state === expected.state;
    }, { team, index, state });
  }

  function closeWallsIn(ticks) {
    return host.evaluate(count => window.closeWallsIn(count), ticks);
  }

  await step("Reject an early Hold wall and move Team B to the outer row", async function reachWallACB() {
    await startRound();
    await host.locator(".tv-scoreboard-weather").getByText("Rain", { exact: true }).waitFor();
    assert.equal(await host.getByRole("img", { name: /Puddles mark/ }).count(), 0);
    await expectScore(host, 0, 0);
    firstRoundId = await host.evaluate(() => window.roomModel.liveMatch.activeRoundId);
    await host.evaluate(async function observeWallsACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      window.readClosingWalls = function readWallsACB() {
        const { round, events, ticks } = demoModel;
        return { round, events, ticks };
      };
      window.closeWallsIn = function closeWallsInACB(ticks) { demoModel.round.nextShrinkAt = demoModel.ticks + ticks; };
      // Lets the walls close on the next tick once both Hold wall taps are in, and says whether they were.
      window.closeWallsOnHold = function closeWallsOnHoldACB() {
        if (demoModel.roundActions.b[1].pending.length < 2) return false;
        window.closeWallsIn(1);
        return true;
      };
    });

    await closeWallsIn(WALLS_WAIT);
    await thirdHold.press("Enter");
    await thirdHold.locator('[data-feedback="denied"]').waitFor();
    assert.equal(await host.evaluate(() => window.roomModel.liveRoundActions.b[1].charges), 1);

    try {
      await Promise.all([holdStick(third, "up"), holdStick(fourth, "up")]);
      await waitForRoomSticks(host, [null, null, "up", "up"]);
      await stopSnakeAt(host, "b", { y: 0 });
    } finally {
      await Promise.all([third.mouse.up(), fourth.mouse.up()]);
    }
    await waitForRoomSticks(host, neutral);
    await releaseSnake(host, "b");
  });

  await step("Show the warning and trim Team A's tail with matching inward sticks", async function tuckTailACB() {
    await closeWallsIn(WARNING_TICKS);
    await host.getByText(/^Walls close in/).first().waitFor();
    await host.getByRole("img", { name: /Puddles mark the closing wall cells/ }).waitFor();
    await capture(host, "rain-warning");
    await host.emulateMedia({ reducedMotion: "reduce" });
    await capture(host, "rain-warning-reduced-motion");
    await host.emulateMedia({ reducedMotion: "no-preference" });
    await closeWallsIn(WALLS_WAIT);
    await stopSnakeAt(host, "a");
    const lengthBefore = await host.evaluate(() => window.readClosingWalls().round.a.body.length);
    try {
      await Promise.all([holdStick(first, "right"), holdStick(second, "right")]);
      await waitForRoomSticks(host, ["right", "right", null, null]);
      await closeWallsIn(WARNING_TICKS);
      await tuck.press("Enter");
      await Promise.all([waitForSlot("a", 0, "spent"), pill.getByText("Team A used Tuck tail", { exact: true }).waitFor()]);
      await closeWallsIn(WALLS_WAIT);
    } finally {
      await Promise.all([first.mouse.up(), second.mouse.up()]);
    }
    await waitForRoomSticks(host, neutral);
    await releaseSnake(host, "a");
    assert.equal(await host.evaluate(() => window.readClosingWalls().round.a.body.length), lengthBefore - 1);
  });

  await step("Hold the wall for one tick, then respawn inside the contraction", async function holdWallACB() {
    await Promise.all([
      host.waitForFunction(() => window.closeWallsOnHold()),
      thirdHold.press("Enter"), fourthHold.press("Enter"),
    ]);

    await host.waitForFunction(() => window.readClosingWalls().round.wallDelayed);
    const heldInset = await host.evaluate(() => window.readClosingWalls().round.safeArea.left);
    assert.equal(heldInset, 0, "Hold wall leaves the full board open for its one extra tick");
    await waitForWallRespawn(host, "b");
    await expectScore(host, 0, 0);
    const { round, events } = await host.evaluate(() => window.readClosingWalls());
    assert.equal(round.safeArea.left, 1, "The boundary contracts right after the delay");
    const { left, right, top, bottom } = round.safeArea;
    assert.ok(round.b.body.every(cell => cell.x >= left && cell.x <= right && cell.y >= top && cell.y <= bottom));
    assert.deepEqual(round.b.body.map(cell => cell.y), [START_ROW, START_ROW, START_ROW], "Team B returns to its open start row");
    assert.equal(round.outcome, null);
    const earlyHold = events.find(event => event.kind === "action-miss" && event.actionId === HOLD_WALL);
    assert.equal(earlyHold?.reason, "too-early");
    const confirmedCalls = events.filter(event => event.actionId && event.kind !== "action-miss");
    assert.deepEqual(confirmedCalls.map(event => event.actionId), [TUCK_TAIL, HOLD_WALL]);
    await capture(host, "closing-walls-respawn");
    await finishLengthRound(host, "a");
    await host.getByRole("heading", { name: "Team A wins round 1", exact: true }).waitFor();
    await expectScore(host, 1, 0);
  });

  await step("Replay Closing Walls with the score, full board and fresh charges", async function replayACB() {
    await pressReady(phones);
    await voteForMode(phones, "Closing Walls");
    await host.getByText(/^Round 2( of \d+)?$/).waitFor();
    await expectScore(host, 1, 0);
    await Promise.all([waitForSlot("a", 0, "ready"), waitForSlot("b", 1, "ready")]);
    const snapshot = await host.evaluate(() => window.roomModel.liveRoundActions);
    assert.notEqual(snapshot.id, firstRoundId);
    assert.deepEqual([snapshot.a[0].charges, snapshot.b[1].charges], [1, 1]);
    assert.equal(await host.evaluate(() => window.readClosingWalls().round.safeArea.left), 0);
  });
}
