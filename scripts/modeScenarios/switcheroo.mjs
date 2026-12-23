// Browser regression: the room TV and phones agree about when and whose steering flips.
import assert from "node:assert/strict";
import { finishLengthRound, waitForWallRespawn } from "./wallRespawnChecks.mjs";
import { FLIP_INTERVAL_TICKS, FLIP_WARNING_TICKS } from "../../src/model/switcherooRules.js";
import { action, callAction, replay, waitForActionState, waitForDenial } from "./actionChecks.mjs";

function observeBoard(host) {
  return host.evaluate(async function observeBoardACB() {
    const { demoModel } = await import("/src/model/DemoModel.js");
    window.readSwitcherooBoard = function readBoardACB() {
      const { x, y } = demoModel.round.a.body[0];
      return { tick: demoModel.ticks, x, y };
    };
    const context = document.querySelector(".tv-game-arena canvas").getContext("2d");
    const original = context.fillText;
    window.drawnFlipCues = new Set();
    context.fillText = function recordTextACB(text, ...parameters) {
      if (text.startsWith("↔↕ ")) window.drawnFlipCues.add(text);
      original.call(this, text, ...parameters);
    };
  });
}

function readBoard(host) {
  return host.evaluate(() => window.readSwitcherooBoard());
}

function waitForStep(host, tick) {
  return host.waitForFunction(previousTick => window.readSwitcherooBoard().tick > previousTick, tick);
}

function checkLayout(host) {
  return host.evaluate(function layoutACB() {
    const board = document.querySelector(".tv-game-arena").getBoundingClientRect();
    const [left, right] = Array.from(document.querySelectorAll(".tv-scoreboard-status"), cue => cue.getBoundingClientRect());
    return left.left >= 0 && left.right <= right.left && right.right <= innerWidth && Math.max(left.bottom, right.bottom) <= innerHeight
      && board.top >= 0 && board.bottom <= innerHeight + 1 && document.documentElement.scrollHeight <= innerHeight;
  });
}

