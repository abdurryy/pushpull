// Browser regression: the voted handoff switches action panels and a crash gives no point in Orchard Sprint.
import assert from "node:assert/strict";
import { callAction, action, replay, waitForActionState, waitForDenial } from "./actionChecks.mjs";
import { finishLengthRound, waitForWallRespawn } from "./wallRespawnChecks.mjs";
import { DOUBLE_SNAKE, getRoundMode } from "../../src/model/roundModes.js";
export async function playOrchardSprint({ host, phones, step, holdStick, expectScore, startRound, voteForMode, openTestBallot, waitForRoomSticks }) {
  await step("Start the race to five apples", async function openRaceACB() {
    await startRound(getRoundMode(DOUBLE_SNAKE));
    const actions = phones[0].getByRole("group", { name: "Actions", exact: true });
    await actions.getByRole("button", { name: "Dash", exact: true }).waitFor();
    assert.deepEqual(await actions.getByRole("button").evaluateAll(buttons =>
      buttons.map(button => button.getAttribute("aria-label"))), ["Dash", "Shed", "Hold up"]);
    try {
      await Promise.all(phones.slice(0, 2).map(phone => holdStick(phone, "up")));
      await waitForWallRespawn(host, "a");
      await expectScore(host, 0, 0);
      await finishLengthRound(host, "b");
      await host.getByRole("heading", { name: "Team B wins round 1", exact: true }).waitFor();
    } finally {
      await Promise.all(phones.slice(0, 2).map(phone => phone.mouse.up()));
    }
    await openTestBallot(host, phones, null);
    assert.equal(await actions.getByRole("button").count(), 0);
    await voteForMode(phones, "Orchard Sprint");
    await host.getByText("Orchard Sprint won the vote.", { exact: true }).waitFor();
    for (const phone of phones) assert.equal(await phone.locator(".controller-action").count(), 0);
    await host.getByText(/^Round 2( of \d+)?$/).waitFor();
    for (const phone of phones) {
      const panel = phone.getByRole("group", { name: "Actions", exact: true });
      for (const name of ["Sprint", "Reel apple"]) {
        await panel.getByRole("button", { name, exact: true }).and(phone.locator('[data-action-state="ready"]')).waitFor();
      }
      assert.equal(await panel.getByRole("button").count(), 2);
    }
    await host.getByText("0 of 5 apples", { exact: true }).first().waitFor();
    await expectScore(host, 0, 1);
  });
  await step("Crash Team A without ending the race or awarding a point", async function crashACB() {
    await host.evaluate(async function seedPickupsACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      runInAction(() => { demoModel.round.pickups.a = 2; });
    });
    const apples = host.locator(".tv-scoreboard-a");
    await apples.getByText("2 of 5 apples", { exact: true }).waitFor();
    try {
      await Promise.all(phones.slice(0, 2).map(phone => holdStick(phone, "up")));
      await waitForWallRespawn(host, "a");
    } finally {
      await Promise.all(phones.slice(0, 2).map(phone => phone.mouse.up()));
    }
    await apples.getByText("0 of 5 apples", { exact: true }).waitFor();
    await expectScore(host, 0, 1);
    await host.getByText(/^Round 2( of \d+)?$/).waitFor();
  });
  const room = { host, phones, holdStick, waitForRoomSticks };
  await step("Reject an idle Sprint, then use Sprint and Reel apple", async function orchardCallsACB() {
    await action(phones[0], "Sprint").press("Enter");
    await waitForDenial(phones[0], "Sprint");
    await waitForActionState(phones[0], "Sprint", "ready");
    await callAction(room, { label: "Sprint", sticks: ["right", "right", null, null] });
    await reelAnApple(room);
  });
  await step("Win by apples at timeout and restore both calls in round three", async function finishRaceACB() {
    await finishRace(host, 2);
    await replay({ host, phones, expectScore, voteForMode, waitForRoomSticks },
      { mode: "Orchard Sprint", score: [1, 1], labels: ["Sprint", "Reel apple"], round: 3 });
  });

}


