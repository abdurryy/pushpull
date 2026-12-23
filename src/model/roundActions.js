// Model: the host records each press once and lets the active mode confirm team actions.
import { TICK_MS } from "./doubleSnakeRules.js";
import { missedAction } from "./missedAction.js";

const TEAMS = ["a", "b"];
// About two seconds: time to press, tell your teammate and line up both sticks before the call runs out.
export const CALL_WINDOW_TICKS = 6;
const KEYBOARD_SEATS = [["a1", "a2"], ["b1", "b2"]];

function newSlot(action) {
  return { action, charges: action.charges ?? 1, nextTick: 0, pending: [] };
}

export function startRoundActions(id, mode) {
  const { actions = [] } = mode;
  return { id, modeId: mode.id, a: actions.map(newSlot), b: actions.map(newSlot), seen: {}, denied: {} };
}

export function clearPendingRoundActions(state, teams = TEAMS) {
  if (!teams.length) return state;
  function clearSlotCB(slot) {
    return slot.pending.length ? { ...slot, pending: [], expiringMiss: null } : slot;
  }
  return { ...state,
    a: teams.includes("a") ? state.a.map(clearSlotCB) : state.a,
    b: teams.includes("b") ? state.b.map(clearSlotCB) : state.b,
  };
}

export function keyboardTeamSeats() {
  return { a: KEYBOARD_SEATS[0], b: KEYBOARD_SEATS[1] };
}

function matchesRound(state, press, seats) {
  return press.roundId === state.id && press.modeId === state.modeId
    && TEAMS.includes(press.team) && seats[press.team].includes(press.seatKey ?? press.seat);
}

function denyPress(state, slot, press) {
  state.denied[press.seat] = { ...state.denied[press.seat], [slot]: press.id };
}

export function advanceRoundActions(state, { presses, seats, inputs, round, tick, tickMs = TICK_MS, livePresses = false, connectedSeats = seats }) {
  const next = { ...state, seen: { ...state.seen }, denied: { ...state.denied } };
  const accepted = [];
  const missed = [];
  const usedSlots = {};
  const expiring = [];
  // Who tapped an ability that landed or ran out, as { seatKey, landed }, for each player's own points (#680).
  const taps = [];
  for (const team of TEAMS) {
    const teamInputs = team === "a" ? inputs.slice(0, 2) : inputs.slice(2, 4);
    const waiting = round[team].waitingForSpawn;
    const bothConnected = connectedSeats[team].length === 2;
    let usedSlot = false;
    next[team] = state[team].map(function resolveSlotCB(slot, index) {
      const { action } = slot;
      const present = slot.pending.filter(function stillPresentCB(press) {
        return seats[team].includes(press.seatKey) && (!livePresses || presses.some(function stillSentCB(current) {
          return current.actionId === action.id && matchesRound(state, current, seats)
            && (current.seatKey ?? current.seat) === press.seatKey;
        }));
      });
      const pending = present.filter(press => press.until >= tick);
      const expired = present.filter(press => press.until < tick);
      for (const press of expired) {
        denyPress(next, index, press);
        if (!press.contended && bothConnected) taps.push({ seatKey: press.seatKey, landed: false });
      }
      // A late second tap keeps its own window. A tap after both windows close cannot extend the attempt.
      const candidate = !pending.length && expired.some(press => !press.contended);
      for (const press of presses) {
        if (press.team !== team || press.actionId !== action.id || !matchesRound(state, press, seats)) continue;
        const seatKey = press.seatKey ?? press.seat;
        const key = seatKey + ":" + press.id;
        if (Object.hasOwn(next.seen, key)) continue;
        next.seen[key] = true;
        if (waiting || candidate || !slot.charges || slot.nextTick > tick || pending.some(other => other.seatKey === seatKey)) {
          denyPress(next, index, press);
          continue;
        }
        pending.push({ id: press.id, seat: press.seat, seatKey, until: tick + (action.windowTicks ?? CALL_WINDOW_TICKS) - 1 });
      }

      const context = { team, round, inputs: teamInputs, roundInputs: inputs, seats: seats[team], presses: pending, tick };
      const effect = !waiting && !usedSlot && pending.length ? action.confirm?.(context) : null;
      if (!effect) {
        if (candidate) {
          const event = slot.expiringMiss ?? missedAction(action, { ...context, presses: expired });
          expiring.push({ team, index, event });
        }
        // Capture the board and inputs before movement, on the last tick the ability could have landed.
        const expiringMiss = bothConnected && pending.length && pending.every(press => press.until === tick)
          ? missedAction(action, context) : null;
        return { ...slot, expiringMiss, pending: bothConnected ? pending : pending.map(press => ({ ...press, contended: true })) };
      }
      usedSlot = true;
      usedSlots[team] = { index, pending };
      for (const press of pending) taps.push({ seatKey: press.seatKey, landed: true });
      accepted.push({ ...effect, kind: action.id, actionId: action.id, team });
      return { ...slot, charges: slot.charges - 1, nextTick: tick + (action.cooldown ?? 0),
        cooldownTicks: action.cooldown, missReason: null, expiringMiss: null, pending: [] };
    });
    if (usedSlot) {
      // A call that lost the team's last eligible tick to another slot cannot be penalised.
      next[team] = next[team].map(slot => ({ ...slot, pending: slot.pending.map(press =>
        press.until === tick ? { ...press, contended: true } : press) }));
    }
  }

  for (const { team, index, event } of expiring) {
    if (!event || usedSlots[team] || connectedSeats[team].length !== 2) continue;
    const cooldownTicks = Math.ceil(1000 / tickMs);
    next[team][index] = { ...next[team][index], nextTick: tick + cooldownTicks, cooldownTicks, missReason: event.reason };
    missed.push(event);
  }

  if (contested(state, usedSlots, accepted)) {
    const clashes = accepted.map(effect => ({ ...effect, kind: "action-clash", reason: "clash" }));
    // Both teams get their charge back, so a clash is neither landed nor wasted.
    return { state: cancelContest(state, next, usedSlots), accepted: [], missed: [...missed, ...clashes],
      taps: taps.filter(tap => !tap.landed) };
  }
  return { state: next, accepted, missed, taps };
}

