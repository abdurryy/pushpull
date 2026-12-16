// Browser regression: the room TV and phones agree about when and whose steering flips.
import assert from "node:assert/strict";
import { action, callAction, replay, waitForDenial } from "./actionChecks.mjs";

function observeBoard(host) {
  return host.evaluate(async function observeBoardACB() {
    const { demoModel } = await import("/src/model/DemoModel.js");
    window.readSwitcherooBoard = function readBoardACB() {
      const { x, y } = demoModel.round.a.body[0];
      return { tick: demoModel.ticks, x, y };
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
    const cues = Array.from(document.querySelectorAll(".tv-game-flip"));
    return cues.length === 2 && cues.every(function fitsCB(cue) {
      const area = cue.getBoundingClientRect();
      return area.left >= 0 && area.right <= innerWidth && area.bottom <= board.top
        && cue.scrollWidth <= cue.clientWidth;
    }) && board.bottom <= innerHeight && document.documentElement.scrollHeight <= innerHeight;
  });
}

export async function playSwitcheroo({ host, phones, step, holdStick, waitForRoomSticks, startRound, capture, expectScore, voteForMode }) {
  const [ada, max, bo, kim] = phones;
  const teamA = host.getByRole("group", { name: "Team A Switcheroo" });
  const teamB = host.getByRole("group", { name: "Team B Switcheroo" });
  const phoneStatus = phone => phone.locator(".controller-room-status");
  const neutral = [null, null, null, null];

  await step("Compare the TV countdown and all four phones before the first flip", async function firstWarningACB() {
    await startRound();
    await observeBoard(host);
    await action(ada, "Steady stick").press("Enter");
    await waitForDenial(ada, "Steady stick");
    await Promise.all([teamA, teamB].map(team => team.getByText("Normal steering", { exact: true }).waitFor()));
    const next = [ada, bo].map(phone => phoneStatus(phone).filter({ hasText: "Your stick flips next." }));
    const partnerNext = [max, kim].map(phone => phoneStatus(phone).filter({ hasText: "Your teammate’s stick flips next." }));
    await Promise.all([
      teamA.getByText(/Ada flips in 2s/).waitFor(),
      teamB.getByText(/Bo flips in 2s/).waitFor(),
      ...[...next, ...partnerNext].map(status => status.waitFor()),
    ]);
    assert.ok(await checkLayout(host), "Both cues fit above the board at 1920×1080");
    await capture(host, "first-warning-tv");
    await teamA.getByText(/Ada flips in 1s/).waitFor();
    await Promise.all([
      teamA.getByText("Ada reversed ↔", { exact: true }).waitFor(),
      teamB.getByText("Bo reversed ↔", { exact: true }).waitFor(),
      phoneStatus(ada).filter({ hasText: "Your left and right are swapped." }).waitFor(),
      phoneStatus(bo).filter({ hasText: "Your left and right are swapped." }).waitFor(),
    ]);
    assert.equal(await teamA.getByText(/flips in/).count(), 0);
    await capture(host, "first-active-tv");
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

  await step("Check the next player and the laptop layout with reduced motion", async function secondWarningACB() {
    await host.setViewportSize({ width: 1366, height: 635 });
    await host.emulateMedia({ reducedMotion: "reduce" });
    await Promise.all([
      teamA.getByText(/Max flips in [12]s/).waitFor(),
      teamB.getByText(/Kim flips in [12]s/).waitFor(),
      phoneStatus(max).filter({ hasText: "Your stick flips next." }).waitFor(),
      phoneStatus(kim).filter({ hasText: "Your stick flips next." }).waitFor(),
    ]);
    assert.ok(await teamA.getByText("Ada reversed ↔", { exact: true }).isVisible());
    assert.ok(await teamB.getByText("Bo reversed ↔", { exact: true }).isVisible());
    assert.ok(await checkLayout(host), "The current and upcoming players fit above the board at 1366×635");
    await callAction({ host, phones, holdStick, waitForRoomSticks }, {
      label: "Pass the flip", team: "b", callers: [2, 3],
    });
    await teamB.getByText(/Bo flips in/).waitFor();
    await capture(host, "second-warning-laptop");
    await Promise.all([
      teamA.getByText("Max reversed ↔", { exact: true }).waitFor(),
      teamB.getByText("Bo reversed ↔", { exact: true }).waitFor(),
      phoneStatus(max).filter({ hasText: "Your left and right are swapped." }).waitFor(),
      phoneStatus(bo).filter({ hasText: "Your left and right are swapped." }).waitFor(),
    ]);
    assert.equal(await host.getByText(/flips in/).count(), 0);
  });
  await step("Score a wall win and restore both Switcheroo calls on replay", async function replayACB() {
    try {
      await Promise.all([holdStick(bo, "up"), holdStick(kim, "up")]);
      await host.getByRole("heading", { name: "Team A wins round 1", exact: true }).waitFor();
      await expectScore(host, 1, 0);
    } finally {
      await Promise.all([bo.mouse.up(), kim.mouse.up()]);
    }
    await replay({ host, phones, expectScore, voteForMode, waitForRoomSticks },
      { mode: "Switcheroo", score: [1, 0], labels: ["Steady stick", "Pass the flip"] });
    await Promise.all([teamA, teamB].map(team => team.getByText("Normal steering", { exact: true }).waitFor()));
  });

}
