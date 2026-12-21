// Model: confirm Hot Apple calls against shared steering and the planned movement.
import { directions } from "./doubleSnakeRules.js";
import { hotAppleMovement } from "./hotAppleRules.js";

function drivingTogether([first, second]) {
  return first === second && Object.hasOwn(directions, first);
}

function confirmSteadyGrip({ team, round, inputs }) {
  if (round.carrier !== team || !drivingTogether(inputs)) return null;
  // A risky grip still counts as a call. A crash drops the apple before the extra time counts.
  return { ...round[team].body[0], grip: true };
}

function confirmRattle({ team, round, inputs, roundInputs }) {
  const carrier = round.carrier;
  if (!carrier || carrier === team || !drivingTogether(inputs)) return null;
  // Neither action changes steering, so this is the same completed movement the round will score.
  const movement = hotAppleMovement(round, roundInputs);
  if (movement.crashed[team] || movement.crashed[carrier]) return null;
  const chaserHead = movement[team].snake.body[0];
  const carrierHead = movement[carrier].snake.body[0];
  const distance = Math.abs(chaserHead.x - carrierHead.x) + Math.abs(chaserHead.y - carrierHead.y);
  return distance === 1 ? { ...chaserHead, rattle: true } : null;
}
export const hotAppleActions = [
  {
    id: "hot-apple-steady-grip", label: "Steady grip", icon: "front_hand",
    call: "Move together while carrying", when: "when you have a clear cell ahead.", confirm: confirmSteadyGrip,
  },
  {
    id: "hot-apple-rattle", label: "Rattle", icon: "vibration",
    call: "Steer together past the carrier", when: "when you can finish next to them.", confirm: confirmRattle,
  },
];
