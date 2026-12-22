// Browser regression: In Sync's steering and actions, followed by a voted change of mode in the same room.
import assert from "node:assert/strict";
import { finishLengthRound, releaseSnake, stopSnakeAt, waitForWallRespawn } from "./wallRespawnChecks.mjs";
import { DOUBLE_SNAKE } from "../../src/model/roundModes.js";
import { ECHO_STEP, UNISON } from "../../src/model/inSyncRules.js";
import { waitForActionState } from "./actionChecks.mjs";

const neutral = [null, null, null, null];

export async function playInSync({ host, phones, step, holdStick, waitForRoomSticks, expectScore, startRound, voteForMode, openTestBallot }) {
  const [first, second, third, fourth] = phones;
  const echo = first.getByRole("button", { name: "Echo step", exact: true });
  const unison = phone => phone.getByRole("button", { name: "Unison", exact: true });
  const pill = host.getByRole("status", { name: "Latest event" });
  let firstRoundId;
  let roster;

  function waitForSlot(team, index, state) {
    return host.waitForFunction(function slotACB(expected) {
      return window.roomModel.liveRoundActions?.[expected.team]?.[expected.index]?.state === expected.state;
    }, { team, index, state });
  }

  async function checkStopped() {
    const before = await host.evaluate(() => window.readInSync().a);
    const tick = await host.evaluate(() => window.readInSync().tick);
    await host.waitForFunction(previousTick => window.readInSync().tick > previousTick, tick);
    assert.deepEqual(await host.evaluate(() => window.readInSync().a), before);
  }

  await step("Check solo and conflicting inputs before agreeing on Echo step", async function echoACB() {
    await startRound();
    await expectScore(host, 0, 0);
    firstRoundId = await host.evaluate(() => window.roomModel.liveMatch.activeRoundId);
    roster = await host.evaluate(() => ({ code: window.roomModel.code, seats: window.roomModel.roundActionSeats }));

    await host.evaluate(async function observeMovesACB(actionIds) {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { reaction } = await import("/node_modules/.vite/deps/mobx.js");
      window.readInSync = function boardACB() {
        return { tick: demoModel.ticks, a: { ...demoModel.round.a.body[0] }, b: { ...demoModel.round.b.body[0] } };
      };
      window.inSyncMoves = {};
      let previous = window.readInSync();
      // Record the move of the action tick itself, before the next ordinary step can change the position.
      window.stopInSyncWatch = reaction(() => demoModel.ticks, function recordMoveACB() {
        if (!demoModel.playing) return;
        const current = window.readInSync();
        for (const { kind, actionId, team } of demoModel.events) {
          if (kind !== actionId || !actionIds.includes(actionId) || Object.hasOwn(window.inSyncMoves, actionId)) continue;
          window.inSyncMoves[actionId] = { team, cells: Math.abs(current[team].x - previous[team].x)
            + Math.abs(current[team].y - previous[team].y) };
          // Both snakes start on the same row, so stop here before held sticks can drive them into each other.
          demoModel.round[team].frozenTicks = 100;
        }
        previous = current;
      });
    }, [ECHO_STEP, UNISON]);

    try {
      await holdStick(first, "right");
      await waitForRoomSticks(host, ["right", null, null, null]);
      await host.getByText("One player is idle.", { exact: true }).waitFor();
      await checkStopped();

      await echo.press("Enter");
      await echo.locator('[data-feedback="denied"]').waitFor();
      assert.equal(await host.evaluate(() => window.roomModel.liveRoundActions.a[0].charges), 1);

      await holdStick(second, "up");
      await waitForRoomSticks(host, ["right", "up", null, null]);
      await host.getByText("Different directions.", { exact: true }).waitFor();
      await checkStopped();

      // The deliberately missed press starts a cooldown. Wait before steering together and retrying.
      await waitForActionState(first, "Echo step", "ready");
      await second.mouse.up();
      await holdStick(second, "right");
      await waitForRoomSticks(host, ["right", "right", null, null]);
      const startX = await host.evaluate(() => window.readInSync().a.x);
      await host.waitForFunction(x => window.readInSync().a.x > x, startX);
      await echo.press("Enter");
      await Promise.all([waitForSlot("a", 0, "spent"), pill.getByText("Team A used Echo step", { exact: true }).waitFor()]);
    } finally {
      await Promise.all([first.mouse.up(), second.mouse.up()]);
    }
    await waitForRoomSticks(host, neutral);
    await stopSnakeAt(host, "b");
    await releaseSnake(host, "a");
    await checkStopped();
  });

  await step("Confirm Unison with the two Team B phones", async function unisonACB() {
    try {
      await Promise.all([holdStick(third, "left"), holdStick(fourth, "left")]);
      await waitForRoomSticks(host, [null, null, "left", "left"]);
      await Promise.all([unison(third).press("Enter"), unison(fourth).press("Enter")]);
      await waitForSlot("b", 1, "pending");
      await releaseSnake(host, "b");
      await Promise.all([waitForSlot("b", 1, "spent"), pill.getByText("Team B used Unison", { exact: true }).waitFor()]);
    } finally {
      await Promise.all([third.mouse.up(), fourth.mouse.up()]);
    }
    await waitForRoomSticks(host, neutral);
    await releaseSnake(host, "b");
    const moves = await host.evaluate(() => window.inSyncMoves);
    assert.deepEqual(moves, {
      [ECHO_STEP]: { team: "a", cells: 2 },
      [UNISON]: { team: "b", cells: 2 },
    });
    await host.evaluate(() => window.stopInSyncWatch());
  });

  await step("Carry the win and all four seats into Double Snake", async function handoffACB() {
    try {
      await Promise.all([holdStick(third, "up"), holdStick(fourth, "up")]);
      await waitForWallRespawn(host, "b");
      await expectScore(host, 0, 0);
      await finishLengthRound(host, "a");
      await host.getByRole("heading", { name: "Team A wins round 1", exact: true }).waitFor();
      await expectScore(host, 1, 0);
    } finally {
      await Promise.all([third.mouse.up(), fourth.mouse.up()]);
    }

    // Confirm the scheduled Double Snake round through the phone UI.
    await openTestBallot(host, phones, null, 0);
    await voteForMode(phones, "Double Snake");
    await host.getByText(/^Round 2( of \d+)?$/).waitFor();
    await expectScore(host, 1, 0);
    const labels = ["Dash", "Shed", "Hold up"];
    await Promise.all(phones.flatMap(phone => labels.map(label => waitForActionState(phone, label, "ready"))));
    await waitForRoomSticks(host, neutral);
    const next = await host.evaluate(() => ({
      snapshot: window.roomModel.liveRoundActions,
      roster: { code: window.roomModel.code, seats: window.roomModel.roundActionSeats },
    }));
    assert.deepEqual(next.roster, roster);
    assert.notEqual(next.snapshot.id, firstRoundId);
    assert.equal(next.snapshot.modeId, DOUBLE_SNAKE);
    for (const team of ["a", "b"]) {
      const actions = Object.values(next.snapshot[team]);
      assert.deepEqual(actions.map(({ label }) => label), labels);
      assert.deepEqual(actions.map(({ charges }) => charges), [1, 1, 1]);
    }
  });
}
