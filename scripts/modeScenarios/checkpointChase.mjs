// Browser regression: clear the Checkpoint Chase course, exercise its calls and replay in the same room.
import assert from "node:assert/strict";
import { releaseSnake, stopSnakeAt } from "./wallRespawnChecks.mjs";
import { pressReady } from "./actionChecks.mjs";
import { CHECKPOINT_COUNT } from "../../src/model/checkpointChaseRules.js";
import { START_ROW } from "../../src/model/doubleSnakeRules.js";
import { CHECKPOINT_CHASE } from "../../src/model/roundModes.js";

const neutral = [null, null, null, null];

export async function playCheckpointChase({ host, phones, step, holdStick, waitForRoomSticks, expectScore, startRound, voteForMode, capture }) {
  const [first, second, third, fourth] = phones;
  const tag = first.getByRole("button", { name: "Tag from here", exact: true });
  const corner = third.getByRole("button", { name: "Corner cut", exact: true });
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

  await step("Reject a Tag call before reaching the first checkpoint", async function deniedTagACB() {
    await startRound();
    await expectScore(host, 0, 0);
    firstRoundId = await host.evaluate(() => window.roomModel.liveMatch.activeRoundId);
    await host.evaluate(async function observeCheckpointChaseACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { reaction } = await import("/node_modules/.vite/deps/mobx.js");
      window.readCheckpointChase = function readCourseACB() {
        const { a, b, progress, endCause } = demoModel.round;
        return { heads: { a: { ...a.body[0] }, b: { ...b.body[0] } }, progress: { ...progress }, endCause };
      };
      // Keep the landing of the action tick even if a phone is released after the next tick.
      window.checkpointActionLandings = {};
      window.stopCheckpointWatch = reaction(() => demoModel.ticks, function noteLandingACB() {
        for (const { kind, actionId, team } of demoModel.events) {
          if (kind !== actionId || !["checkpoint-tag", "checkpoint-corner-cut"].includes(actionId)
            || Object.hasOwn(window.checkpointActionLandings, actionId)) continue;
          const state = window.readCheckpointChase();
          window.checkpointActionLandings[actionId] = { head: state.heads[team], checkpoints: state.progress[team] };
          // The next marker is one step ahead after a Corner cut, so stop before the held sticks collect it too.
          if (actionId === "checkpoint-corner-cut") demoModel.round[team].frozenTicks = 100;
        }
      });
    });

    await tag.press("Enter");
    await tag.locator('[data-feedback="denied"]').waitFor();
    await waitForSlot("a", 0, "ready");
    assert.equal(await host.evaluate(() => window.roomModel.liveRoundActions.a[0].charges), 1);
    await Promise.all([progress("a", 0).waitFor(), progress("b", 0).waitFor()]);
  });

  await step("Tag the first checkpoint with both Team A sticks", async function tagACB() {
    await host.evaluate(async function approachMarkerACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      const marker = demoModel.round.course.a[0];
      runInAction(() => {
        demoModel.round.a = {
          heading: "right",
          body: [1, 2, 3].map(distance => ({ x: marker.x - distance, y: marker.y })),
        };
      });
    });
    try {
      // Register the call before either controller can move the snake onto the checkpoint.
      await tag.press("Enter");
      await waitForSlot("a", 0, "pending");
      await Promise.all([holdStick(first, "right"), holdStick(second, "right")]);
      await Promise.all([waitForSlot("a", 0, "spent"), pill.getByText("Team A used Tag from here", { exact: true }).waitFor()]);
    } finally {
      await Promise.all([first.mouse.up(), second.mouse.up()]);
    }
    await waitForRoomSticks(host, neutral);
    await progress("a", 1).waitFor();
    assert.deepEqual(await host.evaluate(() => window.checkpointActionLandings["checkpoint-tag"]),
      { head: { x: 4, y: START_ROW }, checkpoints: 1 });
  });

  await step("Corner cut into the first marker, then clear the remaining checkpoints in order", async function finishCourseACB() {
    await steerTo("b", "left", 11, START_ROW);
    try {
      // Register the call before the sticks can turn the snake away from the checkpoint.
      await corner.press("Enter");
      await waitForSlot("b", 1, "pending");
      await Promise.all([holdStick(third, "up"), holdStick(fourth, "up")]);
      await Promise.all([
        host.waitForFunction(() => Boolean(window.checkpointActionLandings["checkpoint-corner-cut"])),
        pill.getByText("Team B used Corner cut", { exact: true }).waitFor(),
      ]);
    } finally {
      await Promise.all([third.mouse.up(), fourth.mouse.up()]);
    }
    await waitForRoomSticks(host, neutral);
    await releaseSnake(host, "b");
    await waitForSlot("b", 1, "spent");
    await progress("b", 1).waitFor();
    assert.deepEqual(await host.evaluate(() => window.checkpointActionLandings["checkpoint-corner-cut"]),
      { head: { x: 10, y: START_ROW - 1 }, checkpoints: 1 });

    firstCourse = await host.evaluate(async function readCourseACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      return demoModel.round.course.b.map(cell => ({ ...cell }));
    });
    let head = { x: 10, y: START_ROW - 1 };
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
    await Promise.all([waitForSlot("a", 0, "ready"), waitForSlot("b", 1, "ready"),
      progress("a", 0).waitFor(), progress("b", 0).waitFor()]);
    const snapshot = await host.evaluate(() => window.roomModel.liveRoundActions);
    assert.equal(snapshot.modeId, CHECKPOINT_CHASE);
    assert.notEqual(snapshot.id, firstRoundId);
    const nextCourse = await host.evaluate(async function readReplayCourseACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      return demoModel.round.course.b.map(cell => ({ ...cell }));
    });
    assert.notDeepEqual(nextCourse, firstCourse);
    assert.deepEqual([snapshot.a[0].charges, snapshot.b[1].charges], [1, 1]);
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
