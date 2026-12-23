// Browser regression: four room controllers cross a seam, call both actions and replay Wraparound.
import assert from "node:assert/strict";
import { pressReady } from "./actionChecks.mjs";
import { keepCallsOpen, stopKeepingCallsOpen, stopSnakeAt } from "./wallRespawnChecks.mjs";
import { COLUMNS, ROWS } from "../../src/model/doubleSnakeRules.js";
import { EDGE_HOOK, SLIPSTREAM } from "../../src/model/wraparoundRules.js";

const neutral = [null, null, null, null];

export async function playWraparound({ host, phones, step, holdStick, waitForRoomSticks, expectScore, startRound, voteForMode, capture }) {
  const [first, second, third, fourth] = phones;
  const hook = first.getByRole("button", { name: "Edge hook", exact: true });
  const slipstream = third.getByRole("button", { name: "Slipstream", exact: true });
  const pill = host.getByRole("status", { name: "Latest event" });

  // Both calls can land on different ticks, so the newest event decides which sentence the pill must show.
  function waitForNewestPill() {
    return host.waitForFunction(function newestPillACB(texts) {
      const calls = Object.values(window.roomModel.liveRoundActions.events ?? {}).filter(event => texts[event?.kind]);
      const newest = calls.sort((first, second) => second.id - first.id)[0];
      const pill = document.querySelector('[role="status"][aria-label="Latest event"]');
      return calls.length === 2 && pill?.textContent.endsWith(texts[newest.kind]);
    }, { [EDGE_HOOK]: "Team A used Edge hook", [SLIPSTREAM]: "Team B used Slipstream" });
  }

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

  await step("Expire Edge hook when the team leaves both sticks idle", async function deniedACB() {
    await hook.press("Enter");
    await waitForSlot("a", 0, "pending");
    await Promise.all([waitForSlot("a", 0, "cooldown"), hook.locator('[data-feedback="denied"]').waitFor(),
      pill.getByText("Team A missed Edge hook", { exact: true }).waitFor()]);
    await waitForSlot("a", 0, "ready");
    assert.equal(await host.evaluate(() => window.roomModel.liveRoundActions.a[0].charges), 1);
  });

  await step("Land Edge hook and Slipstream from four phones", async function actionsACB() {
    // Set up both edges so the action windows can be tested without racing around the board first.
    await host.evaluate(async function setUpEdgesACB({ columns, actionIds }) {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { reaction, runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      runInAction(() => {
        demoModel.round = {
          ...demoModel.round,
          a: { heading: "left", body: [0, 1, 2, 3].map(x => ({ x, y: 5 })) },
          b: { heading: "up", body: [0, 1, 2].map(y => ({ x: 8, y })) },
          apple: { x: columns - 1, y: 4 },
        };
      });
      // Capture the landing on the action tick, before held sticks move the snake again.
      const landings = {};
      window.wraparoundLandings = landings;
      const stop = reaction(() => demoModel.ticks, function noteLandingACB() {
        for (const { kind, actionId, team } of demoModel.events) {
          if (kind !== actionId || !actionIds.includes(actionId) || Object.hasOwn(landings, actionId)) continue;
          const snake = demoModel.round[team];
          landings[actionId] = { head: { ...snake.body[0] }, heading: snake.heading };
        }
        if (actionIds.every(id => Object.hasOwn(landings, id))) stop();
      });
      // One stick alone would move Team B over the edge before the call, so it stays put until both point up.
      const stopWaiting = reaction(() => demoModel.inputs[2] === "up" && demoModel.inputs[3] === "up", function letGoACB(bothUp) {
        if (!bothUp) return;
        demoModel.round.b.frozenTicks = 0;
        stopWaiting();
      });
    }, { columns: COLUMNS, actionIds: [EDGE_HOOK, SLIPSTREAM] });

    await stopSnakeAt(host, "b");
    await keepCallsOpen(host);
    try {
      await Promise.all([hook.press("Enter"), slipstream.press("Enter")]);
      await Promise.all([waitForSlot("a", 0, "pending"), waitForSlot("b", 1, "pending")]);
      await Promise.all([
        holdStick(first, "up"), holdStick(second, "up"),
        holdStick(third, "up"), holdStick(fourth, "up"),
      ]);
      await waitForRoomSticks(host, ["up", "up", "up", "up"]);
      // One event at a time: the newest of the two calls is in the pill.
      await Promise.all([waitForSlot("a", 0, "spent"), waitForSlot("b", 1, "spent"), waitForNewestPill()]);
    } finally {
      await release();
    }
    await stopKeepingCallsOpen(host);
    await waitForRoomSticks(host, neutral);
    const events = await host.evaluate(function roomEventsACB() {
      return Object.values(window.roomModel.liveRoundActions.events ?? {}).filter(event => event?.kind && event.kind === event.actionId);
    });
    assert.deepEqual(events.map(event => event.actionId).sort(), [EDGE_HOOK, SLIPSTREAM].sort());
    const landings = await host.evaluate(() => window.wraparoundLandings);
    assert.deepEqual(landings[EDGE_HOOK], { head: { x: COLUMNS - 1, y: 4 }, heading: "up" },
      "Edge hook wraps horizontally before the turn");
    assert.deepEqual(landings[SLIPSTREAM], { head: { x: 8, y: ROWS - 2 }, heading: "up" },
      "Slipstream crosses and takes its extra step");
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
    await Promise.all([waitForSlot("a", 0, "ready"), waitForSlot("b", 1, "ready")]);
    const snapshot = await host.evaluate(() => window.roomModel.liveRoundActions);
    assert.equal(snapshot.modeId, "wraparound");
    assert.notEqual(snapshot.id, roundId);
    assert.deepEqual([snapshot.a[0].charges, snapshot.b[1].charges], [1, 1]);
  });
}
