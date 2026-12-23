// Persistence: reads a room and writes only the current player's Firebase records.
import { get, onDisconnect, onValue, ref, remove, runTransaction, serverTimestamp, set, update } from "firebase/database";

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const DAY_MS = 24 * 60 * 60 * 1000;
const SEATS = ["s1", "s2", "s3", "s4"];
// The room this browser tab hosts. sessionStorage survives a reload of the tab but not closing it.
const HOST_ROOM_KEY = "pushpull.hostRoom";
const PLAYER_ROOM_KEY = "pushpull.playerRoom";

// The browser's sessionStorage, or null where there is none (Node tests, private modes that block it).
function browserSessionStorage() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

export function normalizeRoomCode(code) {
  return String(code).trim().toUpperCase();
}

export function validRoomCode(code) {
  return code.length === 4 && [...code].every(function isAllowedCB(char) {
    return CODE_CHARS.includes(char);
  });
}

export function playerRoomStatus(room, uid, now) {
  if (!room?.meta) return "closed";
  if (room.meta.expiresAt <= now) return "expired";
  const seat = room.players?.[uid]?.seat;
  return SEATS.includes(seat) && room.seats?.[seat] === uid ? "open" : "removed";
}

export function activeRoomTest(room, now = Date.now()) {
  const test = room?.testRun;
  if (!test?.live?.[test.id] || test.expiresAt <= now || test.phase === "passed" || test.phase === "failed") return null;
  return test;
}

function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, function toCharacterCB(byte) {
    return CODE_CHARS[byte % CODE_CHARS.length];
  }).join("");
}

