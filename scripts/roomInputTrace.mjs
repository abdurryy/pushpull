// Browser test fixture: observe TV receipt and record exactly what the round rules step receives.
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
    ticks.push({ tick: options.tick, inputs: [...options.inputs], time: timestamp() });
    return step(round, options);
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
      if (!tick) return null;
      return {
        receivedMs: Math.round(receipt.time - pressedAt),
        appliedMs: Math.round(tick.time - receipt.time),
        tick: tick.tick,
      };
    },
    stop() {
      stopReceipt();
      mode.step = step;
    },
  };
}
