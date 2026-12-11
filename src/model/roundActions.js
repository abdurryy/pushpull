// Model: the host records each press once and lets the active mode confirm team actions.
const TEAMS = ["a", "b"];
const KEYBOARD_SEATS = [["a1", "a2"], ["b1", "b2"]];

function newSlot(action) {
  return { action, charges: action.charges ?? 1, nextTick: 0, pending: [] };
}

export function startRoundActions(id, mode) {
  const { actions = [] } = mode;
  return { id, modeId: mode.id, a: actions.map(newSlot), b: actions.map(newSlot), seen: {} };
}

export function keyboardTeamSeats() {
  return { a: KEYBOARD_SEATS[0], b: KEYBOARD_SEATS[1] };
}

function matchesRound(state, press, seats) {
  return press.roundId === state.id && press.modeId === state.modeId
    && TEAMS.includes(press.team) && seats[press.team].includes(press.seatKey ?? press.seat);
}

export function advanceRoundActions(state, { presses, seats, inputs, round, tick }) {
  const next = { ...state, seen: { ...state.seen } };
  const accepted = [];
  for (const team of TEAMS) {
    const teamInputs = team === "a" ? inputs.slice(0, 2) : inputs.slice(2, 4);
    let usedSlot = false;
    next[team] = state[team].map(function resolveSlotCB(slot) {
      const { action } = slot;
      let pending = slot.pending.filter(function stillOpenCB(press) {
        return press.until >= tick && seats[team].includes(press.seatKey);
      });
      for (const press of presses) {
        if (press.team !== team || press.actionId !== action.id || !matchesRound(state, press, seats)) continue;
        const seatKey = press.seatKey ?? press.seat;
        const key = seatKey + ":" + press.id;
        if (Object.hasOwn(next.seen, key)) continue;
        next.seen[key] = true;
        if (!slot.charges || slot.nextTick > tick) continue;
        // A second tap from the same seat can't replace or extend its original request.
        if (pending.some(function sameSeatCB(other) { return other.seatKey === seatKey; })) continue;
        pending.push({ seat: press.seat, seatKey, until: tick + (action.windowTicks ?? 2) - 1 });
      }

      const effect = !usedSlot && pending.length
        ? action.confirm?.({ team, round, inputs: teamInputs, seats: seats[team], presses: pending, tick })
        : null;
      if (!effect) return { ...slot, pending };

      usedSlot = true;
      accepted.push({ ...effect, kind: action.id, actionId: action.id, team });
      return { ...slot, charges: slot.charges - 1, nextTick: tick + (action.cooldown ?? 0), pending: [] };
    });
  }
  return { state: next, accepted };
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
  return {
    id, slot: index, label, icon, call,
    charges: slot.charges,
    state: !slot.charges ? "spent" : slot.nextTick > tick ? "cooldown" : slot.pending.length ? "pending" : "ready",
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
  };
}
