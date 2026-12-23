// Model: tracks an active room and routes room operations through the persistence service.
import { makeAutoObservable, reaction, runInAction, when } from "mobx";
import { activeRoomTest, normalizeRoomCode, playerRoomStatus, validRoomCode } from "../persistence/roomSync.js";
import { TEST_TEAMS } from "./roomTestScenario.js";
import { BALLOT_SLOTS, shuffleBallot } from "./ballot.js";
import { DOUBLE_SNAKE, getRoundMode, roundModeLabel, roundVoteChoices } from "./roundModes.js";
import { tallyBallot } from "./ballot.js";
import { MATCH_LENGTHS } from "./matchRules.js";
import { playerName } from "./playerName.js";
import { snakeFromText } from "./snakeParts.js";
import {
  acceptVote, activeVote, cancelVote, COUNTDOWN_MS, currentMatch, freezeVote, introTimeLeft, MODE_INTRO_MS, openVote, startVotedCountdown, startVotedPlay, updateVote,
  voteOutcome,
} from "./roomVoting.js";

const SIDES = ["a", "b", "center"];
const STICKS = ["idle", "up", "down", "left", "right"];
const BUTTONS = ["dash", "hook", "reach"];
// A phone confirms a held direction every second. After three silent seconds the TV lets go of it.
const HOLD_SIGNAL_MS = 1000;
const HOLD_TIMEOUT_MS = 3000;
const HOLD_CHECK_MS = 500;
const VOTE_PHASES = ["voting", "resolving", "modeIntro", "countdown"];
// Double Snake is two against two: a round can start only with exactly this many players on each team.
const TEAM_SIZE = 2;
// After a match, the phones have this long to vote once the first vote is in (#640).
const REMATCH_VOTE_MS = 15_000;
const REMATCH_FAILED = "Couldn't start the rematch. Check your internet.";
// The answers to "Play again?" after a match (#308). The id is what a phone saves; label and detail are what players read.
export const REMATCH_OPTIONS = [
  { id: "rematch", label: "Rematch", detail: "Same teams, from 0–0" },
  { id: "shuffle", label: "New teams", detail: "Pick sides again" },
];

function seatOrderCB(first, second) {
  return first.seat.localeCompare(second.seat);
}

// "1 more player" or "2 more players", for the lobby's waiting message.
function morePlayers(count) {
  return count + (count === 1 ? " more player" : " more players");
}

// "Max, Bo and Kim", for every line that says who the room is waiting for.
function nameList(names) { return new Intl.ListFormat("en-GB").format(names); }

// Most recent lobby events kept for the TV's sounds. The View plays each new id once, so a short list is enough.
const LOBBY_EVENT_LIMIT = 8;

// Who joined or left between two versions of the room's player list: { kind: "join" | "leave", team }.
function playerChanges(previousPlayers, nextPlayers) {
  const changes = [];
  for (const [uid, player] of Object.entries(nextPlayers)) {
    if (!previousPlayers[uid]) changes.push({ kind: "join", team: player.side });
  }
  for (const [uid, player] of Object.entries(previousPlayers)) {
    if (!nextPlayers[uid]) changes.push({ kind: "leave", team: player.side });
  }
  return changes;
}

// Why the room this tab hosted before a reload can't be reopened, in words for the TV.
function lostRoomMessage(code, status) {
  if (status === "expired") return "Your last room, " + code + ", has expired. Create a new room to play again.";
  if (status === "otherHost") return "Room " + code + " belongs to another account. Create a new room, or sign in with that account.";
  return "Your last room, " + code + ", has closed. Create a new room to play again.";
}

// Why this slot can't take a new call right now, or null when it can.
function blockedReason(slot) {
  return slot?.state === "spent" || slot?.state === "cooldown" ? slot.state : null;
}

