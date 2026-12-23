// Browser helpers: use the phone controls and verify the host and phone action state.
const neutral = [null, null, null, null];

export function action(phone, label) {
  return phone.getByRole("button", { name: label, exact: true });
}

export function waitForActionState(phone, label, state) {
  return action(phone, label).and(phone.locator('[data-action-state="' + state + '"]')).waitFor();
}

export function waitForDenial(phone, label) {
  return action(phone, label).and(phone.locator('[data-refused="true"]')).waitFor();
}

export function waitForCounted(phone, label) {
  return action(phone, label).and(phone.locator('[data-look="counted"]')).waitFor();
}

// The vote on a phone. A playlist with one mode has its own heading.
export function modeBallot(phone) {
  return phone.getByRole("region", { name: /^(Pick a mode|Next up)$/ });
}

export async function callAction({ host, phones, holdStick, waitForRoomSticks }, {
  label, team = "a", sticks = neutral, callers = [0], pressFirst = false, state = "spent",
}) {
  const press = () => Promise.all(callers.map(index => action(phones[index], label).press("Enter")));
  try {
    if (pressFirst) await press();
    await Promise.all(sticks.map((direction, index) => direction && holdStick(phones[index], direction)));
    await waitForRoomSticks(host, sticks);
    if (!pressFirst) await press();
    await Promise.all([
      host.getByRole("status", { name: "Latest event" }).getByText("Team " + team.toUpperCase() + " used " + label, { exact: true }).waitFor(),
      ...callers.map(index => waitForActionState(phones[index], label, state)),
    ]);
  } finally {
    await Promise.all(phones.map(phone => phone.mouse.up()));
  }
  await waitForRoomSticks(host, neutral);
}

export async function pressReady(phones) {
  await Promise.all(phones.map(async function readyPhoneCB(phone) {
    const ready = phone.getByRole("button", { name: "I'm ready", exact: true });
    const ballot = modeBallot(phone);
    await ready.or(ballot).first().waitFor();
    if (await ready.isVisible()) await ready.click();
  }));
}

export async function replay({ host, phones, expectScore, voteForMode, waitForRoomSticks }, { mode, score, labels, round = 2, draw, openTestBallot }) {
  const priorRound = await host.evaluate(() => window.roomModel.liveMatch.activeRoundId);
  if (openTestBallot) await openTestBallot(host, phones, null, draw);
  else await pressReady(phones);
  await voteForMode(phones, mode);
  await host.getByText(new RegExp("^Round " + round + "( of \\d+)?$")).waitFor();
  await expectScore(host, ...score);
  await Promise.all(phones.flatMap(phone => labels.map(label => waitForActionState(phone, label, "ready"))));
  await waitForRoomSticks(host, neutral);
  const nextRound = await host.evaluate(() => window.roomModel.liveMatch.activeRoundId);
  if (nextRound === priorRound) throw new Error("Replay did not create a fresh round");
}