async function reelAnApple(room) {
  // Put an apple two cells ahead of Team A, away from Team B and the outer walls.
  const goal = await room.host.evaluate(async function arrangeReelACB() {
    const { demoModel } = await import("/src/model/DemoModel.js");
    const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
    const count = demoModel.round.pickups.a + 1;
    runInAction(() => {
      demoModel.round = {
        ...demoModel.round,
        a: { heading: "right", body: [{ x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }] },
        apple: { x: 6, y: 4 },
      };
    });
    return count;
  });
  await callAction(room, { label: "Reel apple", sticks: ["right", "right", null, null], pressFirst: true });
  await room.host.locator(".tv-scoreboard-a").getByText(goal + " of 5 apples", { exact: true }).waitFor();
}

async function finishRace(host, roundNumber) {
  await host.evaluate(async function finishByTimeoutACB() {
    const { demoModel } = await import("/src/model/DemoModel.js");
    const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
    runInAction(() => { demoModel.deadline = performance.now(); });
    demoModel.tick();
  });
  await host.getByRole("heading", { name: "Team A wins round " + roundNumber, exact: true }).waitFor();
}

export async function playOrchardCrates({ host, phones, step, holdStick, waitForRoomSticks, startRound, expectScore, voteForMode, openTestBallot }) {
  const room = { host, phones, holdStick, waitForRoomSticks };
  const labels = ["Sprint", "Reel apple"];
  await step("Spend Sprint and collect the seeded crate to refill it", async function refillACB() {
    await startRound();
    await expectScore(host, 0, 0);
    assert.equal(await host.evaluate(() => window.roomModel.liveRoundActions.modeId), "orchard-sprint-crates");
    await callAction(room, { label: "Sprint", sticks: ["right", "right", null, null] });
    await host.evaluate(async function observeCrateACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      window.readOrchardCrate = () => demoModel.round.box;
    });
    await host.waitForFunction(() => window.readOrchardCrate());
    const direction = await host.evaluate(async function arrangeApproachACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      const { x, y } = demoModel.round.box;
      const back = x >= 3 ? -1 : 1;
      const heading = back === -1 ? "right" : "left";
      const otherRow = y === 6 ? 7 : 6;
      runInAction(() => {
        demoModel.round = {
          ...demoModel.round,
          a: { heading, body: [1, 2, 3].map(distance => ({ x: x + back * distance, y })) },
          b: { heading: "left", body: [13, 14, 15].map(x => ({ x, y: otherRow })) },
        };
      });
      return heading;
    });
    try {
      await Promise.all(phones.slice(0, 2).map(phone => holdStick(phone, direction)));
      await waitForActionState(phones[0], "Sprint", "ready");
    } finally {
      await Promise.all(phones.slice(0, 2).map(phone => phone.mouse.up()));
    }
    await waitForRoomSticks(host, [null, null, null, null]);
    assert.equal(await host.evaluate(() => window.readOrchardCrate()), null);
    await host.getByRole("status", { name: "Latest event" }).getByText("Team A got Sprint back", { exact: true }).waitFor();
    assert.equal(await host.evaluate(() => window.roomModel.liveRoundActions.a[0].charges), 1);
  });
  await step("Finish the crate race and reset the next round", async function replayPilotACB() {
    await reelAnApple(room);
    await finishRace(host, 1);
    await replay({ host, phones, expectScore, voteForMode, waitForRoomSticks },
      { mode: "Orchard Sprint", score: [1, 0], labels, openTestBallot, draw: 0 });
    assert.equal(await host.evaluate(() => window.roomModel.liveRoundActions.modeId), "orchard-sprint-crates");
    assert.equal(await host.evaluate(() => window.readOrchardCrate() ?? null), null);
  });
}