export function makeRoomSync(database, storage = browserSessionStorage()) {
  function roomRef(code, suffix = "") {
    if (!database) throw new Error("Room sync is not configured.");
    return ref(database, "rooms/" + code + suffix);
  }

  function serverOffset() {
    // Connection metadata is supplied by the SDK's listener, not the REST data endpoint.
    return new Promise(function readOffsetACB(resolve) {
      onValue(ref(database, ".info/serverTimeOffset"), function offsetACB(snapshot) {
        resolve(snapshot.val() || 0);
      }, { onlyOnce: true });
    });
  }

  // A player who already has a seat keeps their entry, so their current snake is written on its own (#700).
  // Without a snake nothing is written.
  async function saveSnake(code, uid, snake) {
    if (typeof snake === "string") await set(roomRef(code, "/players/" + uid + "/snake"), snake);
  }

  return {
    available: Boolean(database),
    saveSnake,
    async createRoom(hostUid) {
      const offset = await serverOffset();
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const code = randomCode();
        const metadata = roomRef(code, "/meta");
        if ((await get(metadata)).exists()) continue;
        try {
          const result = await runTransaction(metadata, function reserveACB(existing) {
            if (existing !== null) return;
            return { hostUid, expiresAt: Date.now() + offset + DAY_MS - 5000 };
          }, { applyLocally: false });
          if (result.committed) return code;
        } catch (error) {
          if (!(await get(metadata)).exists()) throw error;
        }
      }
      throw new Error("Couldn't reserve a room code. Try again.");
    },

    async joinRoom(code, user) {
      const snapshot = await get(roomRef(code, "/meta"));
      const meta = snapshot.val();
      if (!meta) throw new Error("No room with code " + code + ".");
      const offset = await serverOffset();
      if (meta.expiresAt <= Date.now() + offset) throw new Error("That room has expired.");
      const room = roomRef(code);
      const name = user.name?.trim().slice(0, 80) || "Player";
      const player = { name, side: "center" };
      // The player's own snake as text (#678), so the TV can draw their face. Without one they join as before.
      if (typeof user.snake === "string") player.snake = user.snake;
      for (const seat of SEATS) {
        const current = (await get(room)).val();
        if (current?.players?.[user.uid]) {
          await saveSnake(code, user.uid, user.snake);
          return code;
        }
        if (activeRoomTest(current, Date.now() + offset)) throw new Error("The host is testing this room. Try again when the test ends.");
        if (current?.seats?.[seat]) continue;
        try {
          // Commit the seat and the player together. The rules reject an occupied seat.
          await update(room, {
            ["seats/" + seat]: user.uid,
            ["players/" + user.uid]: { ...player, seat },
          });
          return code;
        } catch (error) {
          const latest = (await get(room)).val();
          if (latest?.players?.[user.uid]) {
            // Another tab took the seat first: it may have had an older snake.
            await saveSnake(code, user.uid, user.snake);
            return code;
          }
          if (activeRoomTest(latest, Date.now() + offset)) throw new Error("The host is testing this room. Try again when the test ends.");
          if (!latest?.seats?.[seat]) throw error;
        }
      }
      throw new Error("This room is full.");
    },

    // After a reload: is the remembered room still there, unexpired and opened by this account?
    // Answers "open", "closed", "expired" or "otherHost". A failed read (offline) throws instead.
    async checkHostRoom(code, uid) {
      const meta = (await get(roomRef(code, "/meta"))).val();
      if (!meta) return "closed";
      if (meta.hostUid !== uid) return "otherHost";
      const offset = await serverOffset();
      if (meta.expiresAt <= Date.now() + offset) return "expired";
      return "open";
    },

    async checkPlayerRoom(code, uid) {
      const offset = await serverOffset();
      const snapshot = await get(roomRef(code));
      return playerRoomStatus(snapshot.val(), uid, Date.now() + offset);
    },

    // { uid, code, progress } for the room this tab hosts, or null.
    savedHostRoom() {
      try {
        return JSON.parse(storage?.getItem(HOST_ROOM_KEY) ?? "null");
      } catch {
        return null;
      }
    },

    saveHostRoom(entry) {
      try {
        storage?.setItem(HOST_ROOM_KEY, JSON.stringify(entry));
      } catch {
        // A full or blocked storage only means a reload can't reopen the room. The room itself keeps working.
      }
    },

    forgetHostRoom() {
      storage?.removeItem(HOST_ROOM_KEY);
    },

    savedPlayerRoom() {
      try {
        return JSON.parse(storage?.getItem(PLAYER_ROOM_KEY) ?? "null");
      } catch {
        return null;
      }
    },

    savePlayerRoom(uid, code) {
      try {
        storage?.setItem(PLAYER_ROOM_KEY, JSON.stringify({ uid, code }));
      } catch {
        // A tab that cannot use storage can still play.
      }
    },

    forgetPlayerRoom() {
      try {
        storage?.removeItem(PLAYER_ROOM_KEY);
      } catch {
        // Storage can be disabled by the browser.
      }
    },

    watchRoom(code, receive, fail) {
      return onValue(roomRef(code), function roomChangedACB(snapshot) {
        const data = snapshot.val();
        receive(data?.meta ? { code, ...data } : null);
      }, fail);
    },

    serverOffset,

    watchServerOffset(receive) {
      if (!database) return function unsubscribeACB() {};
      return onValue(ref(database, ".info/serverTimeOffset"), function serverTimeACB(snapshot) {
        receive(snapshot.val() || 0);
      });
    },

    async updateMatch(code, change) {
      const result = await runTransaction(roomRef(code, "/match"), change, { applyLocally: false });
      return result.committed;
    },

    setPracticeHostEpoch(code, epoch) {
      return set(roomRef(code, "/practiceHostEpoch"), epoch);
    },

    // The host's chosen match length, so the phones can show it. The rules let only the host write it.
    setMatchFormat(code, bestOf, locked) {
      return set(roomRef(code, "/matchFormat"), { bestOf, locked });
    },

    async castVote(code, roundId, uid, choice) {
      const ballot = roomRef(code, "/ballots/" + roundId + "/" + uid);
      await set(ballot, { choice });
      return true;
    },

    // A player's answer to "Play again?" (#308). The rules accept it only while the finished match is on the podium.
    setRematchChoice(code, roundId, uid, choice) {
      return set(roomRef(code, "/rematchChoices/" + roundId + "/" + uid), { choice });
    },

    async readBallots(code, roundId) {
      const snapshot = await get(roomRef(code, "/ballots/" + roundId));
      return snapshot.val() ?? {};
    },

    async startTestRun(code, uid) {
      const tester = await get(ref(database, "roomTesters/" + uid));
      if (tester.val() !== true) throw new Error("This account does not have room test access.");
      const room = (await get(roomRef(code))).val();
      if (!room?.meta) throw new Error("No room with that code. Check the TV and try again.");
      if (room.meta.hostUid !== uid) throw new Error("Use the same account that opened the TV room.");
      const offset = await serverOffset();
      const now = Date.now() + offset;
      if (room.meta.expiresAt <= now || room.hostOnline !== true) throw new Error("Open an active room on the TV first.");
      if (room.players || room.seats) throw new Error("Use an empty TV room for this test.");
      if (activeRoomTest(room, now)) throw new Error("A test is already running in this room.");

      const id = crypto.randomUUID();
      const expiresAt = now + 115_000;
      // A run-specific path lets a late disconnect from an old tab leave a newer run alone.
      const disconnect = onDisconnect(roomRef(code, "/testRun/live/" + id));
      await disconnect.remove();
      try {
        await set(roomRef(code, "/testRun"), { id, expiresAt, phase: "ready", live: { [id]: true } });
      } catch (error) {
        await disconnect.cancel();
        throw error;
      }
      return { code, id, expiresAt: expiresAt - offset };
    },

    async setTestPhase(code, id, phase) {
      const result = await runTransaction(roomRef(code, "/testRun"), function setPhaseACB(test) {
        if (test?.id !== id || !test.live?.[id] || test.phase === "passed" || test.phase === "failed") return;
        return { ...test, phase };
      }, { applyLocally: false });
      return result.committed;
    },

    async stopTestRun(code, id) {
      await remove(roomRef(code, "/testRun/live/" + id));
    },

    watchConnection(receive) {
      if (!database) return function unsubscribeACB() {};
      return onValue(ref(database, ".info/connected"), function connectionChangedACB(snapshot) {
        receive(snapshot.val() === true);
      });
    },

    async trackHostConnection(code) {
      const presence = roomRef(code, "/hostOnline");
      await onDisconnect(presence).set(false);
      // Publish the new input epoch with presence so a queued write from before the outage cannot steer.
      const epoch = crypto.randomUUID();
      try {
        await update(roomRef(code), { hostOnline: true, hostInputEpoch: epoch });
        // Keep the ballot or between-round wait across a TV reconnect. Phones must send fresh input.
        const match = (await get(roomRef(code, "/match"))).val();
        const round = match?.rounds?.[match.activeRoundId];
        const openBallot = ["voting", "resolving"].includes(match?.phase);
        const waitingForReady = match?.phase === "results" && Boolean(round?.awaitingReady || round?.readyClosesAt);
        // A finished match stays on screen the same way, so its phones can still choose what happens next (#640).
        const finished = match?.phase === "results" && Boolean(round?.matchComplete);
        if (openBallot || waitingForReady || finished) {
          await runTransaction(roomRef(code, "/match/hostInputEpoch"), function resumeVoteACB(previous) {
            if (previous === match.hostInputEpoch) return epoch;
          }, { applyLocally: false });
        }
      } catch (error) {
        if (error.message !== "permission_denied" && error.code !== "PERMISSION_DENIED") throw error;
        throw new Error("Could not confirm the TV connection. Check the Firebase room rules and reopen the room.", { cause: error });
      }
    },

    closeRoom(code) {
      return remove(roomRef(code));
    },

    async setSide(code, uid, side) {
      try {
        // Wait for the server's capacity check before showing the new side locally.
        await runTransaction(roomRef(code, "/players/" + uid + "/side"), function selectSideACB() {
          return side;
        }, { applyLocally: false });
      } catch (error) {
        if (error.message !== "permission_denied") throw error;
        const players = side === "center" ? null : (await get(roomRef(code, "/players"))).val();
        const teammates = Object.entries(players || {}).filter(function sameSideCB([id, player]) {
          return id !== uid && player.side === side;
        });
        if (teammates.length >= 2) throw new Error("Team " + side.toUpperCase() + " is full. Pick another side.");
        throw new Error("Could not pick that side. Try again.");
      }
    },

    // Stick and button writes leave the TV's epoch alone. Only openInput writes it, so a write
    // replayed after the server removed this record has no epoch and the TV ignores it.
    setStick(code, uid, stick, stickRoundId = null) {
      return update(roomRef(code, "/inputs/" + uid), { stick, stickRoundId });
    },

    // Sent repeatedly while a direction is held, so the TV can tell a held stick from a phone that went silent.
    keepStickHeld(code, uid) {
      return update(roomRef(code, "/inputs/" + uid), { heldAt: serverTimestamp() });
    },

    // Readiness lives with this connection, so the existing disconnect handler removes it with steering.
    setReady(code, uid, readyRoundId) {
      return update(roomRef(code, "/inputs/" + uid), { readyRoundId });
    },

    sendButton(code, uid, button, stick) {
      return update(roomRef(code, "/inputs/" + uid), { button, stick, buttonAt: serverTimestamp() });
    },

    sendRoundAction(code, uid, press) {
      const changes = { ["actionPresses/" + press.actionId]: press };
      // Existing Double Snake controllers and room checks still read the old button fields.
      if (press.modeId === "double-snake") {
        changes.button = press.actionId;
        changes.buttonAt = serverTimestamp();
      }
      return update(roomRef(code, "/inputs/" + uid), changes);
    },

    setRoundActions(code, snapshot) {
      return set(roomRef(code, "/roundActions"), snapshot);
    },

    setRoundResult(code, roundId, result) {
      return set(roomRef(code, "/roundResults/" + roundId), { ...result, finishedAt: serverTimestamp() });
    },

    trackInputDisconnect(code, uid) {
      return onDisconnect(roomRef(code, "/inputs/" + uid)).remove();
    },

    // Reset all input, including action requests. A restoring phone first writes idle without an
    // epoch so any queued input from the old page is ignored until the TV's connection is known.
    openInput(code, uid, hostInputEpoch) {
      const input = { stick: "idle" };
      if (hostInputEpoch) input.hostInputEpoch = hostInputEpoch;
      return set(roomRef(code, "/inputs/" + uid), input);
    },

    clearInput(code, uid) {
      return remove(roomRef(code, "/inputs/" + uid));
    },

    async removePlayer(code, uid) {
      const player = (await get(roomRef(code, "/players/" + uid))).val();
      if (!player) return;
      await update(roomRef(code), {
        ["inputs/" + uid]: null,
        ["players/" + uid]: null,
        ["seats/" + player.seat]: null,
      });
    },
  };
}
