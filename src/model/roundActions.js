// Model: the host records each press once and lets the active mode confirm team actions.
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

export function clearPendingRoundActions(state) {
  function clearSlotCB(slot) {
    return slot.pending.length ? { ...slot, pending: [] } : slot;
  }
  return { ...state, a: state.a.map(clearSlotCB), b: state.b.map(clearSlotCB) };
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

export function advanceRoundActions(state, { presses, seats, inputs, round, tick }) {
  const next = { ...state, seen: { ...state.seen }, denied: { ...state.denied } };
  const accepted = [];
  const usedSlots = {};
  for (const team of TEAMS) {
    const teamInputs = team === "a" ? inputs.slice(0, 2) : inputs.slice(2, 4);
    let usedSlot = false;
    next[team] = state[team].map(function resolveSlotCB(slot, index) {
      const { action } = slot;
      const pending = slot.pending.filter(function stillOpenCB(press) {
        const open = press.until >= tick && seats[team].includes(press.seatKey);
        if (!open) denyPress(next, index, press);
        return open;
      });
      for (const press of presses) {
        if (press.team !== team || press.actionId !== action.id || !matchesRound(state, press, seats)) continue;
        const seatKey = press.seatKey ?? press.seat;
        const key = seatKey + ":" + press.id;
        if (Object.hasOwn(next.seen, key)) continue;
        next.seen[key] = true;
        // A second tap from the same seat can't replace or extend its original request.
        if (!slot.charges || slot.nextTick > tick || pending.some(function sameSeatCB(other) { return other.seatKey === seatKey; })) {
          denyPress(next, index, press);
          continue;
        }
        pending.push({ id: press.id, seat: press.seat, seatKey, until: tick + (action.windowTicks ?? CALL_WINDOW_TICKS) - 1 });
      }

      const effect = !usedSlot && pending.length
        ? action.confirm?.({ team, round, inputs: teamInputs, roundInputs: inputs, seats: seats[team], presses: pending, tick })
        : null;
      if (!effect) return { ...slot, pending };

      usedSlot = true;
      usedSlots[team] = { index, pending };
      accepted.push({ ...effect, kind: action.id, actionId: action.id, team });
      return { ...slot, charges: slot.charges - 1, nextTick: tick + (action.cooldown ?? 0), pending: [] };
    });
  }
  if (contested(state, usedSlots, accepted)) return { state: cancelContest(state, next, usedSlots), accepted: [] };
  return { state: next, accepted };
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
    slots[index] = { ...state[team][index], pending: [] };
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
  const { id, label, icon, call, cooldown } = slot.action;
  const cooling = Boolean(slot.charges && slot.nextTick > tick);
  return {
    id, slot: index, label, icon, call,
    charges: slot.charges,
    state: !slot.charges ? "spent" : cooling ? "cooldown" : slot.pending.length ? "pending" : "ready",
    ...(cooling && { cooldownProgress: 1 - (slot.nextTick - tick) / cooldown }),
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
