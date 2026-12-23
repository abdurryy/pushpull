// Browser QA: compare each rendered pupil to the direction the host receives.
import assert from "node:assert/strict";

export function expectPupils(phone, direction) {
  const displacement = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  return phone.waitForFunction(([expectedX, expectedY]) => {
    const pupils = [...document.querySelectorAll(".controller-pupil")];
    return pupils.length === 2 && pupils.every(pupil => {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(pupil).transform);
      const enough = pupil.getBoundingClientRect().width * 0.25;
      const matches = (actual, expected) => expected ? actual * expected >= enough : Math.abs(actual) < 1;
      return matches(matrix.m41, expectedX) && matches(matrix.m42, expectedY);
    });
  }, displacement[direction]);
}

export async function checkControllerHead(host, phone, { holdStick, waitForRoomSticks, capture }) {
  for (const direction of ["up", "down", "left", "right"]) {
    try {
      await holdStick(phone, direction);
      await waitForRoomSticks(host, [direction, null, null, null]);
      await expectPupils(phone, direction);
      await capture(phone, "controller-head-" + direction);
    } finally {
      await phone.mouse.up();
    }
    await waitForRoomSticks(host, [null, null, null, null]);
  }

  // A touch in the corners beside the actions still steers from where it landed. Only the drawing is held back.
  await phone.setViewportSize({ width: 667, height: 375 });
  await phone.emulateMedia({ reducedMotion: "reduce" });
  const stick = phone.getByRole("group", { name: "Joystick: idle" });
  const { x, y, width, height } = await stick.boundingBox();
  const session = await phone.context().newCDPSession(phone);
  try {
    for (const startY of [y + 6, y + height - 6]) {
      const start = { id: 1, x: x + width - 6, y: startY };
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
      await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...start, x: start.x - 40 }] });
      await waitForRoomSticks(host, ["left", null, null, null]);
      await expectPupils(phone, "left");
      const drawingFits = await phone.locator(".controller-head").evaluate(head => {
        const frame = head.getBoundingClientRect();
        const base = head.querySelector(".controller-stick-base").getBoundingClientRect();
        const eyes = head.querySelector(".controller-eyes").getBoundingClientRect();
        return base.left >= frame.left && base.top >= frame.top && base.bottom <= frame.bottom
          && base.right <= eyes.left && document.documentElement.scrollWidth <= innerWidth;
      });
      assert.ok(drawingFits, "The drawn stick stays inside the head and clear of the eyes near the edge");
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await waitForRoomSticks(host, [null, null, null, null]);
    }
    assert.equal(await phone.locator(".controller-pupil").first().evaluate(
      pupil => getComputedStyle(pupil).transitionProperty), "none");
    await capture(phone, "controller-head-compact-reduced-motion");
  } finally {
    await session.detach();
    await phone.emulateMedia({ reducedMotion: "no-preference" });
    await phone.setViewportSize({ width: 844, height: 390 });
  }
  await waitForRoomSticks(host, [null, null, null, null]);
}
