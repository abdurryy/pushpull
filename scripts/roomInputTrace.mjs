// Browser test fixture: time a phone press from TV receipt through the round tick to the first painted frame.
import { reaction } from "mobx";
import { DOUBLE_SNAKE, getRoundMode } from "../src/model/roundModes.js";

export function watchRoomInput(room) {
  const receipts = [];
  const ticks = [];
  const mode = getRoundMode(DOUBLE_SNAKE);
  const step = mode.step;

  function timestamp() {
    return performance.timeOrigin + performance.now();
  }

  const stopReceipt = reaction(
    function readSteeringACB() { return room.steering.slice(); },
    function recordReceiptACB(inputs, previous) {
      const time = timestamp();
      inputs.forEach(function recordChangedCB(direction, seat) {
        if (previous[seat] !== direction) receipts.push({ seat, direction, time });
      });
    },
  );

  mode.step = function traceStepACB(round, options) {
    const time = timestamp();
    const next = step(round, options);
    const before = round.a.body[0];
    const after = next.a.body[0];
    const teamAMoved = before.x !== after.x || before.y !== after.y;
    const entry = { tick: options.tick, inputs: [...options.inputs], time, teamAMoved, paintedAt: null };
    ticks.push(entry);
    // The game board draws on every animation frame, so the next frame is the first one that can show this tick.
    // Animation frame callbacks run before the browser paints, so record the time in a task queued after that frame.
    requestAnimationFrame(function waitForPaintACB() {
      setTimeout(function recordPaintACB() { entry.paintedAt = timestamp(); }, 0);
    });
    return next;
  };

  return {
    sample(seat, direction, pressedAt) {
      const receipt = receipts.find(function matchingReceiptCB(entry) {
        return entry.seat === seat && entry.direction === direction && entry.time >= pressedAt;
      });
      if (!receipt) return null;
      const tick = ticks.find(function matchingTickCB(entry) {
        return entry.time >= receipt.time && entry.inputs[seat] === direction;
      });
      if (!tick?.paintedAt) return null;
      return {
        receivedMs: Math.round(receipt.time - pressedAt),
        appliedMs: Math.round(tick.time - receipt.time),
        paintedMs: Math.round(tick.paintedAt - tick.time),
        visibleMs: Math.round(tick.paintedAt - pressedAt),
        tick: tick.tick,
      };
    },
    tickAfter(previousTick, expected) {
      return ticks.find(function matchingTickCB(entry) {
        return entry.tick > previousTick && entry.inputs.every(function sameDirectionCB(direction, seat) {
          return direction === expected[seat];
        });
      });
    },
    latestTick() {
      return ticks.at(-1)?.tick ?? 0;
    },
    ticksSince(previousTick) {
      return ticks.filter(function laterTickCB(entry) { return entry.tick > previousTick; });
    },
    stop() {
      stopReceipt();
      mode.step = step;
    },
  };
}