// True when both teams used the same action this tick and the action says the two calls clash,
// like two teams reeling the same apple (#83). Actions without a contests check never clash.
function contested(state, usedSlots, accepted) {
  if (accepted.length !== 2 || accepted[0].actionId !== accepted[1].actionId) return false;
  const { action } = state.a[usedSlots.a.index];
  return Boolean(action.contests?.(accepted[0], accepted[1]));
}

// Neither clashing call goes through: both slots get their charge back and the requests close.
function cancelContest(state, next, usedSlots) {
  const cancelled = { ...next };
  for (const team of TEAMS) {
    const { index, pending } = usedSlots[team];
    const slots = next[team].slice();
    for (const press of pending) denyPress(cancelled, index, press);
    slots[index] = { ...state[team][index], pending: [], expiringMiss: null };
    cancelled[team] = slots;
  }
  return cancelled;
}

export function grantRoundActions(state, grants = []) {
  let next = state;
  for (const { team, slot, replacement } of grants) {
    const previous = next[team]?.[slot];
    if (!previous || previous.charges) continue;
    const slots = next[team].slice();
    slots[slot] = { ...newSlot(replacement ?? previous.action), charges: 1 };
    next = { ...next, [team]: slots };
  }
  return next;
}

function publicSlot(slot, tick, index) {
  const { id, label, icon, call } = slot.action;
  const cooling = Boolean(slot.charges && slot.nextTick > tick);
  return {
    id, slot: index, label, icon, call,
    charges: slot.charges,
    state: !slot.charges ? "spent" : cooling ? "cooldown" : slot.pending.length ? "pending" : "ready",
    ...(cooling && { cooldownProgress: 1 - (slot.nextTick - tick) / slot.cooldownTicks }),
    ...(cooling && slot.missReason && { missReason: slot.missReason }),
  };
}

export function roundActionSnapshot(state, tick, events) {
  const recent = {};
  for (const event of events) {
    if (event.actionId) recent[event.id] = event;
  }
  return {
    id: state.id,
    modeId: state.modeId,
    a: state.a.map(function slotACB(slot, index) { return publicSlot(slot, tick, index); }),
    b: state.b.map(function slotBCB(slot, index) { return publicSlot(slot, tick, index); }),
    events: recent,
    denied: state.denied,
  };
}