// introMs is the mode intro's length. Only the emulator tests pass a shorter one, to keep their runs quick.
export function makeRoomModel(sync, appModel, modeIds = roundVoteChoices, findMode = getRoundMode, introMs = MODE_INTRO_MS) {
  const model = makeAutoObservable({
    available: sync.available,
    codeInput: "",
    code: null,
    room: null,
    role: null,
    connected: false,
    inputReady: false,
    loading: false,
    pendingSide: null,
    error: null,
    closedRoomCode: null,
    // Phone: the room whose host removed this phone, for the message on the join screen.
    removedRoomCode: null,
    // TV: the guest being removed while the write is on its way.
    removingUid: null,
    hostRecovery: null,
    stick: "idle",
    // TV: when each phone last confirmed its direction, and whether the TV has let go of it.
    heldInputs: {},
    readyRoundId: null,
    // Counts how often the server dropped this phone's input record, so the phone registers again.
    inputResets: 0,
    // A reconnect starts with current slots and an empty list of confirmations.
    actionFeedback: [],
    actionRequests: {},
    actionDenial: null,
    requestId: 0,
    testTime: Date.now(),
    // TV: players joining and leaving the lobby, as { id, kind, team } events for the join and leave sounds (#98).
    lobbyEvents: [],
    lobbyEventCount: 0,
    voteRequest: null,
    pauseRequest: null,
    practicePending: false,
    resumedUntil: null,
    voteSubmission: null,
    rematchSubmission: null,
    // TV: when the vote on what to play next ends. Null until someone has voted.
    rematchVoteClosesAt: null,
    // TV: true while the finished match is being closed on the way to the lobby.
    endingMatch: false,
    votedRoundStarted: null,
    voteClockOffset: 0,
    countdownTime: Date.now(),
    goUntil: null,
    voteForecast: null,
    // After a reload: the code of the room being reopened, whether a temporary failure can be retried,
    // and the completed score and round number saved with the room.
    restoringCode: null,
    restoreFailed: false,
    restoredProgress: null,
    // What this tab should remember about the room it hosts: { uid, code, progress }, or null once the room is over.
    // Undefined until this session hosts or loses a room. A side effect below copies it to sessionStorage.
    savedRoom: undefined,
    seatRestoreRequested: false,
    seatRestore: null,
    seatRestoreCode: null,

    get user() { return appModel.user; },

    get side() { return this.room?.players?.[this.user?.uid]?.side; },

    get joined() { return this.role === "player" && Boolean(this.side); },
    get reconnectingHost() {
      return !this.connected || this.room?.hostOnline !== true || this.hostRecovery === "connecting";
    },

    get activeTest() { return activeRoomTest(this.room, this.testTime); },

    // The room's players grouped by the side they picked, in seat order: { a, b, center }.
    // Each has the parts of their own snake, or null when they joined without one (#678).
    get teams() {
      if (this.activeTest) return TEST_TEAMS;
      const teams = { a: [], b: [], center: [] };
      const players = this.room?.players || {};
      function toPlayerCB(uid) {
        const { name, side, seat, snake } = players[uid];
        return { id: uid, name, side, seat, snake: typeof snake === "string" ? snakeFromText(snake) : null };
      }
      function addToTeamCB(player) {
        teams[player.side]?.push(player);
      }
      Object.keys(players).map(toPlayerCB).sort(seatOrderCB).forEach(addToTeamCB);
      return teams;
    },

    get openTeamSeats() {
      return {
        a: Math.max(0, TEAM_SIZE - this.teams.a.length),
        b: Math.max(0, TEAM_SIZE - this.teams.b.length),
      };
    },

    get teamSelectionOpen() {
      const phase = this.liveMatch?.phase;
      // Someone joining between rounds can fill an empty spot and send their own Ready.
      return this.joined && (!phase || phase === "lobby" || this.rematchResult
        || (this.side === "center" && this.awaitingRoundReady));
    },

    get practiceAllowed() {
      const phase = this.liveMatch?.phase;
      return !this.activeTest && (!phase || phase === "lobby");
    },

    get practiceActive() {
      const epoch = this.room?.hostInputEpoch;
      return Boolean(epoch && this.room.practiceHostEpoch === epoch && this.room.hostOnline && this.practiceAllowed);
    },

    get canStart() {
      return this.role === "host" && !this.startBlockedReason;
    },

    get steering() {
      if (this.reconnectingHost || this.roundInputPaused) return [null, null, null, null];
      const { a, b } = this.teams;
      const inputs = this.room.inputs;
      const epoch = this.room.hostInputEpoch;
      const roundId = this.steeringRoundId;
      const heldInputs = this.heldInputs;
      function stickFor(player) {
        const input = inputs?.[player?.id];
        if (heldInputs[player?.id]?.released) return null;
        // A delayed phone can still send lobby input without having seen Go.
        if (input?.hostInputEpoch !== epoch || (roundId && input?.stickRoundId !== roundId)) return null;
        const stick = input?.stick;
        return stick !== "idle" && STICKS.includes(stick) ? stick : null;
      }
      return [stickFor(a[0]), stickFor(a[1]), stickFor(b[0]), stickFor(b[1])];
    },

    get actionHostEpoch() {
      return this.role === "host" && !this.reconnectingHost ? this.room?.hostInputEpoch : null;
    },

    get liveMatch() { return currentMatch(this.room); },

    // The match length the host chose on the TV, for the phones: { bestOf, winsNeeded }.
    // Null when the room has no format yet, such as a room opened before this was saved.
    get matchFormat() {
      const bestOf = this.room?.matchFormat?.bestOf;
      if (!MATCH_LENGTHS.includes(bestOf)) return null;
      return { bestOf, winsNeeded: (bestOf + 1) / 2 };
    },

    get votedRound() { return activeVote(this.liveMatch); },

    get roundPaused() { return this.liveMatch?.phase === "paused"; },

    get roundResumed() {
      return this.liveMatch?.phase === "playing" && this.resumedUntil > this.countdownTime;
    },

    get roundInputPaused() {
      const phase = this.liveMatch?.phase;
      return this.roundPaused || phase === "results" || VOTE_PHASES.includes(phase);
    },

    get countdownInputPaused() { return this.liveMatch?.phase === "countdown"; },

    get readyWindowRoundId() {
      const match = this.liveMatch;
      const round = this.votedRound;
      if (match?.phase === "results" && round && !this.rematchResult) return match.activeRoundId;
      if (!(round?.number > 1) || !round.voteResult) return null;
      return ["modeIntro", "countdown"].includes(match.phase) ? match.activeRoundId : null;
    },

    // Use the room's acknowledged Ready writes, scoped to this round and host connection.
    get readyPlayerIds() {
      const roundId = this.readyWindowRoundId;
      if (!roundId || this.reconnectingHost) return [];
      const { inputs, hostInputEpoch } = this.room;
      return [...this.teams.a, ...this.teams.b].filter(function readyPlayerCB({ id }) {
        return inputs?.[id]?.hostInputEpoch === hostInputEpoch && inputs?.[id]?.readyRoundId === roundId;
      }).map(function playerIdCB({ id }) { return id; });
    },

    get awaitingRoundReady() {
      const round = this.votedRound;
      return this.liveMatch?.phase === "results" && !round?.matchComplete
        && Boolean(round?.awaitingReady || round?.readyClosesAt);
    },

    get readyWait() {
      if (!this.awaitingRoundReady) return null;
      const ready = this.readyPlayerIds;
      const waiting = [...this.teams.a, ...this.teams.b]
        .filter(player => !ready.includes(player.id))
        .map(player => player.name);
      if (!waiting.length) return null;
      // The names as a list, and the sentence the TV shows under the ready count (#633).
      const names = nameList(waiting);
      return { names, text: "Waiting for " + names + " to press Ready." };
    },

    get phoneBetweenRounds() {
      if (!this.joined || !["a", "b"].includes(this.side)) return null;
      const roundId = this.readyWindowRoundId;
      if (!roundId) return null;
      const phase = this.liveMatch.phase;
      return {
        roundId,
        phase,
        number: this.votedRound.number,
        waiting: this.readyWait?.names ?? null,
        mode: phase === "results" ? null : this.winningModeLabel,
        ready: this.readyRoundId === roundId && this.inputReady && this.readyPlayerIds.includes(this.user.uid),
      };
    },

    setReady(ready) {
      const seated = this.joined && ["a", "b"].includes(this.side);
      const roundId = ready && seated && this.inputReady && !this.reconnectingHost ? this.readyWindowRoundId : null;
      if (roundId === this.readyRoundId) return;
      this.readyRoundId = roundId;
      if (!this.joined || !this.inputReady || this.reconnectingHost) return;
      const { requestId } = this;
      if (roundId) this.error = null;
      sync.setReady(this.code, this.user.uid, roundId).catch(function readyFailedACB(error) {
        if (!roundId || model.requestId !== requestId || model.readyRoundId !== roundId
          || model.room.inputs?.[model.user?.uid]?.readyRoundId === roundId) return;
        runInAction(function resetReadyACB() {
          model.readyRoundId = null;
          model.setError(error);
        });
      });
    },

    get steeringRoundId() {
      if (this.liveMatch?.phase === "playing") return this.votedRound?.inputId ?? this.liveMatch.activeRoundId;
      return null;
    },

    setVoteClockOffset(offset) { this.voteClockOffset = offset; },

    get roundCountdown() {
      if (this.reconnectingHost) return null;
      if (this.countdownInputPaused) {
        const remaining = this.votedRound.countdownEndsAt - this.countdownTime - this.voteClockOffset;
        // Keep showing 1 until the host's transition to playing arrives.
        return String(Math.min(COUNTDOWN_MS / 1000, Math.max(1, Math.ceil(remaining / 1000))));
      }
      if (this.liveMatch?.phase === "playing" && this.goUntil > this.countdownTime) return "Go!";
      return null;
    },

    updateCountdownTime() { this.countdownTime = Date.now(); },


    get currentBallots() { return this.room?.ballots?.[this.liveMatch?.activeRoundId] ?? {}; },

    get playerVote() {
      const choice = this.currentBallots[this.user?.uid]?.choice;
      return this.votedRound?.choices?.[choice] ?? null;
    },

    get ballotPending() {
      return this.voteSubmission?.roundId === this.liveMatch?.activeRoundId && Boolean(this.voteSubmission?.pending);
    },

    get ballotError() {
      if (this.voteSubmission?.roundId === this.liveMatch?.activeRoundId) return this.voteSubmission?.error;
      return null;
    },

    get voteDisplay() {
      const phase = this.liveMatch?.phase;
      const round = this.votedRound;
      if (!round || !["voting", "resolving", "modeIntro"].includes(phase)) return null;
      const winnerMode = phase === "modeIntro" ? findMode(round.voteResult?.modeId) : null;
      const players = [...this.teams.a, ...this.teams.b, ...this.teams.center];
      const voters = Object.entries(round.eligible).map(([seat, { uid, team }]) => ({
        id: uid,
        team,
        name: this.room.players?.[uid]?.name ?? "Player " + seat.slice(1),
        snake: players.find(player => player.id === uid)?.snake ?? null,
        mode: round.choices[this.currentBallots[uid]?.choice],
      }));
      return {
        roundId: this.liveMatch.activeRoundId,
        choices: BALLOT_SLOTS.filter(slot => round.choices[slot]).map(function modeOptionCB(slot) {
          const id = round.choices[slot];
          const mode = findMode(id);
          return { id, label: roundModeLabel(mode), detail: mode?.rule, voters: voters.filter(player => player.mode === id) };
        }),
        waiting: voters.filter(player => !player.mode),
        winner: winnerMode?.label ?? null,
        winnerId: winnerMode?.id,
        winnerMode,
        outcome: winnerMode ? voteOutcome(round) : null,
        timeLeft: winnerMode ? introTimeLeft(round.countdownEndsAt - this.countdownTime - this.voteClockOffset, introMs) : null,
        counting: phase === "resolving",
      };
    },

    get playerBallot() {
      const phase = this.liveMatch?.phase;
      if (!this.joined) return null;
      const display = this.voteDisplay;
      if (!display) return null;
      return {
        ...display,
        bestOf: this.votedRound.bestOf,
        waitingNames: nameList(display.waiting.map(function nameCB(player) { return player.name; })),
        savedMode: display.choices.find(option => option.id === this.playerVote)?.label,
        winner: phase === "modeIntro" ? this.winningModeLabel : null,
        counting: phase === "resolving",
        pending: this.ballotPending,
        error: this.ballotError,
        canVote: this.canCastVote,
      };
    },

    // Phone: the mode that won, its rule and the time until Go, shown before every round (#641).
    get nextMode() {
      const { winnerMode, timeLeft } = this.voteDisplay ?? {};
      if (!this.joined || !winnerMode) return null;
      return { label: winnerMode.label, detail: winnerMode.rule, timeLeft };
    },

    get canCastVote() {
      if (!this.joined || this.reconnectingHost || this.liveMatch?.phase !== "voting" || this.ballotPending) return false;
      const { uid } = this.user;
      const { seat, side } = this.room.players[uid];
      const voter = this.votedRound?.eligible[seat];
      return voter?.uid === uid && voter.team === side && this.room.seats?.[seat] === uid;
    },

    async castVote(modeId) {
      if (!this.canCastVote || this.playerVote === modeId) return false;
      const choice = BALLOT_SLOTS.find(slot => this.votedRound.choices[slot] === modeId && Boolean(modeId));
      if (!choice) return false;

      const { code, requestId } = this;
      const { uid } = this.user;
      const roundId = this.liveMatch.activeRoundId;
      this.voteSubmission = { roundId, pending: true };
      try {
        return await sync.castVote(code, roundId, uid, choice);
      } catch {
        runInAction(function reportVoteErrorACB() {
          if (model.requestId === requestId && model.liveMatch?.activeRoundId === roundId && model.liveMatch.phase === "voting") {
            model.voteSubmission = { roundId, error: "Couldn't save your vote. Try again if voting is still open." };
          }
        });
        return false;
      } finally {
        runInAction(function clearVoteSubmissionACB() {
          if (model.requestId === requestId && model.voteSubmission?.roundId === roundId && model.voteSubmission.pending) {
            model.voteSubmission = null;
          }
        });
      }
    },


    get roundStarting() {
      return Boolean(this.voteRequest || VOTE_PHASES.includes(this.liveMatch?.phase));
    },

    get winningModeLabel() {
      return findMode(this.votedRound?.voteResult?.modeId)?.label;
    },

    get voteStatus() {
      const phase = this.liveMatch?.phase;
      if (phase === "voting") {
        return this.voteForecast?.id === this.liveMatch.activeRoundId && this.voteForecast.notice
          ? this.voteForecast.notice : "Voting for a game mode…";
      }
      if (phase === "resolving") return "Counting votes…";
      if (this.voteRequest) return "Opening the vote…";
      const label = this.winningModeLabel;
      if (phase === "modeIntro") return label ? label + " won the vote." : "Vote complete.";
      if (phase === "countdown") return label ? label + " starts in a moment…" : "Round starts in a moment…";
      return null;
    },

    get voteEligibleSeats() {
      const { a, b } = this.teams;
      return Object.fromEntries([...a, ...b].map(function eligibleSeatCB(player) {
        return [player.seat, { uid: player.id, team: player.side }];
      }));
    },

    get voteRosterReady() {
      if (!this.canStart || !this.votedRound) return false;
      const seats = this.voteEligibleSeats;
      return Object.entries(this.votedRound.eligible).every(function stillEligibleCB([seat, voter]) {
        return seats[seat]?.uid === voter.uid && seats[seat]?.team === voter.team;
      });
    },

    get canOpenVote() {
      const phase = this.liveMatch?.phase ?? "lobby";
      return this.canStart && this.actionHostEpoch && !this.activeTest && !this.voteRequest
        && (phase === "lobby" || phase === "results");
    },

    get rematchResult() { return this.liveMatch?.phase === "results" && this.votedRound?.matchComplete === true; },

    get canRematch() { return this.canOpenVote && this.rematchResult && !this.endingMatch; },

    // The short wait between the vote for a rematch and the new mode ballot.
    get rematchStarting() { return this.rematchResult && Boolean(this.voteRequest); },

    get canEndMatch() {
      return Boolean(this.actionHostEpoch && this.rematchResult && !this.endingMatch && !this.voteRequest);
    },

    get phoneRematchStatus() {
      if (!this.rematchResult) return null;
      if (this.teamStartBlockedReason) return this.teamStartBlockedReason;
      if (!this.rematchChoice) return "Tap one. It starts when everyone has voted.";
      const names = this.rematchWaitingNames;
      return names ? "Waiting for " + names + "…" : "Everyone has voted. Look at the TV.";
    },

    // TV: why the next match can't start yet. An open seat shows the code that a new player needs.
    get rematchBlockedReason() {
      if (!this.rematchResult || !this.startBlockedReason) return null;
      const openSeats = this.openTeamSeats.a + this.openTeamSeats.b;
      if (!openSeats || this.startBlockedReason !== this.teamStartBlockedReason) return this.startBlockedReason;
      return this.startBlockedReason.replace("…", ". Join with code " + this.code + ".");
    },

    // A new match with the same teams and length. It opens a normal vote, without the mode they just played.
    rematch(forecast) {
      if (!this.canRematch) return false;
      return this.openRoundVote(forecast, undefined, this.liveMatch.activeRoundId);
    },

    // Closes the finished match and goes back to the lobby. Teams stay as they are on the TV.
    async endMatch() {
      if (!this.canEndMatch) return false;
      const { requestId } = this;
      const { activeRoundId: id } = this.liveMatch;
      this.endingMatch = true;
      this.error = null;
      try {
        return await changeMatch(function endMatchACB(match, epoch) { return updateVote(match, epoch, id, "results", "lobby"); });
      } finally {
        runInAction(function finishEndingACB() {
          if (model.requestId === requestId) model.endingMatch = false;
        });
      }
    },

    // Each seated player's answer to "Play again?" (#308). Choices are saved under the finished match's round id,
    // so a new match starts with nobody having chosen.
    get currentRematchChoices() {
      if (!this.rematchResult) return {};
      return this.room?.rematchChoices?.[this.liveMatch.activeRoundId] ?? {};
    },

    get rematchChoice() { return this.currentRematchChoices[this.user?.uid]?.choice ?? null; },

    // The "Play again?" rows: who picked each option, and who is still deciding. A player who leaves
    // their team drops out of both lists.
    get rematchDisplay() {
      if (!this.rematchResult) return null;
      const choices = this.currentRematchChoices;
      const players = [...this.teams.a, ...this.teams.b].map(function rematchPlayerCB(player) {
        return { id: player.id, name: player.name, team: player.side, choice: choices[player.id]?.choice };
      });
      return {
        options: REMATCH_OPTIONS.map(function optionVotersCB(option) {
          return { ...option, voters: players.filter(function pickedCB(player) { return player.choice === option.id; }) };
        }),
        waiting: players.filter(function undecidedCB(player) { return !player.choice; }),
      };
    },

    get rematchWaitingNames() {
      const names = (this.rematchDisplay?.waiting ?? []).map(function nameCB(player) { return player.name; });
      return nameList(names);
    },

    // Nobody has voted yet ("none"), someone has ("voting"), or everyone in a seat has ("done").
    get rematchVoteState() {
      const display = this.rematchDisplay;
      const voted = display?.options.some(function hasVotersCB(option) { return option.voters.length > 0; });
      if (!voted) return "none";
      return display.waiting.length ? "voting" : "done";
    },

    // The first vote starts the clock. When everyone has voted the vote is over at once, and it stays over
    // if a new player takes an open seat after that.
    timeRematchVote(state) {
      const now = Date.now();
      this.countdownTime = now;
      if (state === "none") this.rematchVoteClosesAt = null;
      else if (state === "done") this.rematchVoteClosesAt = now;
      else this.rematchVoteClosesAt ??= now + REMATCH_VOTE_MS;
    },

    // TV: who hasn't voted yet and how long they have left. Null before the first vote and after the last second.
    get rematchWait() {
      const remaining = this.rematchVoteClosesAt - this.countdownTime;
      if (this.rematchVoteState !== "voting" || remaining <= 0) return null;
      return { names: this.rematchWaitingNames, seconds: Math.ceil(remaining / 1000) };
    },

    // TV: what the phones voted for, once the vote is over. A tie plays the same teams again.
    get rematchDecision() {
      if (this.rematchVoteState === "none" || this.rematchVoteClosesAt === null || this.countdownTime < this.rematchVoteClosesAt) return null;
      const [rematch, shuffle] = this.rematchDisplay.options;
      return shuffle.voters.length > rematch.voters.length ? "shuffle" : "rematch";
    },

    // Phone: true when more votes in the last finished match asked for new teams. It still answers after the match
    // has moved on to the lobby, and counts players who have already left their team.
    get newTeamsLead() {
      const choices = Object.values(this.room?.rematchChoices?.[this.liveMatch?.activeRoundId] ?? {});
      const newTeams = choices.filter(function newTeamsCB({ choice }) { return choice === "shuffle"; }).length;
      const rematch = choices.filter(function rematchCB({ choice }) { return choice === "rematch"; }).length;
      return newTeams > rematch;
    },

    // Only a save for the results on screen counts, so one that never settled after an earlier match can't block this one.
    get rematchPending() {
      return this.rematchSubmission?.roundId === this.liveMatch?.activeRoundId && Boolean(this.rematchSubmission?.pending);
    },

    get canChooseRematch() {
      if (!this.joined || this.reconnectingHost || !this.rematchResult || this.rematchPending) return false;
      const { seat, side } = this.room.players[this.user.uid];
      return (side === "a" || side === "b") && this.room.seats?.[seat] === this.user.uid;
    },

    // Phone: the finished match in rounds won, for "You won 3–1!" (#641). Null until the last round's result arrives.
    get matchScore() {
      const { roundResults, match } = this.room ?? {};
      if (!this.rematchResult || !this.joined || !roundResults?.[match.activeRoundId]) return null;
      const finished = Object.entries(roundResults).sort(function oldestFirstCB([, first], [, second]) {
        return first.finishedAt - second.finishedAt;
      });
      // The room keeps every round. This match starts after the last round of the match before it.
      const previousEnd = finished.findLastIndex(function endedMatchCB([id]) {
        return id !== match.activeRoundId && match.rounds[id]?.matchComplete;
      });
      const own = this.side;
      const other = own === "a" ? "b" : "a";
      const outcomes = finished.slice(previousEnd + 1).map(function outcomeCB([, result]) { return result.outcome; });
      return {
        own: outcomes.filter(function ownWinCB(outcome) { return outcome === own; }).length,
        other: outcomes.filter(function otherWinCB(outcome) { return outcome === other; }).length,
      };
    },

    // What the phone shows: the same rows as the TV plus this player's own choice and how saving it went.
    get playerRematch() {
      const display = this.rematchDisplay;
      if (!display || !this.joined) return null;
      const roundId = this.liveMatch.activeRoundId;
      const submission = this.rematchSubmission?.roundId === roundId ? this.rematchSubmission : null;
      const chosen = REMATCH_OPTIONS.find(option => option.id === this.rematchChoice);
      return {
        ...display,
        savedChoice: chosen?.label,
        pending: this.rematchPending,
        error: submission?.error ?? null,
        canChoose: this.canChooseRematch,
      };
    },

    // One tap on the phone: save this player's answer. Tapping another option changes it.
    async chooseRematch(choice) {
      const known = REMATCH_OPTIONS.some(option => option.id === choice);
      if (!known || !this.canChooseRematch || this.rematchChoice === choice) return false;
      const { code, requestId } = this;
      const { uid } = this.user;
      const roundId = this.liveMatch.activeRoundId;
      this.rematchSubmission = { roundId, pending: true };
      try {
        await sync.setRematchChoice(code, roundId, uid, choice);
        return true;
      } catch {
        runInAction(function reportRematchErrorACB() {
          if (model.requestId === requestId && model.liveMatch?.activeRoundId === roundId) {
            model.rematchSubmission = { roundId, error: "Couldn't save your vote. Tap again." };
          }
        });
        return false;
      } finally {
        runInAction(function clearRematchSubmissionACB() {
          if (model.requestId === requestId && model.rematchSubmission?.roundId === roundId && model.rematchSubmission.pending) {
            model.rematchSubmission = null;
          }
        });
      }
    },

    async openRoundVote(forecast, preferredModeId, rematchOf = null, notice = null, bestOf = null, scheduledModeId = null) {
      if (!this.canOpenVote) return false;
      const { actionHostEpoch: epoch, requestId, code } = this;
      const id = crypto.randomUUID();
      this.voteRequest = id;
      this.voteForecast = { id, forecast, notice };
      this.error = null;
      try {
        const offset = await sync.serverOffset();
        if (this.requestId !== requestId || this.actionHostEpoch !== epoch || !this.canStart) return false;
        runInAction(function setVoteClockACB() { model.voteClockOffset = offset; });
        const eligible = this.voteEligibleSeats;
        const expiresAt = this.room.meta.expiresAt;
        const featured = preferredModeId && !findMode(preferredModeId) ? DOUBLE_SNAKE : preferredModeId;
        if (scheduledModeId && !findMode(scheduledModeId)) {
          this.setError(new Error("The next playlist mode is unavailable."));
          return false;
        }
        // An abandoned vote for this same rematch was never played, so it can't be the last played mode.
        const rounds = Object.values(this.liveMatch?.rounds ?? {})
          .filter(function playedCB(round) { return !rematchOf || round.rematchOf !== rematchOf; });
        // A scheduled mode uses the existing single-choice confirmation with all four seats.
        const modes = scheduledModeId ? [scheduledModeId] : modeIds(featured, rounds, Boolean(notice)).filter(id => findMode(id));
        if (!modes.length) modes.push(DOUBLE_SNAKE);
        const tieBreakChoice = Math.random() < 0.5 ? "first" : "second";
        const tieBreakOrder = modes.length > 2 ? shuffleBallot(BALLOT_SLOTS).join(",") : undefined;
        const vote = { epoch, id, eligible, modeIds: modes, now: Date.now() + offset, expiresAt, tieBreakChoice, tieBreakOrder, rematchOf, bestOf };
        const written = await writeOpeningVote(code, requestId, vote);
        if (!written && this.requestId === requestId && this.liveMatch?.activeRoundId !== id) {
          this.setError(new Error(rematchOf ? REMATCH_FAILED : "Couldn't open the vote. Try again or create a new room."));
        }
        // The save can finish before the room shows the new vote. Until then the TV must not open another one.
        if (written) await voteArrived(id, requestId);
        return written;
      } catch (error) {
        if (this.requestId === requestId) this.setError(rematchOf ? new Error(REMATCH_FAILED) : error);
        return false;
      } finally {
        runInAction(function clearVoteRequestACB() {
          if (model.voteRequest === id) model.voteRequest = null;
        });
      }
    },

    async advanceRoundVote() {
      const { liveMatch, votedRound } = this;
      if (!this.actionHostEpoch || !votedRound) return;
      const { phase, activeRoundId: id } = liveMatch;
      if (!VOTE_PHASES.includes(phase)) return;
      if (!this.voteRosterReady) {
        return changeMatch(function abandonVoteACB(match, epoch) {
          return cancelVote(match, epoch, id, phase);
        });
      }
      if (phase === "voting") {
        const votes = this.currentBallots;
        return changeMatch(function freezeVoteACB(match, epoch, now) { return freezeVote(match, epoch, id, votes, now); });
      }
      if (phase === "resolving") {
        const { code, requestId } = this;
        try {
          // Read once the freeze is committed so an accepted vote can't miss the tally.
          const votes = await sync.readBallots(code, id);
          if (this.requestId !== requestId || this.liveMatch?.activeRoundId !== id || !this.voteRosterReady) return false;
          const expiresAt = this.room.meta.expiresAt;
          return changeMatch(function resolveVoteACB(match, epoch, now) {
            return acceptVote(match, { epoch, id, votes, now, expiresAt, introMs });
          });
        } catch (error) {
          if (this.requestId === requestId) this.setError(error);
          return false;
        }
      }
      if (!findMode(votedRound.voteResult?.modeId)) {
        return retryUnavailableMode(id, phase, votedRound.rematchOf);
      }
      if (phase === "modeIntro") {
        return changeMatch(function beginCountdownACB(match, epoch, now) { return startVotedCountdown(match, epoch, id, now); });
      }
      return changeMatch(function beginPlayACB(match, epoch, now) { return startVotedPlay(match, epoch, id, now); });
    },

    canClaimVotedRound(id, modeId) {
      return Boolean(id && this.actionHostEpoch && this.liveMatch?.phase === "playing" && this.liveMatch.activeRoundId === id
        && this.votedRound?.voteResult?.modeId === modeId && this.votedRoundStarted !== id);
    },

    claimVotedRound(id, modeId) {
      if (!this.canClaimVotedRound(id, modeId)) return false;
      this.votedRoundStarted = id;
      return true;
    },

    async setRoundPaused(paused) {
      const match = this.liveMatch;
      const from = paused ? "playing" : "paused";
      const next = paused ? "paused" : "playing";
      if (!this.actionHostEpoch || this.pauseRequest || match?.phase !== from) return false;

      const { activeRoundId: id } = match;
      const { requestId } = this;
      // Use a new input ID on every pause so queued input cannot become live again after resume.
      const fields = paused ? { inputId: crypto.randomUUID() } : undefined;
      this.error = null;
      this.pauseRequest = next;
      try {
        const committed = await changeMatch(function changePauseACB(current, epoch) {
          return updateVote(current, epoch, id, from, next, fields);
        });
        if (!committed) return false;
        // A transaction can commit before the room listener sees its new phase.
        await when(() => model.requestId !== requestId || !model.actionHostEpoch
          || model.liveMatch?.activeRoundId !== id || model.liveMatch?.phase === next, { timeout: 5000 });
        return true;
      } catch (error) {
        if (this.requestId === requestId) this.setError(error);
        return false;
      } finally {
        runInAction(function finishPauseACB() {
          if (model.requestId === requestId) model.pauseRequest = null;
        });
      }
    },

    finishVotedRound(id, matchComplete = false, scored = false) {
      if (!id) return;
      return changeMatch(function finishVoteRoundACB(match, epoch) {
        const fields = matchComplete ? { matchComplete: true } : scored ? { awaitingReady: true } : undefined;
        const phase = !matchComplete && match?.phase === "paused" ? "paused" : "playing";
        return updateVote(match, epoch, id, phase, "results", fields);
      });
    },

    // TV: share a finished round so each phone can save it in its player's history (#30).
    publishRoundResult(id, result) {
      if (!this.actionHostEpoch || this.liveMatch?.activeRoundId !== id) return;
      sync.setRoundResult(this.code, id, result).catch(function resultNotSharedACB(error) {
        // The match goes on without it, so the TV shows no error. Only this round's history row is missing.
        console.warn("Couldn't share the round result.", error);
      });
    },

    get liveRoundActions() {
      const current = this.room?.roundActions;
      return !this.reconnectingHost && current?.hostInputEpoch === this.room?.hostInputEpoch ? current : null;
    },

    get phoneSwitcherooCue() {
      const round = this.liveRoundActions;
      if (this.liveMatch?.phase !== "playing" || round?.id !== this.liveMatch.activeRoundId
        || round.modeId !== "switcheroo" || !round.active) return null;
      const phase = round.switcherooCue?.[this.side];
      const seat = this.teams[this.side]?.findIndex(player => player.id === this.user?.uid);
      if (!phase || seat == null || seat < 0) return null;
      return { ...phase, seat };
    },

    get phoneActions() {
      const match = this.liveMatch;
      if (match?.phase !== "playing") return null;
      const round = this.liveRoundActions;
      if (!round?.active || round.id !== match.activeRoundId || round.modeId !== this.votedRound?.voteResult?.modeId) {
        return { id: match.activeRoundId, slots: [], loading: true };
      }
      return { id: round.id, slots: Object.values(round[this.side] ?? {}) };
    },

    get roundActionSeats() {
      return {
        a: this.teams.a.map(function seatCB(player) { return player.seat + ":" + player.id; }),
        b: this.teams.b.map(function seatCB(player) { return player.seat + ":" + player.id; }),
      };
    },

    get roundActionConnectedSeats() {
      const { inputs = {}, hostInputEpoch } = this.room ?? {};
      function connectedKeyCB({ id, seat }) {
        return inputs[id]?.hostInputEpoch === hostInputEpoch && inputs[id] ? seat + ":" + id : null;
      }
      return {
        a: this.teams.a.map(connectedKeyCB).filter(Boolean),
        b: this.teams.b.map(connectedKeyCB).filter(Boolean),
      };
    },

    get roundActionPresses() {
      if (!this.actionHostEpoch || this.roundPaused || this.pauseRequest || !this.liveRoundActions?.active) return [];
      const inputId = this.votedRound?.inputId;
      const presses = [];
      const { players, inputs, seats } = this.room;
      for (const [uid, player] of Object.entries(players ?? {})) {
        const input = inputs?.[uid];
        if (seats?.[player.seat] !== uid || input?.hostInputEpoch !== this.actionHostEpoch) continue;
        for (const press of Object.values(input.actionPresses ?? {})) {
          if (press.hostInputEpoch !== this.actionHostEpoch || press.inputId !== inputId) continue;
          presses.push({ ...press, team: player.side, seat: player.seat, seatKey: player.seat + ":" + uid });
        }
      }
      return presses;
    },

    // Why the host can't start a round yet, in words for the TV, or null when everything is ready.
    // The vote entry points use this alongside the shared phase.
    get startBlockedReason() {
      if (!this.room) return "Create a room first.";
      if (this.loading) return "Closing room…";
      if (!this.connected) return "Reconnecting… Players can join again once the TV is back online.";
      // hostOnline is the room's own record of the host screen being present. Without it the
      // roster on screen may already be stale, so a round must not start from it.
      if (this.reconnectingHost) return "Reconnecting this screen to the room… Start works again once it is back.";
      if (this.hostRecovery === "clearing") return "Waiting for the phones to clear their steering…";
      if (this.practiceActive || this.practicePending) return "End steering practice to start a match.";
      // The roster on screen still shows the guest being removed, so a round must wait for the removal.
      if (this.removingUid) return "Removing " + (this.room.players?.[this.removingUid]?.name || "a player") + "…";
      return this.teamStartBlockedReason ?? this.readyWait?.text ?? null;
    },

    get teamStartBlockedReason() {
      const { a, b } = this.teams;
      if (a.length > TEAM_SIZE) return "Team A has " + a.length + " players. One of them needs to switch to Team B.";
      if (b.length > TEAM_SIZE) return "Team B has " + b.length + " players. One of them needs to switch to Team A.";
      const missingA = TEAM_SIZE - a.length;
      const missingB = TEAM_SIZE - b.length;
      if (missingA > 0 && missingB > 0) return "Waiting for " + morePlayers(missingA) + " on Team A and " + missingB + " on Team B…";
      if (missingA > 0) return "Waiting for " + morePlayers(missingA) + " on Team A…";
      if (missingB > 0) return "Waiting for " + morePlayers(missingB) + " on Team B…";
      return null;
    },

    setCodeInput(code) {
      this.codeInput = normalizeRoomCode(code).replace(/[^A-Z0-9]/g, "").slice(0, 4);
      this.error = null;
    },

    openJoinForm(inviteCode) {
      if (this.joined && (inviteCode === null || normalizeRoomCode(inviteCode) === this.code)) return;
      if (inviteCode !== null || this.seatRestoreRequested || this.seatRestore) sync.forgetPlayerRoom();
      this.seatRestoreRequested = false;
      if (this.role === "player" || this.seatRestore) this.leaveRoom();
      if (inviteCode !== null) this.setCodeInput(inviteCode);
    },

    async setPracticeActive(active) {
      if (this.role !== "host" || this.reconnectingHost || this.practicePending || active === this.practiceActive) return;
      if (active && (!this.practiceAllowed || this.loading || this.roundStarting || this.hostRecovery === "clearing"
        || (this.teams.a.length !== TEAM_SIZE && this.teams.b.length !== TEAM_SIZE))) return;
      const { code, requestId } = this;
      this.error = null;
      this.practicePending = true;
      try {
        await sync.setPracticeHostEpoch(code, active ? this.room.hostInputEpoch : null);
      } catch (error) {
        if (this.requestId === requestId) this.setError(error);
      } finally {
        runInAction(function finishPracticeWriteACB() {
          if (model.requestId === requestId) model.practicePending = false;
        });
      }
    },

    async createRoom() {
      await openRoom("host");
    },

    async joinRoom(rawCode = this.codeInput) {
      if (this.loading) return;
      const code = normalizeRoomCode(rawCode);
      if (!validRoomCode(code)) {
        this.setError(new Error("Enter a valid four-character room code."));
        return;
      }
      await openRoom("player", code);
    },

    beginRequest() {
      this.loading = true;
      this.pendingSide = null;
      this.error = null;
      this.closedRoomCode = null;
      this.removedRoomCode = null;
      this.restoreFailed = false;
      this.requestId += 1;
      return this.requestId;
    },

    // A retry after a temporary failure (offline) to reopen the room this tab hosted before a reload.
    async retryRestore() {
      await restoreSavedRoom();
    },

    requestSeatRestore() {
      if (!this.code && !this.seatRestore) this.seatRestoreRequested = true;
    },

    async restoreSeat() {
      if (!appModel.authChecked || !this.user || this.code || this.loading) return;
      this.seatRestoreRequested = false;
      const saved = sync.savedPlayerRoom();
      if (!saved) return;
      const { uid } = this.user;
      const code = normalizeRoomCode(saved.code ?? "");
      if (saved.uid !== uid || !validRoomCode(code)) {
        this.failSeatRestore(saved.uid !== uid ? "account" : "closed");
        return;
      }

      const request = this.beginRequest();
      this.seatRestore = "checking";
      this.seatRestoreCode = code;
      try {
        // A fresh tab starts disconnected while Firebase opens its first connection.
        if (!this.connected) await when(() => this.connected || this.requestId !== request, { timeout: 5000 });
        if (this.requestId !== request) return;
        const status = await sync.checkPlayerRoom(code, uid);
        if (this.requestId !== request || this.user?.uid !== uid) return;
        if (!this.connected || status !== "open") {
          this.failSeatRestore(this.connected ? status : "retry");
          return;
        }
        // The player may have made or changed their snake since they took the seat (#700).
        await sync.saveSnake(code, uid, appModel.profile?.snake);
        await sync.openInput(code, uid);
        if (this.requestId === request && this.user?.uid === uid) this.openRoom(code, "player");
      } catch {
        if (this.requestId === request) this.failSeatRestore("retry");
      }
    },

    failSeatRestore(status) {
      if (status !== "retry") sync.forgetPlayerRoom();
      this.leaveRoom();
      this.seatRestore = status;
    },

    beginRestore(code) {
      const request = this.beginRequest();
      this.restoringCode = code;
      return request;
    },

    // The room is still ours: open it again and reconnect the phones like after a lost connection (#92),
    // so they register with a fresh input epoch and nothing they held before the reload can steer.
    finishRestore(code, progress) {
      this.savedRoom = { uid: this.user.uid, code, progress };
      this.openRoom(code, "host");
      this.hostRecovery = "connecting";
      this.restoredProgress = progress ?? null;
    },

    // forget: the room is gone for good, so a later reload should not try it again.
    failRestore(message, temporary, forget) {
      if (forget) this.savedRoom = null;
      this.restoringCode = null;
      this.loading = false;
      this.error = message;
      this.restoreFailed = temporary;
    },

    // The round model hands over the completed score after each round, so a reload can keep it.
    setMatchProgress(progress) {
      if (this.role !== "host" || !this.user || progress?.code !== this.code) return;
      this.savedRoom = { uid: this.user.uid, code: this.code, progress };
    },

    forgetSavedRoom() {
      this.savedRoom = null;
    },

    openRoom(code, role) {
      if (this.code === code && this.role === role) {
        this.loading = false;
        return;
      }
      this.code = code;
      this.role = role;
      this.room = null;
      this.loading = true;
      this.clearSteering();
      this.hostRecovery = null;
      this.voteRequest = null;
      this.pauseRequest = null;
      this.rematchVoteClosesAt = null;
      this.endingMatch = false;
      this.practicePending = false;
      this.resumedUntil = null;
      this.voteForecast = null;
      this.votedRoundStarted = null;
      this.goUntil = null;
      // Keep the saved progress when the same room opens again, for example right after a reload.
      const uid = this.user.uid;
      if (role === "host" && (this.savedRoom?.code !== code || this.savedRoom?.uid !== uid)) this.savedRoom = { uid, code };
    },

    receiveRoom(room) {
      if (this.role === "player" && this.seatRestore === "checking") {
        // The player may have been removed between the read and the first subscription update.
        const status = playerRoomStatus(room, this.user.uid, Date.now() + this.voteClockOffset);
        if (status !== "open") {
          this.failSeatRestore(status);
          return;
        }
        this.seatRestore = null;
      }
      if (!room) {
        // Firebase echoes the host's removal locally before the server accepts it.
        if (this.role === "host" && this.loading && this.room) return;
        const closedCode = this.role === "player" ? this.code : null;
        if (closedCode) sync.forgetPlayerRoom();
        this.leaveRoom();
        this.closedRoomCode = closedCode;
        if (closedCode) {
          if (this.codeInput === closedCode) this.codeInput = "";
        } else {
          this.savedRoom = null;
          this.error = "This room is no longer available.";
        }
        return;
      }
      if (this.removedByHost(room)) {
        const removedCode = this.code;
        sync.forgetPlayerRoom();
        this.leaveRoom();
        this.removedRoomCode = removedCode;
        if (this.codeInput === removedCode) this.codeInput = "";
        return;
      }
      if (!this.room) {
        this.loading = false;
        const uid = this.user?.uid;
        if (this.role === "player" && uid && room.players?.[uid]) sync.savePlayerRoom(uid, this.code);
      }
      this.restoringCode = null;
      if (this.role === "player" && (room.hostOnline !== true || this.room?.hostInputEpoch !== room.hostInputEpoch)) {
        this.clearSteering();
      }
      this.updateActionFeedback(room);
      // Only changes after the TV has the room count: the players already there when it opens or reloads stay quiet.
      if (this.role === "host" && this.room) this.addLobbyEvents(this.room.players ?? {}, room.players ?? {});
      const previousMatch = this.liveMatch;
      const previousCountdown = this.countdownInputPaused;
      const previousSteeringRoundId = this.steeringRoundId;
      const previousReadyWindow = this.readyWindowRoundId;
      const previousSide = this.side;
      this.room = room;
      if (this.role === "host") this.updateHeldInputs(room.inputs ?? {});
      if (this.countdownInputPaused && !previousCountdown) this.goUntil = null;
      if (this.role === "player") {
        if (previousReadyWindow !== this.readyWindowRoundId || previousSide !== this.side) this.setReady(false);
        if (this.roundInputPaused || this.steeringRoundId !== previousSteeringRoundId) this.setStick("idle");
        if (this.roundPaused) this.clearActionFeedback();
      }
      if (previousMatch?.phase === "paused" && this.liveMatch?.phase === "playing"
        && previousMatch.activeRoundId === this.liveMatch.activeRoundId) {
        this.resumedUntil = Date.now() + 1500;
      }
      if (previousCountdown && this.liveMatch?.phase === "playing"
        && previousMatch.activeRoundId === this.liveMatch.activeRoundId) {
        const now = Date.now();
        const goUntil = this.votedRound.countdownEndsAt - this.voteClockOffset + 1000;
        // The TV shows Go even if approving the phase change was slow. A late phone just resumes play.
        this.goUntil = this.role === "host" ? Math.max(now + 600, goUntil) : goUntil;
      }
      if (this.lostInputRecord()) {
        this.clearSteering();
        this.inputResets += 1;
      }
      this.finishHostRecovery();
      this.updateTestTime();
    },

    // A new direction starts a fresh hold. A repeated signal only extends a hold the TV has not let go of,
    // so signals that arrive late after a lost connection can't bring an old direction back.
    updateHeldInputs(inputs) {
      const now = Date.now();
      const next = {};
      for (const [uid, { stick, heldAt, hostInputEpoch }] of Object.entries(inputs)) {
        const previous = this.heldInputs[uid];
        const samePress = previous?.stick === stick && previous.hostInputEpoch === hostInputEpoch;
        const seenAt = samePress && previous.heldAt === heldAt ? previous.seenAt : now;
        next[uid] = { stick, heldAt, hostInputEpoch, seenAt, released: samePress && previous.released };
      }
      this.heldInputs = next;
    },

    // A phone that never sent heldAt (older app or database rules) keeps steering as before.
    releaseSilentInputs() {
      const now = Date.now();
      for (const input of Object.values(this.heldInputs)) {
        if (input.heldAt && input.stick !== "idle" && now - input.seenAt >= HOLD_TIMEOUT_MS) input.released = true;
      }
    },

    // Each change gets a new id, so the TV plays it exactly once.
    addLobbyEvents(previousPlayers, nextPlayers) {
      const events = [];
      for (const change of playerChanges(previousPlayers, nextPlayers)) {
        this.lobbyEventCount += 1;
        events.push({ id: "lobby-" + this.lobbyEventCount, ...change });
      }
      if (events.length) this.lobbyEvents = [...this.lobbyEvents, ...events].slice(-LOBBY_EVENT_LIMIT);
    },

    // This phone's player record vanished while it was not leaving on its own: the host removed it.
    removedByHost(room) {
      return this.joined && !this.loading && !room.players?.[this.user.uid];
    },

    // A late disconnect cleanup on the server can remove the record after the phone registered.
    // Later stick writes would then carry no epoch and never steer, so the phone registers again.
    lostInputRecord() {
      if (this.role !== "player" || !this.joined || !this.inputReady) return false;
      return this.room.inputs?.[this.user.uid]?.hostInputEpoch !== this.room.hostInputEpoch;
    },

    updateActionFeedback(room) {
      const previous = this.liveRoundActions;
      const next = room.roundActions;
      const player = room.players?.[this.user?.uid];
      if (this.role !== "player" || !this.inputReady || !previous || previous.id !== next?.id
        || previous.hostInputEpoch !== next.hostInputEpoch || next.hostInputEpoch !== room.hostInputEpoch
        || room.hostOnline !== true || player?.side !== this.side) {
        this.clearActionFeedback();
        return;
      }
      const events = Object.values(next.events ?? {}).filter(function newEventCB(event) {
        return !Object.hasOwn(previous.events ?? {}, event.id) && event.team === player?.side;
      });
      const successes = events.filter(event => !event.reason);
      const attempt = events.findLast(event => event.reason);
      if (successes.length) this.actionFeedback = successes;
      if (attempt) this.actionDenial = { id: attempt.id, actionId: attempt.actionId, reason: "missed", hint: attempt.reason };
      for (const [actionId, request] of Object.entries(this.actionRequests)) {
        const denied = next.denied?.[player?.seat]?.[request.slot] === request.id;
        const slot = next[player?.side]?.[request.slot];
        if (denied && !attempt) this.denyAction(actionId, blockedReason(slot) ?? "missed");
        if (denied || !next.active || slot?.id !== actionId || slot.state === "spent" || slot.state === "cooldown"
          || events.some(function executedCB(event) { return event.actionId === actionId; })) {
          delete this.actionRequests[actionId];
        }
      }
    },

    clearActionFeedback() {
      this.actionFeedback = [];
      this.actionRequests = {};
      this.actionDenial = null;
    },

    // The reason is one of "spent", "cooldown", "waiting", "missed" or "unsent". The controller View puts it in words.
    denyAction(actionId, reason) {
      this.actionDenial = { id: crypto.randomUUID(), actionId, reason };
      return false;
    },

    updateTestTime() { this.testTime = Date.now(); },

    reportTestPhase(id, phase) {
      if (this.role === "host" && this.activeTest?.id === id) {
        sync.setTestPhase(this.code, id, phase).catch(reportRoomError());
      }
    },

    clearError() { this.error = null; },

    setError(error) {
      this.error = !error.code && error.message ? error.message : "Room sync failed. Try again.";
      this.loading = false;
    },

    setConnected(connected) {
      this.connected = connected;
      if (!connected) {
        this.clearSteering();
        if (this.role === "host") this.hostRecovery = "connecting";
      }
    },

    clearSteering() {
      this.inputReady = false;
      this.stick = "idle";
      this.readyRoundId = null;
      this.clearActionFeedback();
    },

    hostPresenceRestored() {
      if (this.hostRecovery !== "connecting") return;
      this.hostRecovery = "clearing";
      this.finishHostRecovery();
    },

    finishHostRecovery() {
      if (this.hostRecovery === "clearing" && !this.reconnectingHost && !this.steering.some(Boolean)) {
        this.hostRecovery = null;
      }
    },

    setInputReady() {
      this.inputReady = true;
    },

    async pickSide(side) {
      if (!this.connected || !this.teamSelectionOpen || this.loading || this.pendingSide || !SIDES.includes(side)) return;
      if (side === this.side || this.openTeamSeats[side] === 0) return;
      this.error = null;
      this.pendingSide = side;
      const { requestId } = this;
      try {
        await sync.setSide(this.code, this.user.uid, side);
      } catch (error) {
        if (this.requestId === requestId && this.joined) this.setError(error);
      } finally {
        runInAction(function clearPendingSideACB() {
          if (model.requestId === requestId) model.pendingSide = null;
        });
      }
    },

    setStick(direction) {
      if (!this.inputReady || this.reconnectingHost || !STICKS.includes(direction) || this.stick === direction) return;
      if (this.roundInputPaused && direction !== "idle") return;
      this.stick = direction;
      sync.setStick(this.code, this.user.uid, direction, this.steeringRoundId).catch(reportRoomError());
    },

    pressButton(button) {
      if (!this.inputReady || this.reconnectingHost || this.roundStarting || this.roundInputPaused) return false;
      const round = this.liveRoundActions;
      if (!round) {
        if (this.liveMatch?.phase === "playing" || !BUTTONS.includes(button)) return this.denyAction(button, "unsent");
        sync.sendButton(this.code, this.user.uid, button, this.stick).catch(reportRoomError());
        return true;
      }
      if (!round.active || (this.liveMatch && round.id !== this.liveMatch.activeRoundId)) return this.denyAction(button, "unsent");
      const slots = Object.values(round[this.side] ?? {});
      const slot = slots.find(function matchesCB(candidate) { return candidate.id === button; });
      if (!slot) return this.denyAction(button, "unsent");
      const reason = blockedReason(slot) ?? (this.actionRequests[button] ? "waiting" : null);
      if (reason) return this.denyAction(button, reason);
      const request = {
        id: crypto.randomUUID(), actionId: slot.id, slot: String(slot.slot),
        roundId: round.id, modeId: round.modeId, hostInputEpoch: round.hostInputEpoch,
        ...(this.votedRound?.inputId && { inputId: this.votedRound.inputId }),
      };
      this.actionRequests[button] = request;
      sync.sendRoundAction(this.code, this.user.uid, request).catch(actionRefusedACB);
      return true;

      function actionRefusedACB() {
        runInAction(function denyCurrentRequestACB() {
          if (model.actionRequests[button]?.id !== request.id) return;
          delete model.actionRequests[button];
          model.denyAction(button, "unsent");
        });
      }
    },

    // Only the host saves the match format. A side effect in DemoModel.js calls this when the TV's choice changes.
    publishMatchFormat(bestOf, locked) {
      if (this.role !== "host" || !this.code) return;
      sync.setMatchFormat(this.code, bestOf, locked).catch(reportRoomError());
    },

    publishRoundActions(snapshot, epoch) {
      if (!this.actionHostEpoch || this.actionHostEpoch !== epoch) return;
      sync.setRoundActions(this.code, snapshot && { ...snapshot, hostInputEpoch: epoch }).catch(reportRoomError());
    },

    leaveRoom() {
      this.requestId += 1;
      this.code = null;
      this.room = null;
      this.role = null;
      this.heldInputs = {};
      this.loading = false;
      this.pendingSide = null;
      this.clearSteering();
      this.hostRecovery = null;
      this.error = null;
      this.closedRoomCode = null;
      this.removedRoomCode = null;
      this.removingUid = null;
      this.voteRequest = null;
      this.pauseRequest = null;
      this.rematchVoteClosesAt = null;
      this.endingMatch = false;
      this.practicePending = false;
      this.resumedUntil = null;
      this.voteForecast = null;
      this.votedRoundStarted = null;
      this.restoringCode = null;
      this.restoreFailed = false;
      this.restoredProgress = null;
      this.seatRestore = null;
    },

    // The host removes one guest before a round starts. Their seat is freed in the same write.
    async removeGuest(uid) {
      if (this.role !== "host" || !this.connected || this.loading || this.removingUid || this.roundStarting) return;
      if (this.liveRoundActions?.active) return;
      const guest = this.room?.players?.[uid];
      if (!guest) return;
      // The removal keeps its own number: a failed Close room in the meantime must not leave it pending forever.
      const { code } = this;
      const removal = ++removalCount;
      this.error = null;
      this.removingUid = uid;
      try {
        await sync.removePlayer(code, uid);
      } catch {
        runInAction(function reportRemovalACB() {
          if (removalCount === removal && model.code === code) {
            model.error = "Couldn't remove " + guest.name + ". Check the connection and try again.";
          }
        });
      } finally {
        runInAction(function clearRemovingACB() {
          if (removalCount === removal) model.removingUid = null;
        });
      }
    },

    async departRoom() {
      if (!this.room || !this.user) {
        this.leaveRoom();
        return;
      }
      if (!this.connected || this.loading || this.pendingSide) return;
      const { role, code, user } = this;
      if (role === "player") sync.forgetPlayerRoom();
      const request = this.beginRequest();
      try {
        if (role === "host") {
          await sync.closeRoom(code);
          this.forgetSavedRoom();
        } else {
          await sync.removePlayer(code, user.uid);
        }
        if (this.requestId === request) this.leaveRoom();
      } catch (error) {
        if (this.requestId === request) this.setError(error);
      }
    },
  }, {}, { autoBind: true });

  // Counts removals, so only the newest one clears the pending state when it settles.
  let removalCount = 0;

  async function openRoom(role, code) {
    if (!model.available) {
      model.setError(new Error("Room sync is not configured."));
      return;
    }
    if (!model.user) {
      model.setError(new Error("Sign in to use rooms."));
      return;
    }
    if (!model.connected) {
      model.setError(new Error("Reconnecting… Try again when you're online."));
      return;
    }
    const user = model.user;
    const request = model.beginRequest();
    try {
      const selected = role === "host"
        ? await sync.createRoom(user.uid)
        : await sync.joinRoom(code, {
          ...user, name: appModel.profile?.displayName || playerName(user.name), snake: appModel.profile?.snake,
        });
      if (model.requestId === request && model.user?.uid === user.uid) model.openRoom(selected, role);
    } catch (error) {
      if (model.requestId === request) model.setError(error);
    }
  }

  // After a reload the room model starts empty. Reopen the room this tab hosted if it is still ours.
  async function restoreSavedRoom() {
    const saved = sync.savedHostRoom();
    const user = model.user;
    if (!saved || !user || model.code || model.loading) return;
    const code = normalizeRoomCode(saved.code ?? "");
    if (!validRoomCode(code)) {
      model.forgetSavedRoom();
      return;
    }
    // Someone else signed in on this tab. Keep the room saved in case its host signs in again.
    if (saved.uid !== user.uid) {
      model.failRestore(lostRoomMessage(code, "otherHost"), false, false);
      return;
    }
    const request = model.beginRestore(code);
    try {
      const status = await sync.checkHostRoom(code, user.uid);
      if (model.requestId !== request || model.user?.uid !== user.uid) return;
      if (status === "open") {
        model.finishRestore(code, saved.progress);
        return;
      }
      model.failRestore(lostRoomMessage(code, status), false, true);
    } catch {
      // Offline or a failed read: the room may be fine, so keep it saved and offer a retry.
      if (model.requestId === request) {
        model.failRestore("Couldn't reach your room " + code + ". Check the connection and try again.", true, false);
      }
    }
  }

  async function writeOpeningVote(code, requestId, vote) {
    try {
      return await sync.updateMatch(code, function openVoteACB(match) { return openVote(match, vote); });
    } catch (error) {
      // Hosting and the database rules deploy separately. Older rules reject the optional match length.
      const canRetry = vote.bestOf && error.code === "PERMISSION_DENIED"
        && model.requestId === requestId && model.actionHostEpoch === vote.epoch && model.canStart;
      if (!canRetry) throw error;
      return sync.updateMatch(code, function openLegacyVoteACB(match) {
        return openVote(match, { ...vote, bestOf: null });
      });
    }
  }

  // Waits until the room shows this vote, five seconds at most.
  function voteArrived(id, requestId) {
    return when(function arrivedACB() {
      return model.requestId !== requestId || Boolean(model.liveMatch?.rounds?.[id]);
    }, { timeout: 5000 }).catch(function stopWaitingACB() {});
  }

  function changeMatch(change) {
    const { code, actionHostEpoch: epoch } = model;
    if (!epoch) return;
    const now = Date.now() + model.voteClockOffset;
    return sync.updateMatch(code, function updateMatchACB(match) { return change(match, epoch, now); })
      .catch(reportRoomError());
  }

  async function retryUnavailableMode(id, phase, rematchOf) {
    const { requestId, voteForecast } = model;
    const bestOf = model.votedRound?.bestOf;
    const priorId = model.votedRound?.readyAfter;
    const resetPhase = rematchOf || priorId ? "results" : "lobby";
    const resetId = rematchOf ?? priorId ?? id;
    const committed = await changeMatch(function resetUnavailableModeACB(match, epoch) {
      return cancelVote(match, epoch, id, phase);
    });
    if (!committed) return false;
    function resetArrivedACB() {
      return model.liveMatch?.activeRoundId === resetId && model.liveMatch.phase === resetPhase;
    }
    try {
      // Match transactions can finish before the room listener sees the new phase.
      await when(() => model.requestId !== requestId || resetArrivedACB(), { timeout: 5000 });
    } catch {
      if (model.requestId === requestId) model.setError(new Error("The winning mode is unavailable. Start a new vote."));
      return true;
    }
    if (model.requestId === requestId && resetArrivedACB() && (!priorId || model.canOpenVote)) {
      const forecast = voteForecast?.id === id ? voteForecast.forecast : null;
      await model.openRoundVote(forecast, DOUBLE_SNAKE, rematchOf, "The winning mode is unavailable. Voting again…", bestOf);
    }
    return true;
  }

  function reportRoomError() {
    const { requestId } = model;
    return function reportACB(error) {
      if (model.requestId === requestId) model.setError(error);
    };
  }

  const stopConnection = sync.watchConnection(model.setConnected);
  const stopServerOffset = sync.watchServerOffset(model.setVoteClockOffset);
  let stopRoom;
  let previousInput;
  let inputRegistration = 0;
  const stopAuth = reaction(
    function sessionACB() { return model.user?.uid; },
    function accountChangedACB(uid, previousUid) {
      if (previousUid) {
        sync.forgetPlayerRoom();
        model.seatRestoreRequested = false;
      }
      model.leaveRoom();
    },
  );
  // Created after stopAuth, so a new sign-in first leaves the old room and then reopens a saved one.
  const stopRestore = reaction(
    function signedInUserACB() { return appModel.authChecked ? model.user?.uid : undefined; },
    function restoreACB(uid) {
      if (uid && !model.seatRestoreRequested) restoreSavedRoom();
    },
    { fireImmediately: true },
  );
  const stopSeatRestore = reaction(
    function phoneRestoreACB() { return model.seatRestoreRequested && appModel.authChecked && model.user?.uid; },
    function restorePhoneACB(uid) { if (uid) model.restoreSeat(); },
  );
  // Persistence as a side effect: copy the remembered room to this tab's sessionStorage whenever it changes.
  const stopSavedRoom = reaction(
    function savedRoomACB() { return model.savedRoom; },
    function storeSavedRoomACB(entry) {
      if (entry) sync.saveHostRoom(entry);
      else sync.forgetHostRoom();
    },
  );
  const stopRoomReaction = reaction(
    function roomCodeACB() { return model.code; },
    function subscribeACB(code) {
      stopRoom?.();
      if (!code) {
        stopRoom = null;
        return;
      }
      const reportError = reportRoomError();
      stopRoom = sync.watchRoom(code, model.receiveRoom, function roomReadFailedACB(error) {
        if (model.code !== code) return;
        if (model.seatRestore === "checking") model.failSeatRestore("retry");
        else reportError(error);
      });
    },
  );
  let voteTimer;
  let voteSchedule = 0;
  const stopVoteTimer = reaction(
    function voteDeadlineACB() {
      const { liveMatch, votedRound } = model;
      if (!model.actionHostEpoch || !votedRound) return null;
      const { phase, activeRoundId } = liveMatch;
      if (!VOTE_PHASES.includes(phase)) return null;
      let deadline = 0;
      if (model.voteRosterReady) {
        if (phase === "voting" && !tallyBallot(votedRound, model.currentBallots).allVoted) deadline = votedRound.voteClosesAt;
        if (phase === "modeIntro") deadline = votedRound.modeIntroEndsAt;
        if (phase === "countdown") deadline = votedRound.countdownEndsAt;
      }
      return [activeRoundId, phase, deadline, deadline ? model.voteClockOffset : 0];
    },
    function scheduleVoteTransitionACB(transition) {
      clearTimeout(voteTimer);
      const schedule = ++voteSchedule;
      if (!transition) return;
      const [, phase, deadline, offset] = transition;
      // Allow for small estimation errors at server deadlines. An all-voted ballot can close immediately.
      const delay = deadline ? Math.max(0, deadline - Date.now() - offset + 150) : 0;
      let retries = 0;
      async function advanceACB() {
        if (deadline && (phase === "modeIntro" || phase === "countdown")) {
          // Firebase checks the deadline against server time. Refresh the estimate before writing a timed phase.
          const latestOffset = await sync.serverOffset().catch(function keepOffsetACB() { return offset; });
          if (schedule !== voteSchedule) return;
          if (latestOffset !== offset) {
            // Updating the offset reschedules this phase without changing the saved vote result.
            model.setVoteClockOffset(latestOffset);
            return;
          }
        }
        const committed = await model.advanceRoundVote();
        if (!committed && schedule === voteSchedule && retries < 3) {
          retries += 1;
          voteTimer = setTimeout(advanceACB, 500);
        }
      }
      voteTimer = setTimeout(advanceACB, delay);
    },
    {
      equals(first, second) {
        return first?.[0] === second?.[0] && first?.[1] === second?.[1] && first?.[2] === second?.[2] && first?.[3] === second?.[3];
      },
    },
  );
  let countdownTimer;
  const stopCountdownClock = reaction(
    function countdownVisibleACB() {
      // The TV and the phones show the same seconds left before the round.
      const introClock = model.liveMatch?.phase === "modeIntro";
      const rematchClock = model.rematchVoteClosesAt > model.countdownTime;
      return !model.reconnectingHost && (introClock || rematchClock || model.countdownInputPaused
        || (model.liveMatch?.phase === "playing" && model.goUntil > model.countdownTime) || model.roundResumed);
    },
    function updateCountdownClockACB(visible) {
      clearInterval(countdownTimer);
      if (!visible) return;
      model.updateCountdownTime();
      countdownTimer = setInterval(model.updateCountdownTime, 100);
    },
  );
  const stopRematchClock = reaction(
    function rematchVotesACB() { return model.role === "host" ? model.rematchVoteState : "none"; },
    model.timeRematchVote,
  );
  // Phone: after a vote for new teams, everyone picks a side again. Only the change itself counts, so a reload in the
  // lobby never undoes a side the player has picked since.
  const stopNewTeams = reaction(
    function playerPhaseACB() { return model.role === "player" ? model.liveMatch?.phase : null; },
    function leaveOldTeamACB(phase, previousPhase) {
      if (previousPhase === "results" && phase === "lobby" && model.newTeamsLead) model.pickSide("center");
    },
  );
  let testExpiry;
  const stopTestExpiry = reaction(
    function expiryACB() { return model.room?.testRun?.expiresAt; },
    function scheduleExpiryACB(expiresAt) {
      clearTimeout(testExpiry);
      if (expiresAt) testExpiry = setTimeout(model.updateTestTime, Math.max(0, expiresAt - Date.now()));
    },
  );
  const stopInput = reaction(
    function connectionAndRoomACB() {
      const hostOnline = model.role === "player" ? model.room?.hostOnline : undefined;
      const epoch = model.role === "player" ? model.room?.hostInputEpoch : undefined;
      return [model.code, model.role, model.connected, model.user?.uid, hostOnline, epoch, model.inputResets];
    },
    async function registerPresenceACB([code, role, connected, uid, hostOnline, epoch]) {
      const registration = ++inputRegistration;
      // Keep the last connected input location in case a queued write replays after reconnecting.
      if (!connected) return;
      const next = code && role === "player" && uid ? { code, uid } : null;
      // The host's delete already removed the old input record.
      if (previousInput && previousInput.code !== model.closedRoomCode && previousInput.code !== model.removedRoomCode
        && (previousInput.code !== next?.code || previousInput.uid !== next?.uid)
        && previousInput.uid === uid) {
        sync.clearInput(previousInput.code, uid).catch(reportRoomError());
      }
      previousInput = next;
      try {
        if (code && role === "host") {
          await sync.trackHostConnection(code);
          if (registration === inputRegistration) model.hostPresenceRestored();
          return;
        }
        if (!next || hostOnline === undefined) return;
        if (!hostOnline) {
          await sync.clearInput(code, uid);
          return;
        }
        // Schedule server cleanup before accepting movement, including after reconnecting.
        await sync.trackInputDisconnect(code, uid);
        if (registration !== inputRegistration) return;
        await sync.openInput(code, uid, epoch);
        if (registration === inputRegistration) model.setInputReady();
      } catch (error) {
        if (registration === inputRegistration) model.setError(error);
      }
    },
    // Steering snapshots replace the room object even when the host's presence has not changed.
    {
      equals(first, second) {
        return first.every(function sameValueCB(value, index) { return value === second[index]; });
      },
    },
  );

  let holdSignal;
  const stopHoldSignal = reaction(
    function holdingStickACB() { return model.role === "player" && model.inputReady && model.stick !== "idle"; },
    function signalHoldACB(holding) {
      clearInterval(holdSignal);
      if (!holding) return;
      function sendSignalACB() {
        // Older database rules refuse the signal. Steering still works, so stop quietly until the next press.
        sync.keepStickHeld(model.code, model.user.uid).catch(function stopSignalACB() { clearInterval(holdSignal); });
      }
      sendSignalACB();
      holdSignal = setInterval(sendSignalACB, HOLD_SIGNAL_MS);
    },
  );
  let holdCheck;
  const stopHoldCheck = reaction(
    function someoneSteeringACB() { return model.role === "host" && model.steering.some(Boolean); },
    function checkHoldsACB(steering) {
      clearInterval(holdCheck);
      if (steering) holdCheck = setInterval(model.releaseSilentInputs, HOLD_CHECK_MS);
    },
  );

  return {
    model,
    dispose() {
      stopHoldSignal();
      clearInterval(holdSignal);
      stopHoldCheck();
      clearInterval(holdCheck);
      stopConnection();
      stopServerOffset();
      stopRoom?.();
      stopRoomReaction();
      stopVoteTimer();
      voteSchedule += 1;
      clearTimeout(voteTimer);
      stopCountdownClock();
      stopRematchClock();
      stopNewTeams();
      clearInterval(countdownTimer);
      stopTestExpiry();
      clearTimeout(testExpiry);
      stopAuth();
      stopRestore();
      stopSeatRestore();
      stopSavedRoom();
      stopInput();
      inputRegistration += 1;
      const uid = model.user?.uid;
      if (model.connected && model.role === "player" && model.code && uid) {
        sync.clearInput(model.code, uid).catch(reportRoomError());
      }
      model.leaveRoom();
    },
  };
}
