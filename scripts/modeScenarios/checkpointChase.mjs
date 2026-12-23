// Browser regression: clear the Checkpoint Chase course, use Dash and Reach and replay in the same room.
import assert from "node:assert/strict";
import { releaseSnake, stopSnakeAt } from "./wallRespawnChecks.mjs";
import { pressReady, waitForDenial } from "./actionChecks.mjs";
import { CHECKPOINT_COUNT } from "../../src/model/checkpointChaseRules.js";
import { COLUMNS, ROWS } from "../../src/model/doubleSnakeRules.js";
import { CHECKPOINT_CHASE } from "../../src/model/roundModes.js";

const neutral = [null, null, null, null];

export async function playCheckpointChase({ host, phones, step, holdStick, waitForRoomSticks, expectScore, startRound, voteForMode, capture }) {
  const [first, second, third, fourth] = phones;
  const reach = first.getByRole("button", { name: "Reach", exact: true });
  const dash = third.getByRole("button", { name: "Dash", exact: true });
  const pill = host.getByRole("status", { name: "Latest event" });
  let firstRoundId;
  let firstCourse;

  function waitForSlot(team, index, state) {
    return host.waitForFunction(function slotACB(expected) {
      return window.roomModel.liveRoundActions?.[expected.team]?.[expected.index]?.state === expected.state;
    }, { team, index, state });
  }

  function progress(team, count) {
    return host.locator(".tv-scoreboard-" + team).getByText(count + " of " + CHECKPOINT_COUNT + " checkpoints", { exact: true });
  }

  async function steerTo(team, direction, x, y) {
    const pair = team === "a" ? [first, second] : [third, fourth];
    const sticks = team === "a" ? [direction, direction, null, null] : [null, null, direction, direction];
    try {
      await Promise.all(pair.map(phone => holdStick(phone, direction)));
      await waitForRoomSticks(host, sticks);
      await stopSnakeAt(host, team, { x, y });
    } finally {
      await Promise.all(pair.map(phone => phone.mouse.up()));
    }
    await waitForRoomSticks(host, neutral);
    await releaseSnake(host, team);
  }

  // Puts a snake beside its first flag, frozen until both its sticks point the given way.
  function placeBeside(team, cells, heading, direction) {
    return host.evaluate(async function placeSnakeACB({ team, cells, heading, direction }) {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { reaction, runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      const seats = team === "a" ? [0, 1] : [2, 3];
      runInAction(() => { demoModel.round[team] = { heading, body: cells, frozenTicks: 100 }; });
      const stopWaiting = reaction(() => seats.every(seat => demoModel.inputs[seat] === direction), function letGoACB(agreed) {
        if (!agreed) return;
        demoModel.round[team].frozenTicks = 0;
        stopWaiting();
      });
    }, { team, cells, heading, direction });
  }

  function firstFlag(team) {
    return host.evaluate(async function readFlagACB(side) {
      const { demoModel } = await import("/src/model/DemoModel.js");
      return { ...demoModel.round.course[side][0] };
    }, team);
  }

  await step("Reject a Reach call with idle sticks", async function deniedReachACB() {
    await startRound();
    await expectScore(host, 0, 0);
    firstRoundId = await host.evaluate(() => window.roomModel.liveMatch.activeRoundId);
    await host.evaluate(async function observeCheckpointChaseACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { reaction, runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      // The real course is random. This one turns once per flag, so each leg is one straight drive.
      runInAction(function fixCourseCB() {
        const a = [{ x: 5, y: 4 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 6, y: 6 }, { x: 2, y: 6 }];
        const b = a.map(({ x, y }) => ({ x: demoModel.mode.columns - 1 - x, y }));
        demoModel.round = { ...demoModel.round, course: { a, b } };
      });
      window.readCheckpointChase = function readCourseACB() {
        const { a, b, progress, endCause } = demoModel.round;
        return { heads: { a: { ...a.body[0] }, b: { ...b.body[0] } }, progress: { ...progress }, endCause };
      };
      // Keep the landing of the action tick even if a phone is released after the next tick.
      window.checkpointActionLandings = {};
      window.stopCheckpointWatch = reaction(() => demoModel.ticks, function noteLandingACB() {
        for (const { kind, team } of demoModel.events) {
          if (!["dash", "reach"].includes(kind) || Object.hasOwn(window.checkpointActionLandings, kind)) continue;
          const state = window.readCheckpointChase();
          window.checkpointActionLandings[kind] = { head: state.heads[team], checkpoints: state.progress[team] };
          // Stop the snake on its flag, so the held sticks cannot steer it on before the phones let go.
          demoModel.round[team].frozenTicks = 100;
        }
      });
    });

    await reach.press("Enter");
    await waitForDenial(first, "Reach");
    await waitForSlot("a", 1, "ready");
    assert.equal(await host.evaluate(() => window.roomModel.liveRoundActions.a[1].charges), 1);
    await Promise.all([progress("a", 0).waitFor(), progress("b", 0).waitFor()]);
  });

  await step("Reach the first flag beside Team A's path", async function reachACB() {
    const flag = await firstFlag("a");
    // The flag sits one row above or below the cell Team A moves into.
    const row = flag.y < ROWS - 1 ? flag.y + 1 : flag.y - 1;
    await placeBeside("a", [1, 2, 3].map(distance => ({ x: flag.x - distance, y: row })), "right", "right");
    try {
      await reach.press("Enter");
      await waitForSlot("a", 1, "pending");
      await Promise.all([holdStick(first, "right"), holdStick(second, "right")]);
      await Promise.all([waitForSlot("a", 1, "spent"), pill.getByText("Team A used Reach", { exact: true }).waitFor()]);
    } finally {
      await Promise.all([first.mouse.up(), second.mouse.up()]);
    }
    await waitForRoomSticks(host, neutral);
    await releaseSnake(host, "a");
    await progress("a", 1).waitFor();
    assert.deepEqual(await host.evaluate(() => window.checkpointActionLandings.reach),
      { head: { x: flag.x, y: row }, checkpoints: 1 });
  });

  await step("Dash onto the first flag, then clear the remaining checkpoints in order", async function finishCourseACB() {
    const flag = await firstFlag("b");
    // Two cells before the flag, so the Dash collects it on its extra step.
    const heading = flag.x <= COLUMNS - 4 ? "left" : "right";
    const back = heading === "left" ? 1 : -1;
    await placeBeside("b", [2, 3, 4].map(distance => ({ x: flag.x + back * distance, y: flag.y })), heading, heading);
    try {
      await dash.press("Enter");
      await waitForSlot("b", 0, "pending");
      await Promise.all([holdStick(third, heading), holdStick(fourth, heading)]);
      await Promise.all([
        host.waitForFunction(() => Boolean(window.checkpointActionLandings.dash)),
        pill.getByText("Team B used Dash", { exact: true }).waitFor(),
      ]);
    } finally {
      await Promise.all([third.mouse.up(), fourth.mouse.up()]);
    }
    await waitForRoomSticks(host, neutral);
    await releaseSnake(host, "b");
    await waitForSlot("b", 0, "spent");
    await progress("b", 1).waitFor();
    assert.deepEqual(await host.evaluate(() => window.checkpointActionLandings.dash), { head: flag, checkpoints: 1 });

    firstCourse = await host.evaluate(async function readCourseACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      return demoModel.round.course.b.map(cell => ({ ...cell }));
    });
    let head = flag;
    for (const target of firstCourse.slice(1)) {
      const direction = target.x === head.x ? (target.y < head.y ? "up" : "down") : (target.x < head.x ? "left" : "right");
      await steerTo("b", direction, target.x, target.y);
      head = target;
    }
    await host.getByRole("heading", { name: "Team B wins round 1", exact: true }).waitFor();
    await expectScore(host, 0, 1);
    assert.deepEqual(await host.evaluate(() => window.readCheckpointChase().endCause),
      { kind: "checkpointFinish", progress: { a: 1, b: CHECKPOINT_COUNT } });
    await host.evaluate(() => window.stopCheckpointWatch());
    await capture(host, "course-result");
  });

  await step("Keep the score and reset the markers and charges for the next round", async function replayACB() {
    await pressReady(phones);
    await voteForMode(phones, "Checkpoint Chase");
    await host.getByText(/^Round 2( of \d+)?$/).waitFor();
    await expectScore(host, 0, 1);
    await Promise.all([waitForSlot("a", 1, "ready"), waitForSlot("b", 0, "ready"),
      progress("a", 0).waitFor(), progress("b", 0).waitFor()]);
    const snapshot = await host.evaluate(() => window.roomModel.liveRoundActions);
    assert.equal(snapshot.modeId, CHECKPOINT_CHASE);
    assert.notEqual(snapshot.id, firstRoundId);
    const nextCourse = await host.evaluate(async function readReplayCourseACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      return demoModel.round.course.b.map(cell => ({ ...cell }));
    });
    assert.notDeepEqual(nextCourse, firstCourse);
    assert.deepEqual([snapshot.a[1].charges, snapshot.b[0].charges], [1, 1]);
  });
  await step("Accept a tied timeout without awarding either team a point", async function tieACB() {
    const roundId = await host.evaluate(() => window.roomModel.liveMatch.activeRoundId);
    await host.route("https://opentdb.com/api.php?*", route => route.abort());
    await host.evaluate(async function expireRoundACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      runInAction(() => { demoModel.deadline = performance.now(); });
      demoModel.tick();
    });
    await host.getByRole("heading", { name: "Trivia tie-break", exact: true }).waitFor();
    await host.getByRole("button", { name: "Continue with a draw", exact: true }).click();
    await expectScore(host, 0, 1);
    await host.waitForFunction(id => window.roomModel.room.roundResults?.[id]?.outcome === "tie", roundId);
  });

}
