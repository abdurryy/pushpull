// Game model: confirms Switcheroo's two calls using the shared team-action window.
import {
  FLIP_INTERVAL_TICKS, FLIP_WARNING_TICKS, isSwitcherooDirection, PASS_THE_FLIP, STEADY_STICK, switcherooPhase,
} from "./switcherooRules.js";

// A call lasts as long as the warning, so two taps anywhere inside it count together.
const WINDOW_TICKS = FLIP_WARNING_TICKS;

function pressedDuring(press, firstTick) {
  // The shared action state keeps the last valid tick, so recover when the call started.
  return press.until - WINDOW_TICKS + 1 >= firstTick;
}

function confirmSteadyStick({ round, team, inputs, presses, tick }) {
  const { activeSeat } = switcherooPhase(round, team, tick);
  const [first, second] = inputs;
  const phaseStart = tick - tick % FLIP_INTERVAL_TICKS;
  if (activeSeat === null || round[team].frozenTicks || !isSwitcherooDirection(first) || first !== second) return null;
  if (!presses.some(press => pressedDuring(press, phaseStart))) return null;
  return { ...round[team].body[0], direction: first };
}

function confirmPassTheFlip({ round, team, seats, presses, tick }) {
  const { switchAtTick } = switcherooPhase(round, team, tick);
  if (switchAtTick === null || seats.length !== 2) return null;
  const warningStart = switchAtTick - FLIP_WARNING_TICKS;
  const bothTapped = seats.every(seat => presses.some(press => press.seatKey === seat && pressedDuring(press, warningStart)));
  return bothTapped ? { ...round[team].body[0], switchAtTick } : null;
}

export const switcherooActions = [
  {
    id: STEADY_STICK, label: "Steady stick", icon: "sync_alt",
    call: "Both push the same direction while steering is flipped",
    when: "while one player is flipped.", windowTicks: WINDOW_TICKS, confirm: confirmSteadyStick,
  },
  {
    id: PASS_THE_FLIP, label: "Pass the flip", icon: "swap_horiz",
    call: "Both tap during the warning to swap who gets flipped next",
    when: "before the warned flip takes effect.", windowTicks: WINDOW_TICKS, confirm: confirmPassTheFlip,
  },
];