export async function playSwitcheroo({ host, phones, step, holdStick, waitForRoomSticks, startRound, capture, expectScore, voteForMode, openTestBallot }) {
  const [ada, max, bo, kim] = phones;
  const teamA = host.getByRole("group", { name: "Team A Switcheroo" });
  const teamB = host.getByRole("group", { name: "Team B Switcheroo" });
  const phoneStatus = phone => phone.locator(".controller-room-status");
  const neutral = [null, null, null, null];
  const waitForBoardCue = text => host.waitForFunction(label => window.drawnFlipCues.has(label), text);

  await step("Compare the TV countdown and all four phones before the first flip", async function firstWarningACB() {
    await startRound();
    await observeBoard(host);
    await waitForActionState(ada, "Steady stick", "ready");
    await action(ada, "Steady stick").press("Enter");
    await waitForActionState(ada, "Steady stick", "pending");
    await waitForDenial(ada, "Steady stick");
    await waitForActionState(ada, "Steady stick", "ready");
    await Promise.all([teamA, teamB].map(team => team.getByText("Normal steering", { exact: true }).waitFor()));
    const next = [ada, bo].map(phone => phoneStatus(phone).filter({ hasText: "Your directions reverse next." }));
    const partnerNext = [max, kim].map(phone => phoneStatus(phone).filter({ hasText: "Your teammate’s directions reverse next." }));
    await Promise.all([
      teamA.getByText(/Ada flips in 2s/).waitFor(),
      teamB.getByText(/Bo flips in 2s/).waitFor(),
      waitForBoardCue("↔↕ Ada in 2s"),
      waitForBoardCue("↔↕ Bo in 2s"),
      ...[...next, ...partnerNext].map(status => status.waitFor()),
    ]);
    assert.ok(await checkLayout(host), "Both cues and the whole board fit at 1920×1080");
    await capture(host, "first-warning-tv");
    await teamA.getByText(/Ada flips in 1s/).waitFor();
    await Promise.all([
      teamA.getByText("Ada · reversed", { exact: true }).waitFor(),
      teamB.getByText("Bo · reversed", { exact: true }).waitFor(),
      phoneStatus(ada).filter({ hasText: "All your directions are reversed." }).waitFor(),
      phoneStatus(bo).filter({ hasText: "All your directions are reversed." }).waitFor(),
      ...[max, kim].map(phone => phoneStatus(phone).filter({ hasText: "All your teammate’s directions are reversed." }).waitFor()),
      waitForBoardCue("↔↕ Ada reversed"),
      waitForBoardCue("↔↕ Bo reversed"),
    ]);
    assert.equal(await teamA.getByText(/flips in/).count(), 0);
    await Promise.all([capture(host, "first-active-tv"), capture(ada, "first-active-phone")]);
  });

  await step("Check that phone inputs agree only after applying the flip", async function steeringACB() {
    try {
      await Promise.all([holdStick(ada, "right"), holdStick(max, "right")]);
      await waitForRoomSticks(host, ["right", "right", null, null]);
      const before = await readBoard(host);
      await waitForStep(host, before.tick);
      const stopped = await readBoard(host);
      assert.deepEqual([stopped.x, stopped.y], [before.x, before.y]);

      await ada.mouse.up();
      await holdStick(ada, "left");
      await waitForRoomSticks(host, ["left", "right", null, null]);
      await waitForStep(host, stopped.tick + 1);
      const moved = await readBoard(host);
      assert.ok(moved.x > stopped.x, "Team A moves right when the reversed phone pushes left");
    } finally {
      await Promise.all([ada.mouse.up(), max.mouse.up()]);
    }
    await waitForRoomSticks(host, neutral);
  });

  await step("Use Steady stick to agree on a horizontal move during a flip", async function steadyACB() {
    const before = await readBoard(host);
    await callAction({ host, phones, holdStick, waitForRoomSticks }, {
      label: "Steady stick", sticks: ["right", "right", null, null],
    });
    assert.equal((await readBoard(host)).x, before.x + 1);
  });

  await step("Reverse up and down on the selected phone", async function verticalSteeringACB() {
    // Turn right between the vertical moves so the snake never has to turn back into its neck.
    const moves = [["up", "down", "y", 1], ["left", "right", "x", 1], ["down", "up", "y", -1]];
    for (const [flipped, partner, axis, sign] of moves) {
      await host.waitForFunction(function adaHasTimeACB(interval) {
        const { tick } = window.readSwitcherooBoard();
        return Math.floor(tick / interval) % 2 === 1 && tick % interval < interval - 4;
      }, FLIP_INTERVAL_TICKS);
      const before = await readBoard(host);
      try {
        await Promise.all([holdStick(ada, flipped), holdStick(max, partner)]);
        await waitForRoomSticks(host, [flipped, partner, null, null]);
        await host.waitForFunction(function movedACB({ axis, sign, start }) {
          return sign * (window.readSwitcherooBoard()[axis] - start) > 0;
        }, { axis, sign, start: before[axis] });
      } finally {
        await Promise.all([ada.mouse.up(), max.mouse.up()]);
      }
      await waitForRoomSticks(host, neutral);
    }
  });

  await step("Check the next player and the laptop layout with reduced motion", async function secondWarningACB() {
    await host.setViewportSize({ width: 1366, height: 635 });
    await host.emulateMedia({ reducedMotion: "reduce" });
    const pass = "Pass the flip";
    await waitForActionState(bo, pass, "ready");
    // The painter skips a flip cue when a crate sits where it would go, so take the seeded crate off the board.
    await host.evaluate(async function clearCrateACB() {
      const { demoModel } = await import("/src/model/DemoModel.js");
      const { runInAction } = await import("/node_modules/.vite/deps/mobx.js");
      runInAction(() => { demoModel.round = { ...demoModel.round, box: null, boxCooldown: Infinity }; });
    });
    // Start the phone calls as soon as the warning opens, so layout checks cannot use up the tapping window.
    await host.waitForFunction(function startOfWarningACB({ interval, warning }) {
      const { tick } = window.readSwitcherooBoard();
      return Math.floor(tick / interval) % 2 === 1 && tick % interval === interval - warning;
    }, { interval: FLIP_INTERVAL_TICKS, warning: FLIP_WARNING_TICKS });
    const passCalls = Promise.all([action(bo, pass).press("Enter"), action(kim, pass).press("Enter")]);
    await Promise.all([
      passCalls,
      teamA.getByText(/Max flips in [12]s/).waitFor(),
      teamB.getByText(/(Kim|Bo) flips in [12]s/).waitFor(),
      phoneStatus(max).filter({ hasText: "Your directions reverse next." }).waitFor(),
      phoneStatus(kim).filter({ hasText: /Your (directions|teammate’s directions) reverse next./ }).waitFor(),
      host.waitForFunction(() => [...window.drawnFlipCues].some(text => /^↔↕ Max in [12]s$/.test(text))),
    ]);
    assert.ok(await checkLayout(host), "Both cues and the whole board fit at 1366×635");
    await waitForActionState(bo, pass, "spent");
    const passEvent = host.getByRole("status", { name: "Latest event" }).getByText("Team B used Pass the flip", { exact: true });
    await passEvent.waitFor();
    assert.equal(await passEvent.count(), 1);
    await teamB.getByText(/Flip passed · Bo in/).waitFor();
    await capture(host, "second-warning-laptop");
    await Promise.all([
      teamA.getByText("Max · reversed", { exact: true }).waitFor(),
      teamB.getByText("Bo · reversed", { exact: true }).waitFor(),
      phoneStatus(max).filter({ hasText: "All your directions are reversed." }).waitFor(),
      phoneStatus(bo).filter({ hasText: "All your directions are reversed." }).waitFor(),
    ]);
    assert.equal(await host.getByText(/flips in/).count(), 0);
  });
  await step("Reconnect the phone that received the passed flip without restoring its charge", async function reconnectACB() {
    await bo.reload();
    await bo.waitForFunction(() => window.roomModel.inputReady);
    await phoneStatus(bo).filter({ hasText: "All your directions are reversed." }).waitFor();
    await waitForActionState(bo, "Pass the flip", "spent");
    await waitForRoomSticks(host, neutral);
    await Promise.all([
      teamA.getByText(/Ada flips in/).waitFor(),
      teamB.getByText(/Bo flips in/).waitFor(),
    ]);
  });
  await step("Respawn after a wall crash and restore both Switcheroo calls on replay", async function replayACB() {
    try {
      // Bo still has the flip after passing it, so his down input agrees with Kim's up.
      await Promise.all([holdStick(bo, "down"), holdStick(kim, "up")]);
      await waitForWallRespawn(host, "b");
      await expectScore(host, 0, 0);
      await finishLengthRound(host, "a");
      await host.getByRole("heading", { name: "Team A wins round 1", exact: true }).waitFor();
      await expectScore(host, 1, 0);
    } finally {
      await Promise.all([bo.mouse.up(), kim.mouse.up()]);
    }
    await replay({ host, phones, expectScore, voteForMode, waitForRoomSticks },
      { mode: "Switcheroo", score: [1, 0], labels: ["Steady stick", "Pass the flip"] });
    await Promise.all([teamA, teamB].map(team => team.getByText("Normal steering", { exact: true }).waitFor()));
  });
  await step("Vote for Double Snake and check normal steering with the same match score", async function handoffACB() {
    try {
      await Promise.all([holdStick(ada, "up"), holdStick(max, "up")]);
      await waitForWallRespawn(host, "a");
      await expectScore(host, 1, 0);
      await finishLengthRound(host, "b");
      await host.getByRole("heading", { name: "Team B wins round 2", exact: true }).waitFor();
    } finally {
      await Promise.all([ada.mouse.up(), max.mouse.up()]);
    }
    await replay({ host, phones, expectScore, voteForMode, waitForRoomSticks }, {
      mode: "Double Snake", score: [1, 1], labels: ["Dash", "Shed", "Hold up"], round: 3, openTestBallot, draw: 0,
    });
    assert.equal(await host.evaluate(() => window.roomModel.liveRoundActions.modeId), "double-snake");
    for (const phone of phones) {
      assert.equal(await phone.getByRole("group", { name: "Actions", exact: true }).getByRole("button").count(), 3);
    }
    assert.equal(await teamA.count(), 0);
    await observeBoard(host);
    try {
      const before = await readBoard(host);
      await Promise.all([holdStick(ada, "right"), holdStick(max, "right")]);
      await waitForRoomSticks(host, ["right", "right", null, null]);
      await host.waitForFunction(x => window.readSwitcherooBoard().x > x, before.x);
    } finally {
      await Promise.all([ada.mouse.up(), max.mouse.up()]);
    }
  });
}
