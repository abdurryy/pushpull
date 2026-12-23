// Browser regression: Double Snake uses each phone action and resets the controls at the next round.
import assert from "node:assert/strict";
import { ROWS, startingSnakes } from "../../src/model/boardGrid.js";
import { finishLengthRound, waitForWallRespawn } from "./wallRespawnChecks.mjs";
import { callAction, modeBallot, waitForActionState, waitForDenial } from "./actionChecks.mjs";
import { setTimeout as delay } from "node:timers/promises";

export async function playDoubleSnake({ host, phones, step, holdStick, waitForRoomSticks, expectScore, startRound, voteForMode, capture }) {
  const [first, second] = phones;
  const dash = first.getByRole("button", { name: "Dash", exact: true });
  const labels = ["Dash", "Hook"];

  async function checkControls() {
    await Promise.all(phones.map(async function phoneActionsCB(phone) {
      await Promise.all(labels.map(label => waitForActionState(phone, label, "ready")));
      const controls = phone.getByRole("group", { name: "Actions", exact: true });
      const names = await controls.getByRole("button").evaluateAll(buttons =>
        buttons.map(button => button.getAttribute("aria-label")));
      assert.deepEqual(names, labels);
    }));
  }
  const slot = state => host.waitForFunction(function dashStateACB(expected) {
    return window.roomModel.liveRoundActions?.a[0]?.state === expected;
  }, state);
  const eventCount = () => host.evaluate(function dashEventsACB() {
    // Firebase stores the numbered events as an array with gaps, so some entries are empty.
    return Object.values(window.roomModel.liveRoundActions?.events ?? {}).filter(event => event?.kind === "dash").length;
  });

  await step("Expire a Dash with both sticks idle", async function missedDashACB() {
    await startRound();
    await expectScore(host, 0, 0);
    await checkControls();
    await Promise.all(phones.map((phone, index) => capture(phone, "two-actions-phone-" + (index + 1))));
    await dash.tap();
    await slot("pending");
    await slot("cooldown");
    await Promise.all([first, second].map(phone => waitForActionState(phone, "Dash", "cooldown")));
    await dash.getByText("Missed. Aim together.", { exact: true }).waitFor();
    await capture(first, "dash-miss-phone");
    await slot("ready");
    assert.equal(await eventCount(), 0);
  });

  await step("Both teams Dash while steering, and a second press after it is spent is refused", async function useDashACB() {
    const [, , third, fourth] = phones;
    const blueDash = third.getByRole("button", { name: "Dash", exact: true });
    // The TV notes the tick on which each team's Dash event first appears (#272), to check both land together.
    await host.evaluate(async function watchDashTicksACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      window.dashTicks = {};
      window.dashWatch = setInterval(function noteDashTicksACB() {
        for (const event of demoModel.events) {
          if (event.kind === "dash" && !Object.hasOwn(window.dashTicks, event.team)) window.dashTicks[event.team] = demoModel.ticks;
        }
      }, 5);
    });
    try {
      await Promise.all([holdStick(first, "right"), holdStick(second, "right"), holdStick(third, "left"), holdStick(fourth, "left")]);
      await waitForRoomSticks(host, ["right", "right", "left", "left"]);
      await Promise.all([dash.press("Enter"), blueDash.press("Enter")]);
      // The TV names the action and the team in words, so a muted TV with reduced motion still says what happened.
      // The pill shows one event at a time: the newest of the two calls.
      const pill = host.getByRole("status", { name: "Latest event" });
      await Promise.all([
        host.waitForFunction(() => Object.keys(window.dashTicks).length === 2),
        pill.getByText(/^Team [AB] used Dash$/).waitFor(),
      ]);
      await Promise.all([first, second, third, fourth].map(phone => phone.mouse.up()));
      await slot("spent");
      assert.equal(await eventCount(), 2);
      const ticks = await host.evaluate(() => window.dashTicks);
      assert.ok(Math.abs(ticks.a - ticks.b) <= 1, "Both Dashes land within one tick of each other");
      console.log(ticks.a === ticks.b ? "    Both Dashes landed on tick " + ticks.a : "    Dashes landed on ticks " + ticks.a + " and " + ticks.b);
      await capture(host, "both-teams-dash");
      await host.emulateMedia({ reducedMotion: "reduce" });
      await capture(host, "both-teams-dash-reduced-motion");
      await host.emulateMedia({ reducedMotion: "no-preference" });
    } finally {
      await host.evaluate(() => clearInterval(window.dashWatch));
      await Promise.all([first, second, third, fourth].map(phone => phone.mouse.up()));
    }
    await waitForRoomSticks(host, [null, null, null, null]);
    await dash.press("Enter");
    await waitForDenial(first, "Dash");
    assert.equal(await eventCount(), 2);
  });

  await step("Hook an apple four cells ahead through the phones", async function hookACB() {
    // Put Team A on a clear row with the apple four cells ahead, inside the Hook range of two to five.
    await host.evaluate(async function placeHookAppleACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      runInAction(() => {
        demoModel.round = {
          ...demoModel.round,
          a: { ...demoModel.round.a, heading: "right", body: [3, 2, 1].map(x => ({ x, y: 1 })) },
          apple: { x: 7, y: 1 },
        };
      });
    });
    const room = { host, phones, holdStick, waitForRoomSticks };
    await callAction(room, { label: "Hook", sticks: ["right", "right", null, null] });
    const hooks = await host.evaluate(() => Object.values(window.roomModel.liveRoundActions?.events ?? {})
      .filter(event => event?.kind === "hook").length);
    assert.equal(hooks, 1);
  });

  await step("Wait through the scorecard and restore fresh controls at the next Go", async function replayACB() {
    const portrait = phones[2];
    const portraitStick = portrait.getByRole("group", { name: "Joystick: idle" });
    const neutral = [null, null, null, null];
    await waitForRoomSticks(host, neutral);
    const firstId = await host.evaluate(() => window.roomModel.liveMatch.activeRoundId);
    const start = startingSnakes().a;
    await host.evaluate(async function blockStartRowsACB({ rows, startX }) {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      runInAction(() => {
        demoModel.round = {
          ...demoModel.round,
          a: { heading: "up", body: [0, 1, 2, 3].map(y => ({ x: 2, y })), growth: 2 },
          b: { heading: "up", body: Array.from({ length: rows }, (_, y) => ({ x: startX, y })), growth: 1 },
          apple: { x: 14, y: 8 },
          box: { x: 12, y: 7 },
        };
      });
    }, { rows: ROWS, startX: start.body[0].x });
    try {
      await Promise.all([holdStick(first, "up"), holdStick(second, "up")]);
      const waitingForStart = host.getByText("Waiting for a clear start.", { exact: true });
      await waitingForStart.waitFor();
      await host.evaluate(async function openAlternateRowsACB({ x, y }) {
        const { demoModel } = await import("/src/model/DemoModel.js");
        const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
        if (demoModel.round.a.body.length) throw new Error("The waiting snake should be off the board.");
        runInAction(() => {
          demoModel.round.b = { ...demoModel.round.b, body: [x, x + 1, x + 2].map(column => ({ x: column, y })) };
        });
      }, start.body[0]);
      await waitForWallRespawn(host, "a");
      await waitingForStart.waitFor({ state: "hidden" });
      const snakes = await host.evaluate(function respawnedSnakesACB() {
        const { a, b } = window.wallRespawnGame.round;
        return { body: a.body, growth: [a.growth ?? 0, b.growth] };
      });
      assert.deepEqual(snakes.body, start.body.map(cell => ({ ...cell, y: cell.y - 1 })));
      assert.deepEqual(snakes.growth, [0, 1]);
      await expectScore(host, 0, 0);
      await finishLengthRound(host, "b");
      await host.getByRole("heading", { name: "Team B wins round 1", exact: true }).waitFor();
      await first.getByRole("heading", { name: "Round 1 is over" }).waitFor();
      await second.mouse.up();
      await expectScore(host, 0, 1);
      await waitForRoomSticks(host, neutral);

      await second.getByRole("button", { name: "I'm ready", exact: true }).click();
      await second.getByRole("button", { name: "You're ready", exact: true }).waitFor();
      const secondUid = await second.evaluate(() => window.roomModel.user.uid);
      await host.waitForFunction(uid => window.roomModel.readyPlayerIds.includes(uid), secondUid);
      assert.equal(await host.evaluate(() => window.roomModel.liveMatch.phase), "results");

      // Chromium cannot change its emulated window bounds while fullscreen is active.
      await portrait.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); });
      await portrait.setViewportSize({ width: 390, height: 844 });
      await second.context().setOffline(true);
      try {
        await second.getByRole("heading", { name: "Reconnecting…" }).waitFor();
        await host.waitForFunction(uid => !window.roomModel.readyPlayerIds.includes(uid), secondUid);
      } finally {
        await second.context().setOffline(false);
      }
      await second.waitForFunction(() => window.roomModel.inputReady);

      assert.equal(await host.evaluate(() => window.roomModel.liveMatch.phase), "results");
      // "I'm ready" works upright, and turning the phone afterwards doesn't undo it.
      await portrait.getByRole("button", { name: "I'm ready", exact: true }).click();
      await portrait.getByRole("button", { name: "You're ready", exact: true }).waitFor();
      await portrait.setViewportSize({ width: 844, height: 390 });
      const portraitUid = await portrait.evaluate(() => window.roomModel.user.uid);
      await delay(700);
      assert.deepEqual(await host.evaluate(() => [...window.roomModel.readyPlayerIds]), [portraitUid]);
      await Promise.all([first, second, phones[3]].map(phone =>
        phone.getByRole("button", { name: "I'm ready", exact: true }).press("Enter")));
      await modeBallot(first).waitFor();
      await portrait.setViewportSize({ width: 390, height: 844 });
      // Keep the first phone's old pointer down while the other three send their votes.
      await voteForMode(phones.slice(1), "Double Snake");
      const lastAvatar = host.locator('.vote-waiting[data-last-voter="true"] .player-avatar');
      await lastAvatar.waitFor();
      assert.equal(await lastAvatar.evaluate(avatar => getComputedStyle(avatar).animationName), "last-voter-wiggle");
      await lastAvatar.evaluate(function freezeWiggleACB(avatar) {
        const [wiggle] = avatar.getAnimations();
        if (wiggle) {
          wiggle.pause();
          wiggle.currentTime = 120;
        }
      });
      await capture(host, "last-voter-wiggle");
      await host.emulateMedia({ reducedMotion: "reduce" });
      assert.equal(await lastAvatar.evaluate(avatar => getComputedStyle(avatar).animationName), "none");
      await capture(host, "last-voter-reduced-motion");
      await host.emulateMedia({ reducedMotion: "no-preference" });

      const votedCard = phone => phone.getByRole("button", { name: "Double Snake", exact: true, pressed: true });
      await votedCard(second).getByText("You", { exact: true }).waitFor();
      assert.equal(await votedCard(second).getAttribute("data-team"), "a");
      const lastVoter = second.getByText("Waiting for Ada…", { exact: true });
      assert.equal(await lastVoter.evaluate(line => line.getBoundingClientRect().bottom <= window.innerHeight), true);
      await capture(second, "team-a-vote");
      await votedCard(portrait).getByText("You", { exact: true }).waitFor();
      assert.equal(await votedCard(portrait).getAttribute("data-team"), "b");
      await capture(phones[2], "team-b-vote-portrait");

      await delay(8_200);
      await host.getByRole("region", { name: "Still voting" }).getByText("Ada", { exact: true }).waitFor();
      await host.getByRole("region", { name: "Double Snake votes" }).getByText("Kim", { exact: true }).waitFor();
      for (const phone of phones.slice(0, 3)) {
        await phone.getByRole("button", { name: "Double Snake", exact: true }).getByText("Kim", { exact: true }).waitFor();
      }
      await capture(host, "tv-three-votes");
      await first.getByRole("button", { name: "Double Snake", exact: true }).press("Enter");
      await host.getByText(/^Double Snake won the vote/).waitFor();
      for (const phone of phones) await phone.getByRole("heading", { name: "Double Snake", exact: true }).waitFor();
      // The TV drops the voters and shows only the chosen mode with its actions.
      await host.getByText("4 of 4 votes", { exact: true }).waitFor();
      assert.equal(await host.locator(".vote-option, .vote-waiting").count(), 0);
      const names = await host.locator(".tv-result-actions strong").allTextContents();
      assert.deepEqual(names, labels);
      await capture(host, "tv-vote-reveal");
      await portrait.getByText("Turn your phone sideways.", { exact: true }).waitFor();
      await second.getByText("You're set.", { exact: true }).waitFor();
      await capture(portrait, "next-mode-portrait");
      await capture(second, "next-mode-sideways");
      await Promise.all([
        ...[host, second].map(screen => screen.locator(".countdown").getByText("1", { exact: true }).waitFor()),
        portrait.getByText("Starts in 1", { exact: true }).waitFor(),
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
      await checkControls();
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
