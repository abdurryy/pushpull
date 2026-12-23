// Browser regression: four room controllers cross a seam, Dash across the edges and replay Wraparound.
import assert from "node:assert/strict";
import { pressReady } from "./actionChecks.mjs";
import { keepCallsOpen, stopKeepingCallsOpen } from "./wallRespawnChecks.mjs";
import { COLUMNS, ROWS } from "../../src/model/doubleSnakeRules.js";

const neutral = [null, null, null, null];

export async function playWraparound({ host, phones, step, holdStick, waitForRoomSticks, expectScore, startRound, voteForMode, capture }) {
  const [first, second, third, fourth] = phones;
  const dash = first.getByRole("button", { name: "Dash", exact: true });
  const blueDash = third.getByRole("button", { name: "Dash", exact: true });
  const pill = host.getByRole("status", { name: "Latest event" });

  const release = () => Promise.all(phones.map(phone => phone.mouse.up()));
  let roundId;

  function waitForSlot(team, index, state) {
    return host.waitForFunction(function slotACB(expected) {
      return window.roomModel.liveRoundActions?.[expected.team]?.[expected.index]?.state === expected.state;
    }, { team, index, state });
  }

  await step("Cross a Wraparound seam with both Team A sticks", async function crossACB() {
    await startRound();
    await expectScore(host, 0, 0);
    roundId = await host.evaluate(() => window.roomModel.liveMatch.activeRoundId);
    await host.evaluate(async function observeBoardACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      window.wraparoundRound = () => demoModel.round;
    });
    try {
      await Promise.all([holdStick(first, "up"), holdStick(second, "up")]);
      await waitForRoomSticks(host, ["up", "up", null, null]);
      await host.waitForFunction(function crossedACB(lastRow) {
        const [head, neck] = window.wraparoundRound().a.body;
        return head.y === lastRow && neck.y === 0;
      }, ROWS - 1);
    } finally {
      await release();
    }
    await waitForRoomSticks(host, neutral);
    await expectScore(host, 0, 0);
  });

  await step("Expire Dash when the team leaves both sticks idle", async function deniedACB() {
    await dash.press("Enter");
    await waitForSlot("a", 0, "pending");
    await Promise.all([waitForSlot("a", 0, "cooldown"), dash.locator('[data-feedback="denied"]').waitFor(),
      pill.getByText("Team A missed Dash", { exact: true }).waitFor()]);
    await waitForSlot("a", 0, "ready");
    assert.equal(await host.evaluate(() => window.roomModel.liveRoundActions.a[0].charges), 1);
  });

  await step("Dash both teams across an edge from four phones", async function dashesACB() {
    // Each snake waits at an edge until both its sticks agree, so the Dash lands on a known cell.
    await host.evaluate(async function setUpEdgesACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { reaction, runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      runInAction(() => {
        demoModel.round = {
          ...demoModel.round,
          a: { heading: "left", body: [0, 1, 2, 3].map(x => ({ x, y: 5 })), frozenTicks: 100 },
          b: { heading: "up", body: [0, 1, 2].map(y => ({ x: 8, y })), frozenTicks: 100 },
          apple: { x: 12, y: 1 },
        };
      });
      // Capture each landing on the Dash tick, before held sticks move the snake again.
      const landings = {};
      window.wraparoundLandings = landings;
      const stop = reaction(() => demoModel.ticks, function noteLandingACB() {
        for (const { kind, team } of demoModel.events) {
          if (kind !== "dash" || Object.hasOwn(landings, team)) continue;
          const snake = demoModel.round[team];
          landings[team] = { head: { ...snake.body[0] }, heading: snake.heading };
        }
        if (landings.a && landings.b) stop();
      });
      // One stick alone would move the snake over the edge before the Dash, so it stays put until both agree.
      for (const [team, direction, seats] of [["a", "left", [0, 1]], ["b", "up", [2, 3]]]) {
        const stopWaiting = reaction(() => seats.every(seat => demoModel.inputs[seat] === direction), function letGoACB(agreed) {
          if (!agreed) return;
          demoModel.round[team].frozenTicks = 0;
          stopWaiting();
        });
      }
    });

    await keepCallsOpen(host);
    try {
      await Promise.all([dash.press("Enter"), blueDash.press("Enter")]);
      await Promise.all([waitForSlot("a", 0, "pending"), waitForSlot("b", 0, "pending")]);
      await Promise.all([
        holdStick(first, "left"), holdStick(second, "left"),
        holdStick(third, "up"), holdStick(fourth, "up"),
      ]);
      await waitForRoomSticks(host, ["left", "left", "up", "up"]);
      await Promise.all([waitForSlot("a", 0, "spent"), waitForSlot("b", 0, "spent"),
        pill.getByText(/^Team [AB] used Dash$/).waitFor()]);
    } finally {
      await release();
    }
    await stopKeepingCallsOpen(host);
    await waitForRoomSticks(host, neutral);
    const landings = await host.evaluate(() => window.wraparoundLandings);
    assert.deepEqual(landings.a, { head: { x: COLUMNS - 2, y: 5 }, heading: "left" },
      "Team A crosses the left edge and takes its extra step");
    assert.deepEqual(landings.b, { head: { x: 8, y: ROWS - 2 }, heading: "up" },
      "Team B crosses the top edge and takes its extra step");
    await capture(host, "wraparound-action-pill");
  });

  await step("Award the timeout win and reset the charges on replay", async function replayACB() {
    await host.evaluate(async function finishByTimeoutACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      demoModel.tick(demoModel.deadline);
    });
    await host.getByRole("heading", { name: "Team A wins round 1", exact: true }).waitFor();
    await expectScore(host, 1, 0);
    await pressReady(phones);
    await voteForMode(phones, "Wraparound");
    await host.getByText(/^Round 2( of \d+)?$/).waitFor();
    await expectScore(host, 1, 0);
    await Promise.all([waitForSlot("a", 0, "ready"), waitForSlot("b", 0, "ready")]);
    const snapshot = await host.evaluate(() => window.roomModel.liveRoundActions);
    assert.equal(snapshot.modeId, "wraparound");
    assert.notEqual(snapshot.id, roundId);
    assert.deepEqual([snapshot.a[0].charges, snapshot.b[0].charges], [1, 1]);
  });
}
