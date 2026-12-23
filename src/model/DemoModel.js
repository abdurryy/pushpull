// Model: owns the keyboard demo state and starts the clock as a MobX side effect.
import { action, makeAutoObservable, observableRef, reaction } from "mobx";
import { ROUND_SECONDS } from "./doubleSnakeRules.js";
import { hotAppleQuarterArea } from "./hotAppleTargets.js";
import { holdSeconds } from "./hotAppleRules.js";
import { snakeLength } from "./luckyBoxRules.js";
import { roundWeather } from "./demoWeather.js";
import { CHECKPOINT_CHASE, DOUBLE_SNAKE, getRoundMode, listRoundModes } from "./roundModes.js";
import { countRoundApples, sharedRoundResult, summarizeRound } from "./roundResults.js";
import { DEFAULT_MATCH_LENGTH, MATCH_LENGTHS, MATCH_PRESETS, createMatchSeries, getMatchPreset, nextPlaylistMode, recordMatchRound, summarizeMatch } from "./matchRules.js";
import { buildPlaylist } from "./playlist.js";
import { getTieBreakQuestion } from "../api/triviaSource.js";
import { resolvePromise } from "./resolvePromise.js";
import { checkTriviaTick, newTriviaCursors } from "./triviaTieBreak.js";
import {
  advanceRoundActions, clearPendingRoundActions, grantRoundActions, keyboardTeamSeats, roundActionSnapshot, startRoundActions,
} from "./roundActions.js";
import { checkTestRound, testSticks } from "./roomTestScenario.js";
import { startTeammateStats, teammateStats } from "./teammateStats.js";
import { startTeamwork, teamworkEvents } from "./teamworkEvents.js";

export const keyGroups = [
  { player: "A1", keys: ["W", "A", "S", "D"], codes: ["KeyW", "KeyA", "KeyS", "KeyD"] },
  { player: "A2", keys: ["T", "F", "G", "H"], codes: ["KeyT", "KeyF", "KeyG", "KeyH"] },
  { player: "B1", keys: ["I", "J", "K", "L"], codes: ["KeyI", "KeyJ", "KeyK", "KeyL"] },
  { player: "B2", keys: ["↑", "←", "↓", "→"], codes: ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"] },
];
// Each player has a row of two keys, one per ability: 1 to 4 for Dash, 5 to 8 for Hook or Reach.
const actionKeys = [["Digit1", "Digit5"], ["Digit2", "Digit6"], ["Digit3", "Digit7"], ["Digit4", "Digit8"]];
export const roundActionKeys = actionKeys.flat();
export const roundActionKeyLabels = actionKeys[0].map(function labelsForSlotCB(_code, slot) {
  return actionKeys.map(function labelForPlayerCB(keys) { return keys[slot].replace(/^(Digit|Key)/, ""); });
});
const directionsByKey = ["up", "left", "down", "right"];
const KEPT_EVENTS = 8;
const LUCKY_NOTICE_TICKS = 18;
const RESULT_SECONDS = 10;
// In a phone match the winner screen shows this long after a round, then the race to the trophy (#639).
const ROUND_WINNER_SECONDS = 5;
const TRIVIA_COOLDOWN_MS = 5000;
// The board stays still this long (three ticks) after a crash (#664) or a fifth pickup (#669) ends the round, so everybody sees it.
export const END_PAUSE_MS = 1200;

// True when two teammates choose different directions, so their snake stops.
function sticksCancel(combineSticks, first, second) {
  return Boolean(first && second && combineSticks && !combineSticks(first, second));
}

function outcomeEvent(outcome) {
  return outcome === "tie" ? { kind: "tie" } : { kind: "win", team: outcome };
}

// True when a crash ended the round, so the board should stay up for a moment first.
function endedByCrash(round) {
  return round.endCause?.kind === "crash" || round.endCause?.kind === "headOn";
}

// True when a team's fifth apple or checkpoint ended the round.
function endedByFive(round) {
  return round.endCause?.kind === "orchardFive" || round.endCause?.kind === "checkpointFinish";
}

export function makeDemoModel(findMode = getRoundMode, fetchQuestion = getTieBreakQuestion) {
  return makeAutoObservable({
    round: null,
    modeId: null,
    roundActions: null,
    keyboardPresses: [],
    heldActionKeys: [],

    get mode() { return findMode(this.modeId); },

    get switcherooCue() {
      const phase = this.mode?.switcherooPhase;
      if (!phase || !this.playing) return null;
      return { a: phase(this.round, "a", this.ticks), b: phase(this.round, "b", this.ticks) };
    },

    get switcherooDisplay() {
      const cue = this.switcherooCue;
      if (!cue) return null;
      return Object.fromEntries(Object.entries(cue).map(([team, phase]) => [
        team,
        {
          ...phase,
          warningSeconds: phase.switchAtTick === null
            ? null
            : Math.ceil((phase.switchAtTick - this.ticks) * this.mode.tickMs / 1000),
        },
      ]));
    },

    get actionSnapshot() {
      if (!this.roundActions || this.testId) return null;
      const snapshot = roundActionSnapshot(this.roundActions, this.ticks, this.events);
      const switcherooCue = this.switcherooCue;
      return { ...snapshot, active: this.playing, ...(switcherooCue && { switcherooCue }) };
    },
    pressed: [],
    seconds: ROUND_SECONDS,
    deadline: 0,
    pausedAt: null,
    roundNumber: 0,
    lastCheckpointCourse: null,
    remoteRoom: null,
    interruptedRoomRound: null,
    restoredRoomRound: null,
    matchLength: null,
    matchSetup: null,
    matchPlaylistSetup: null,
    matchSeries: null,
    testId: null,
    regularScore: undefined,
    ticks: 0,
    weather: null,
    events: [],
    // What each team's two players did last tick, for the tug and in-sync moments (#149).
    teamwork: startTeamwork(),
    // What each player has done this round, for their own points (#680).
    playerStats: startTeammateStats(),
    eventCount: 0,
    luckyResult: null,
    crashed: [],
    appleCounts: { a: 0, b: 0 },
    resultsUntil: 0,
    endPauseUntil: 0,
    resultSeconds: 0,
    autoVoteRequested: false,
    nextWeatherSource: null,
    roundForecast: null,
    triviaPromiseState: {},
    triviaRetryAt: 0,
    triviaRetrySeconds: 0,
    triviaQueued: false,
    triviaRematch: false,
    triviaCursors: newTriviaCursors(),
    soundOn: true,

    get playing() {
      return Boolean(this.round && !this.round.outcome);
    },

    get canPauseMatch() {
      const room = this.remoteRoom;
      return Boolean(this.playing && !this.testId && room?.actionHostEpoch
        && room.liveMatch?.activeRoundId === this.roundActions?.id);
    },

    get matchPaused() {
      const room = this.remoteRoom;
      return Boolean(this.playing && (room?.roundPaused || room?.pauseRequest === "paused"));
    },

    pauseMatch() {
      if (this.canPauseMatch) return this.remoteRoom.setRoundPaused(true);
    },

    resumeMatch() {
      if (this.canPauseMatch) return this.remoteRoom.setRoundPaused(false);
    },

    syncPauseClock(paused, now) {
      if (paused) {
        this.pausedAt = now;
        this.seconds = Math.max(0, Math.ceil((this.deadline - now) / 1000));
        this.roundActions = clearPendingRoundActions(this.roundActions);
      } else if (this.pausedAt !== null) {
        if (this.playing) this.deadline += now - this.pausedAt;
        this.pausedAt = null;
      }
    },

    // True while the board shows the crash or the fifth pickup that ended the round, before the results or trivia open.
    get endPaused() {
      return Boolean(this.endPauseUntil);
    },

    get roundResult() {
      return this.testId || this.endPaused ? null : summarizeRound(this.round, this.appleCounts, this.teamwork);
    },

    // True while the TV shows who won the round and why. Keyboard play keeps it for all ten seconds. A phone match
    // switches to the race after five seconds, but only the room's Ready rule opens the vote (#646, #639).
    get showsRoundWinner() {
      if (!this.remoteRoom) return true;
      return this.resultSeconds > RESULT_SECONDS - ROUND_WINNER_SECONDS;
    },

    // Both snakes' lengths for the round winner picture (#635). endCause only has them when length decided the round.
    get snakeLengths() {
      if (!this.round) return null;
      return { a: snakeLength(this.round.a), b: snakeLength(this.round.b) };
    },

    // The finished match for the summary screen, or null while the match is still running (#99).
    get matchSummary() {
      return this.pendingTie ? null : summarizeMatch(this.matchSeries);
    },

    get pendingTie() {
      return this.roundResult?.winner === null && !this.resultsUntil;
    },

    get canAcceptTie() {
      return this.pendingTie && Boolean(this.triviaPromiseState.error);
    },

    get nextForecast() {
      return this.nextWeatherSource ? this.nextWeatherSource() : this.roundForecast;
    },

    get nextRoundWeather() {
      return this.mode ? roundWeather(this.nextForecast, this.mode.weather) : null;
    },

    // What a reload of the TV should bring back for the hosted room: the completed score and round number,
    // and whether a round was running. A running round then ends without a point, as after a lost connection (#92).
    get roomProgress() {
      const code = this.remoteRoom?.code;
      // During the end pause the round has a result but no recorded match score yet, so nothing new is saved.
      if (!code || this.testId || this.endPaused) return null;
      if (this.interruptedRoomRound?.code === code) return { ...this.interruptedRoomRound, interrupted: true };
      if (!this.round) return null;
      const finished = Boolean(this.round.outcome && !this.pendingTie);
      const progress = { code, score: this.round.score, roundNumber: this.roundNumber - Number(!finished), interrupted: !finished };
      if (this.matchSeries) {
        progress.series = this.matchSeries;
        if (!finished) progress.activeRoundId = this.roundActions.id;
      }
      return progress;
    },

    get inputs() {
      if (this.testId && this.playing) return testSticks(this.ticks);
      if (this.remoteRoom) return this.remoteRoom.steering;
      const latestFirst = this.pressed.slice().reverse();
      return keyGroups.map(function directionForPlayerCB(group) {
        const key = latestFirst.find(function isPlayerKeyCB(code) { return group.codes.includes(code); });
        return directionsByKey[group.codes.indexOf(key)] || null;
      });
    },

    get teamACancelled() {
      const [first, second] = this.teamInputs.a;
      return sticksCancel(this.mode?.combineSticks, first, second);
    },

    // The board's view of the round: each snake with its team, whether it crashed, where its team is
    // steering right now (its eyes look there before the next tick) and whether the teammates pull apart.
    get boardSnakes() {
      const { round, mode } = this;
      const crashed = this.crashed;
      const inputs = this.teamInputs;
      if (!round) return [];
      return ["a", "b"].map(function snakeForTeamCB(team) {
        const snake = round[team];
        const [first, second] = inputs[team];
        return {
          team,
          ...snake,
          crashed: crashed.includes(team),
          looking: snake.frozenTicks ? snake.heading : mode.combineSticks(first, second, snake.heading) || snake.heading,
          torn: !snake.frozenTicks && sticksCancel(mode.combineSticks, first, second),
        };
      });
    },

    // A mode with a special apple names its kind, so the board draws it differently (#148).
    get boardApples() {
      const apple = this.round?.apple;
      if (!apple) return [];
      const kind = this.mode?.appleKind;
      return [kind ? { ...apple, kind } : apple];
    },

    // The crate carries the mode's kind: a Lucky Box or the Orchard Sprint refill crate.
    get boardBox() {
      const box = this.round?.box;
      return box ? { ...box, kind: this.mode?.crate } : null;
    },

    // Hot Apple: who carries the apple, the ticks left before standing still drops it, and both teams' totals.
    get boardAppleHold() {
      const limit = this.mode?.idleDropTicks;
      if (!limit || !this.round) return null;
      const { carrier, idleTicks, holds, target, lastDrop, dropPending } = this.round;
      return {
        team: carrier, ticksLeft: limit - idleTicks, limit, seconds: holdSeconds(holds),
        target: target ? { ...target, area: hotAppleQuarterArea(target.quarter) } : null,
        lastDrop, waitingForApple: Boolean(dropPending),
      };
    },

    // Every checkpoint still to clear, with its label and whether it is next, from the mode's rules.
    get boardCheckpoints() {
      const markers = this.mode?.checkpointMarkers;
      return markers && this.round?.progress ? markers(this.round) : [];
    },

    get boardWeatherCues() {
      if (!this.playing || !this.weather || !this.mode?.weatherCues) return null;
      return this.mode.weatherCues({
        weather: this.weather,
        round: this.round,
        inputs: this.teamInputs,
        checkpoints: this.boardCheckpoints,
        switcheroo: this.switcherooCue,
      });
    },

    // Show effective board directions while playing. Trivia still reads the physical sticks.
    get teamInputs() {
      const inputs = this.inputs;
      const steering = this.playing ? this.mode?.steeringInputs?.(this.round, inputs, this.ticks) : null;
      const [a1, a2, b1, b2] = steering ?? inputs;
      return { a: [a1, a2], b: [b1, b2] };
    },

    get teamStopReasons() {
      if (!this.round) return null;
      const { a, b } = this.round;
      if (!a.waitingForSpawn && !b.waitingForSpawn) return null;
      return {
        a: a.waitingForSpawn ? "waiting-for-spawn" : null,
        b: b.waitingForSpawn ? "waiting-for-spawn" : null,
      };
    },

    get teamBCancelled() {
      const [first, second] = this.teamInputs.b;
      return sticksCancel(this.mode?.combineSticks, first, second);
    },

    setMatchLength(bestOf, code) {
      if (!MATCH_LENGTHS.includes(bestOf) || this.matchSettingsFor(code).locked) return;
      if (code) {
        this.matchSetup = { code, bestOf, presetId: this.presetFor(code)?.id };
      } else {
        this.matchLength = bestOf;
      }
    },

    configuredMatchLength(code) {
      return code && this.matchSetup?.code === code ? this.matchSetup.bestOf : this.matchLength;
    },

    get presetOptions() {
      return MATCH_PRESETS.map(function optionCB(preset) {
        const mode = preset.featuredModeId ? findMode(preset.featuredModeId) ?? findMode(DOUBLE_SNAKE) : null;
        return { ...preset, modeLabel: mode?.label };
      });
    },

    presetFor(code) {
      if (!code) return null;
      if (this.matchSetup?.code === code) return getMatchPreset(this.matchSetup.presetId);
      const series = this.seriesForRoom(code);
      return getMatchPreset(series?.presetId);
    },

    applyPreset(id, code) {
      const preset = getMatchPreset(id);
      if (!code || !preset || this.matchSettingsFor(code).locked) return;
      this.matchSetup = { code, bestOf: preset.bestOf, presetId: id };
    },

    setMatchPlaylist(code, options) {
      if (!code || this.matchSettingsFor(code).locked) return false;
      if (options === null) {
        if (this.matchPlaylistSetup?.code === code) this.matchPlaylistSetup = null;
        return true;
      }
      const seed = options?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
      const playlist = buildPlaylist({ seed, modeIds: options?.modeIds });
      if (!playlist.length) return false;
      const format = options?.modeIds ? "mixed" : "surprise";
      this.matchPlaylistSetup = { code, format, seed, playlist };
      return true;
    },

    chooseMatchFormat(code, format) {
      if (format === "vote") return this.setMatchPlaylist(code, null);
      if (format === "surprise") return this.setMatchPlaylist(code, {});
      if (format === "mixed") {
        return this.setMatchPlaylist(code, { modeIds: listRoundModes().map(function modeIdCB(mode) { return mode.id; }) });
      }
      return false;
    },

    toggleMatchPlaylistMode(code, id) {
      const setup = this.playlistSetupFor(code, this.seriesForRoom(code));
      if (setup?.format !== "mixed") return false;
      const modeIds = setup.playlist.includes(id) ? setup.playlist.filter(function keepModeCB(modeId) {
        return modeId !== id;
      }) : [...setup.playlist, id];
      return this.setMatchPlaylist(code, { seed: setup.seed, modeIds });
    },

    playlistSettingsFor(code) {
      const series = this.seriesForRoom(code);
      const setup = this.playlistSetupFor(code, series);
      const scheduledModeId = nextPlaylistMode(series);
      const format = scheduledModeId ? (series.playlistFormat ?? "mixed") : (setup?.format ?? "vote");
      const nextModeLabel = findMode(scheduledModeId ?? setup?.playlist[0])?.label;
      const editableModes = setup?.format === "mixed" ? listRoundModes().map(function optionCB(mode) {
        return { id: mode.id, label: mode.label, selected: setup.playlist.includes(mode.id) };
      }) : [];
      return { format, nextModeLabel, editableModes };
    },

    seriesForRoom(code) {
      return this.savedRoundFor(code)?.series ?? (this.remoteRoom?.code === code ? this.matchSeries : null);
    },

    playlistSetupFor(code, series) {
      if (!code || (series && !series.winner)) return null;
      return this.matchPlaylistSetup?.code === code ? this.matchPlaylistSetup : null;
    },

    openMatchVote(room, forecast, previousModeId) {
      const { code } = room;
      const preset = this.presetFor(code);
      const featuredModeId = preset ? preset.featuredModeId : previousModeId;
      const bestOf = this.matchSettingsFor(code).bestOf;
      const series = this.seriesForRoom(code);
      const setup = this.playlistSetupFor(code, series);
      const scheduledModeId = nextPlaylistMode(series) ?? setup?.playlist[0] ?? null;
      const opening = room.openRoundVote(preset?.useWeather === false ? null : forecast,
        featuredModeId, null, null, bestOf, scheduledModeId);
      if (!setup) return opening;
      return Promise.resolve(opening).then(action(function saveOpeningPlaylistACB(opened) {
        if (opened && room.code === code && this.matchPlaylistSetup === setup) {
          // A reload during the first confirmation should keep the entire queue.
          const plannedSeries = createMatchSeries(bestOf, setup.playlist, setup.format);
          if (preset) plannedSeries.presetId = preset.id;
          const progress = { code, series: plannedSeries, score: plannedSeries.score, roundNumber: 0 };
          this.restoreRoomProgress(progress);
          this.matchPlaylistSetup = null;
          room.setMatchProgress?.(progress);
        }
        return opened;
      }.bind(this)));
    },

    startRound(modeId, weatherResult, remoteRoom = null, nextWeatherSource = null, votedRoundId = null) {
      const mode = findMode(modeId);
      if (!mode || this.playing || this.endPaused || this.pendingTie) return;
      if (remoteRoom && !remoteRoom.canStart) return;
      const test = remoteRoom?.activeTest;
      if (test && test.phase !== "ready") return;
      const rematch = Boolean(!test && votedRoundId && remoteRoom?.votedRound?.rematchOf);
      const series = remoteRoom && !test ? this.seriesForRoom(remoteRoom.code) : null;
      const setup = !test && !rematch ? this.playlistSetupFor(remoteRoom?.code, series) : null;
      const playlist = setup?.playlist;
      const scheduledModeId = rematch ? null : nextPlaylistMode(series) ?? playlist?.[0];
      if (scheduledModeId && modeId !== scheduledModeId) return;
      if (!test && remoteRoom?.claimVotedRound && !remoteRoom.claimVotedRound(votedRoundId, modeId)) return;
      const savedRound = remoteRoom ? this.savedRoundFor(remoteRoom.code) : null;
      const sameRoom = Boolean(remoteRoom && remoteRoom.code === this.remoteRoom?.code);
      const preset = remoteRoom && !test ? this.presetFor(remoteRoom.code) : null;
      if (remoteRoom && !test) {
        if (savedRound) this.matchSeries = savedRound.series ?? null;
        const completed = this.matchSeries?.winner;
        if (rematch || (!savedRound && !sameRoom) || completed || (!this.matchSeries && playlist)) {
          const rematchBestOf = rematch ? this.matchSeries?.bestOf : null;
          const bestOf = remoteRoom.votedRound?.bestOf ?? rematchBestOf ?? this.configuredMatchLength(remoteRoom.code)
            ?? (completed ? this.matchSeries.bestOf : preset?.bestOf ?? DEFAULT_MATCH_LENGTH);
          this.matchSeries = createMatchSeries(bestOf, playlist, setup?.format);
          if (playlist || (rematch && this.matchPlaylistSetup?.code === remoteRoom.code)) this.matchPlaylistSetup = null;
          if (preset) this.matchSeries.presetId = preset.id;
          this.matchLength = null;
        }
        this.interruptedRoomRound = null;
        this.restoredRoomRound = null;
      } else if (!test) {
        this.matchSeries = null;
      }
      this.remoteRoom = remoteRoom;
      this.testId = test?.id ?? null;
      this.clearKeys();
      this.resetResults();
      this.events = [];
      this.modeId = mode.id;
      this.roundActions = startRoundActions(votedRoundId ?? crypto.randomUUID(), mode);
      this.seconds = mode.seconds;
      this.deadline = performance.now() + mode.seconds * 1000;
      this.pausedAt = null;
      this.ticks = 0;
      const forecast = preset?.useWeather === false ? null : weatherResult;
      this.weather = test ? null : roundWeather(forecast, mode.weather);
      this.roundForecast = forecast;
      this.nextWeatherSource = nextWeatherSource;
      const previousScore = savedRound?.score ?? (sameRoom || !remoteRoom ? this.regularScore : undefined);
      const score = this.matchSeries?.score ?? previousScore;
      const startingScore = test ? undefined : score;
      const random = test ? () => 0 : Math.random;
      if (mode.id === CHECKPOINT_CHASE) {
        this.round = mode.setup(startingScore, random, this.lastCheckpointCourse);
        this.lastCheckpointCourse = this.round.course.a;
      } else {
        this.round = mode.setup(startingScore, random, { weather: this.weather });
      }
      const previousIndex = savedRound?.roundNumber ?? (sameRoom || !remoteRoom ? this.roundNumber : 0);
      this.roundNumber = !test && this.matchSeries ? this.matchSeries.nextRoundIndex : previousIndex + 1;
      this.crashed = [];
      this.teamwork = startTeamwork();
      this.playerStats = startTeammateStats();
      this.luckyResult = null;
      this.appleCounts = { a: 0, b: 0 };
      this.addEvents([{ kind: "go" }]);
      if (test) remoteRoom.reportTestPhase(test.id, "cancelling");
      return true;
    },

    startRoomTest(room, id) {
      if (!room.canStart || room.activeTest?.id !== id || room.activeTest.phase !== "ready") return;
      // A test reserves an empty room. A round left running after the last player left can end here.
      if (this.playing) this.stopTestRound();
      this.startRound(DOUBLE_SNAKE, null, room);
    },

    // Gives each event a new id (the board and the sounds play each id once) and keeps only the latest few.
    addEvents(events) {
      const firstId = this.eventCount + 1;
      const numbered = events.map(function numberEventCB(event, index) {
        return { ...event, id: firstId + index };
      });
      this.eventCount += events.length;
      this.events = [...this.events, ...numbered].slice(-KEPT_EVENTS);
      const lucky = numbered.findLast(function isLuckyCB(event) { return event.outcome; });
      if (lucky) this.luckyResult = { ...lucky, until: this.ticks + LUCKY_NOTICE_TICKS };
    },

    toggleSound() {
      this.soundOn = !this.soundOn;
    },

    changeKey(code, down) {
      if ((!this.playing && !this.pendingTie) || this.remoteRoom) return;
      if (roundActionKeys.includes(code)) {
        if (this.playing) this.changeActionKey(code, down);
        return;
      }
      const index = this.pressed.indexOf(code);
      if (down && index === -1) this.pressed.push(code);
      if (!down && index !== -1) this.pressed.splice(index, 1);
    },

    changeActionKey(code, down) {
      const held = this.heldActionKeys.includes(code);
      if (!down) {
        this.heldActionKeys = this.heldActionKeys.filter(function otherKeyCB(key) { return key !== code; });
        return;
      }
      if (held) return;
      this.heldActionKeys.push(code);
      const player = actionKeys.findIndex(function playerKeyCB(keys) { return keys.includes(code); });
      const team = player < 2 ? "a" : "b";
      const slot = actionKeys[player].indexOf(code);
      const actionId = this.roundActions[team][slot]?.action.id;
      if (!actionId) return;
      this.keyboardPresses.push({
        id: crypto.randomUUID(), roundId: this.roundActions.id, modeId: this.modeId,
        team, seat: keyboardTeamSeats()[team][player % 2], actionId,
      });
    },

    clearKeys() {
      this.pressed = [];
      this.heldActionKeys = [];
      this.keyboardPresses = [];
    },

    interruptRound() {
      if ((!this.playing && !this.pendingTie) || !this.remoteRoom?.code) return;
      // Preserve the completed rounds when the board returns to the lobby.
      if (!this.testId || this.interruptedRoomRound?.code !== this.remoteRoom.code) {
        this.interruptedRoomRound = {
          code: this.remoteRoom.code,
          score: this.testId ? this.regularScore ?? { a: 0, b: 0 } : this.round.score,
          roundNumber: this.roundNumber - 1,
        };
        if (!this.testId && this.matchSeries) {
          this.matchSeries = recordMatchRound(this.matchSeries, this.roundActions.id, "interrupted", this.modeId);
          this.interruptedRoomRound.series = this.matchSeries;
        }
      }
      if (!this.testId) this.remoteRoom.finishVotedRound?.(this.roundActions.id);
      this.round = null;
      this.resetResults();
      this.roundActions = null;
      this.events = [];
      this.luckyResult = null;
      this.crashed = [];
    },

    // The score and round number the next round in this room continues from, or null for a fresh match.
    savedRoundFor(code) {
      if (this.interruptedRoomRound?.code === code) return this.interruptedRoomRound;
      if (this.restoredRoomRound?.code === code) return this.restoredRoomRound;
      return null;
    },

    // The match format the lobby shows for a room. A match that has started keeps its format until a team wins,
    // even after the host leaves the board, so the choice is locked until then.
    matchSettingsFor(code) {
      const series = this.seriesForRoom(code ?? this.remoteRoom?.code);
      const running = series && !series.winner ? series : null;
      const bestOf = running?.bestOf ?? this.configuredMatchLength(code) ?? series?.bestOf
        ?? this.presetFor(code)?.bestOf ?? DEFAULT_MATCH_LENGTH;
      return {
        options: MATCH_LENGTHS,
        bestOf,
        winsNeeded: (bestOf + 1) / 2,
        locked: Boolean(running) || this.playing || this.endPaused || this.pendingTie,
      };
    },

    // After a reload, continue the hosted match from the progress the room saved. It is kept per room code and used
    // only when that room starts a round, so a keyboard round that happens to be running can't lose it.
    restoreRoomProgress(progress) {
      if (!Number.isInteger(progress.roundNumber) || typeof progress.score?.a !== "number"
        || typeof progress.score?.b !== "number") return;
      const saved = { code: progress.code, score: { a: progress.score.a, b: progress.score.b }, roundNumber: progress.roundNumber };
      if (Array.isArray(progress.series?.results) && MATCH_LENGTHS.includes(progress.series.bestOf)) {
        let series = createMatchSeries(progress.series.bestOf);
        if (getMatchPreset(progress.series.presetId)) series.presetId = progress.series.presetId;
        for (const result of progress.series.results) series = recordMatchRound(series, result?.id, result?.outcome, result?.modeId);
        const playlist = progress.series.playlist;
        if (Array.isArray(playlist) && playlist.length) {
          const played = series.nextRoundIndex - 1;
          const start = played % playlist.length;
          // Walk the original queue from the next round before skipping unavailable modes.
          const available = [...playlist.slice(start), ...playlist.slice(0, start)].filter(findMode);
          if (available.length) {
            // Keep the first available mode at the current round index in the filtered queue.
            const offset = (available.length - played % available.length) % available.length;
            series.playlist = [...available.slice(offset), ...available.slice(0, offset)];
            series.playlistFormat = progress.series.playlistFormat;
          }
        }
        if (progress.interrupted) series = recordMatchRound(series, progress.activeRoundId, "interrupted");
        saved.series = series;
      }
      if (progress.interrupted) this.interruptedRoomRound = saved;
      else this.restoredRoomRound = saved;
    },

    leaveDemo() {
      const progress = this.roomProgress;
      if (progress?.series) this.restoreRoomProgress(progress);
      if (progress?.interrupted) this.remoteRoom.finishVotedRound?.(this.roundActions?.id);
      this.clearKeys();
      this.resetResults();
      this.remoteRoom = null;
      this.testId = null;
      this.regularScore = undefined;
      this.matchSeries = null;
      this.modeId = null;
      this.roundActions = null;
      this.round = null;
      this.seconds = ROUND_SECONDS;
      this.roundNumber = 0;
      this.weather = null;
      this.roundForecast = null;
      this.nextWeatherSource = null;
      this.luckyResult = null;
      this.appleCounts = { a: 0, b: 0 };
    },

    tick(now = performance.now()) {
      if (this.matchPaused || this.pausedAt !== null) return;
      if (!this.playing) {
        this.tickResults(now);
        return;
      }
      if (this.testId && (!this.remoteRoom.connected || this.remoteRoom.room?.hostOnline !== true
        || this.remoteRoom.activeTest?.id !== this.testId)) {
        this.stopTestRound();
        return;
      }
      this.seconds = Math.max(0, Math.ceil((this.deadline - now) / 1000));
      let accepted = [];
      let moments = [];
      let missed = [];
      if (this.seconds === 0) {
        this.round = this.mode.timeout(this.round);
      } else {
        const inputs = this.inputs;
        const seats = this.remoteRoom?.roundActionSeats ?? keyboardTeamSeats();
        const before = this.round;
        this.ticks += 1;
        if (this.luckyResult?.until <= this.ticks) this.luckyResult = null;
        // A mode that changes steering (Switcheroo) shows the actions the sticks it moves by.
        const actionInputs = this.mode.actionInputs?.(this.round, inputs, this.ticks) ?? inputs;
        const { state, accepted: actions, missed: attempts, taps } = advanceRoundActions(this.roundActions, {
          inputs: actionInputs, round: this.round, tick: this.ticks, tickMs: this.mode.tickMs,
          livePresses: Boolean(this.remoteRoom?.roundActionPresses), connectedSeats: this.remoteRoom?.roundActionConnectedSeats,
          seats,
          presses: this.remoteRoom?.roundActionPresses ?? this.keyboardPresses,
        });
        this.keyboardPresses = [];
        accepted = actions;
        missed = attempts;
        const { actionGrants, ...round } = this.mode.step(this.round, {
          inputs, weather: this.weather, tick: this.ticks, actions, wallRespawn: !this.testId,
        });
        this.round = round;
        this.appleCounts = countRoundApples(this.appleCounts, round.stepEvents);
        const respawning = round.stepEvents.filter(event => event.kind === "crash" && event.cause === "wall");
        this.roundActions = grantRoundActions(clearPendingRoundActions(state, respawning.map(event => event.team)), actionGrants);
        const teamwork = teamworkEvents(this.teamwork, this.teamInputs, round, this.mode.combineSticks, this.seconds);
        this.playerStats = teammateStats(this.playerStats, {
          seats, taps, before, round, inputs: this.teamInputs, seconds: this.seconds,
          teamwork: this.teamwork, nextTeamwork: teamwork.state,
        });
        this.teamwork = teamwork.state;
        moments = teamwork.events;
      }
      if (this.testId) {
        const phase = checkTestRound(this.round, this.ticks);
        if (phase) this.remoteRoom.reportTestPhase(this.testId, phase);
        if (phase === "failed" && this.playing) {
          this.stopTestRound();
          return;
        }
      } else if (endedByCrash(this.round) || endedByFive(this.round)) {
        this.endPauseUntil = now + END_PAUSE_MS;
      } else if (this.round.outcome) {
        this.openRoundEnd(now);
      }
      // The TV names the newest event, so a call that worked comes after the apple it helped to eat.
      const apples = this.round.stepEvents.filter(function isEatCB(event) { return event.kind === "eat"; });
      const others = this.round.stepEvents.filter(function isOtherCB(event) { return event.kind !== "eat"; });
      const events = [...missed, ...apples, ...accepted, ...others];
      this.crashed = events.filter(function isCrashCB(event) { return event.kind === "crash"; })
        .map(function teamCB(event) { return event.team; });
      // A crash says enough: the crashed team's tug or in-sync moment would only cover it.
      const crashed = this.crashed;
      events.push(...moments.filter(function notCrashedCB(moment) { return !crashed.includes(moment.team); }));
      // After a crash the win or tie event waits for the pause, so its sound and text don't hide the crash.
      // After a fifth pickup it comes at once: its jingle is the sound of the count on the board.
      if (this.round.outcome && !(this.endPaused && endedByCrash(this.round))) events.push(outcomeEvent(this.round.outcome));
      if (events.length) this.addEvents(events);
    },

    // The winner screen, or trivia after a tie.
    openRoundEnd(now) {
      if (this.pendingTie) this.startTieBreak(now);
      else this.showResults(now);
    },

    // Ends the pause once its time is up, then opens the results or trivia as after any other round.
    tickEndPause(now) {
      // The pause is three ticks long. A real tick can come a few ms early, so the nearest tick ends it.
      if (now < this.endPauseUntil - this.mode.tickMs / 2) return;
      this.endPauseUntil = 0;
      this.openRoundEnd(now);
      if (endedByCrash(this.round)) this.addEvents([outcomeEvent(this.round.outcome)]);
    },

    resetResults() {
      this.endPauseUntil = 0;
      this.resultsUntil = 0;
      this.resultSeconds = 0;
      this.autoVoteRequested = false;
      this.triviaQueued = false;
      this.triviaRematch = false;
      resolvePromise(null, this.triviaPromiseState);
    },

    showResults(now) {
      if (this.matchSeries) {
        this.matchSeries = recordMatchRound(this.matchSeries, this.roundActions.id, this.round.outcome, this.modeId);
        this.round = { ...this.round, score: this.matchSeries.score };
      }
      this.regularScore = this.round.score;
      const result = sharedRoundResult(this.round.outcome, this.appleCounts, this.teamwork, this.playerStats);
      this.remoteRoom?.publishRoundResult?.(this.roundActions.id, result);
      this.remoteRoom?.finishVotedRound?.(this.roundActions.id, Boolean(this.matchSeries?.winner), true);
      if (this.matchSeries?.winner) return;
      this.resultSeconds = RESULT_SECONDS;
      this.resultsUntil = now + RESULT_SECONDS * 1000;
    },

    playNextRound() {
      if (!this.roundResult || this.pendingTie) return;
      if (this.remoteRoom?.openRoundVote) {
        return this.openMatchVote(this.remoteRoom, this.nextForecast, this.modeId);
      }
      this.startRound(this.modeId, this.nextForecast, this.remoteRoom, this.nextWeatherSource);
    },

    // After a TV reload no round has run on this screen, so the room comes from the caller.
    rematch(room = this.remoteRoom) {
      if (room?.rematch) {
        const preset = this.presetFor(room.code);
        return room.rematch(preset?.useWeather === false ? null : this.nextForecast);
      }
      return this.playNextRound();
    },

    // Does what the phones voted for after a match (#640). "Try again" calls it again after an error.
    startVotedChoice(room) {
      if (!room.rematchDecision) {
        // The phones are still voting, so only the error goes away and the vote goes on.
        room.clearError();
        return false;
      }
      return room.rematchDecision === "shuffle" ? room.endMatch() : this.rematch(room);
    },

    // The finished match on the results screen. After a TV reload the room's saved match still has it.
    finishedMatchFor(room) {
      if (this.matchSummary || !room?.rematchResult) return this.matchSummary;
      return summarizeMatch(this.seriesForRoom(room.code));
    },

    startTieBreak(now, rematch = false) {
      this.clearKeys();
      this.triviaCursors = newTriviaCursors();
      this.triviaRematch = rematch;
      this.triviaQueued = true;
      resolvePromise(null, this.triviaPromiseState);
      this.tickTrivia(now);
    },

    retryTieBreak(now = performance.now()) {
      if (!this.pendingTie || now < this.triviaRetryAt) return;
      const { promise, error } = this.triviaPromiseState;
      if (promise && !error) return;
      this.startTieBreak(now, this.triviaRematch);
    },

    acceptTie(now = performance.now()) {
      if (!this.canAcceptTie) return;
      this.resetResults();
      this.showResults(now);
    },

    tickTrivia(now) {
      this.triviaRetrySeconds = Math.max(0, Math.ceil((this.triviaRetryAt - now) / 1000));
      if (this.triviaQueued && this.triviaRetrySeconds === 0) this.requestTrivia(now);
      const question = this.triviaPromiseState.data;
      if (!question) return;
      const { cursors, correct } = checkTriviaTick(this.triviaCursors, this.teamInputs, question);
      this.triviaCursors = cursors;
      if (correct.length === 2) this.startTieBreak(now, true);
      if (correct.length === 1) this.finishTieBreak(correct[0], now);
    },

    requestTrivia(now) {
      this.triviaQueued = false;
      this.triviaRetryAt = now + TRIVIA_COOLDOWN_MS;
      this.triviaRetrySeconds = TRIVIA_COOLDOWN_MS / 1000;
      const request = Promise.resolve().then(fetchQuestion).catch(action((error) => {
        if (error.code === "rate-limit" && this.triviaPromiseState.promise === request) {
          this.triviaRetryAt = performance.now() + TRIVIA_COOLDOWN_MS;
          this.triviaRetrySeconds = TRIVIA_COOLDOWN_MS / 1000;
        }
        throw error;
      }));
      resolvePromise(request, this.triviaPromiseState);
    },

    finishTieBreak(winner, now) {
      if (!this.pendingTie) return;
      const score = { ...this.round.score, [winner]: this.round.score[winner] + 1 };
      this.round = { ...this.round, score, outcome: winner };
      this.showResults(now);
      this.addEvents([outcomeEvent(winner)]);
    },

    tickResults(now) {
      if (this.endPaused) {
        this.tickEndPause(now);
      } else if (this.pendingTie) {
        this.tickTrivia(now);
      } else if (this.resultsUntil) {
        // Counts down in both cases. In a phone match it only switches the winner screen to the race.
        this.resultSeconds = Math.max(0, Math.ceil((this.resultsUntil - now) / 1000));
        if (this.remoteRoom?.openRoundVote) {
          if (!this.remoteRoom.canOpenVote || this.autoVoteRequested || this.remoteRoom.error) return;
          this.autoVoteRequested = true;
          Promise.resolve(this.playNextRound()).then(action(function voteFinishedACB() {
            this.autoVoteRequested = false;
          }.bind(this)));
          return;
        }
        if (this.resultSeconds) return;
        this.playNextRound();
      }
    },

    stopTestRound() {
      this.round = null;
      this.roundActions = null;
      this.testId = null;
      this.seconds = ROUND_SECONDS;
      this.crashed = [];
    },
  }, {
    // The mode rules always return a new round and never change one in place, so MobX only has to notice the new
    // object. Without this, every tick copied the whole round into deep observables, about a fifth of its time (#518).
    round: observableRef,
  }, { autoBind: true });
}

export const demoModel = makeDemoModel();

// True when two saved progress records hold the same score, round number and interruption (or both are null).
function sameProgress(first, second) {
  return first?.code === second?.code && first?.roundNumber === second?.roundNumber
    && first?.interrupted === second?.interrupted
    && first?.series === second?.series && first?.activeRoundId === second?.activeRoundId
    && first?.score.a === second?.score.a && first?.score.b === second?.score.b;
}

// True when two match formats are for the same room, length and lock (or both are null).
function sameFormat(first, second) {
  return first?.code === second?.code && first?.bestOf === second?.bestOf && first?.locked === second?.locked;
}

// Side effects between the rounds and the hosted room: save the progress whenever it changes,
// and take it back once the room reopens after a reload. index.jsx connects this once.
export function connectRoomProgress(room, game = demoModel, readWeather = () => game.nextForecast) {
  const stopSaving = reaction(
    function progressACB() { return game.roomProgress; },
    function saveProgressACB(progress) {
      if (progress) room.setMatchProgress(progress);
    },
    // The round changes every tick. Save only when the score, round number or interruption changes.
    { equals: sameProgress },
  );
  const stopRestoring = reaction(
    function restoredProgressACB() { return room.restoredProgress; },
    function restoreProgressACB(progress) {
      if (progress) game.restoreRoomProgress(progress);
    },
  );
  // A reloaded TV has no local results screen to tick. Let the same Ready rule resume the match.
  const stopRestoredReady = reaction(
    function restoredReadyACB() {
      return room.awaitingRoundReady && room.canOpenVote && !room.error && game.remoteRoom !== room
        ? room.liveMatch.activeRoundId : null;
    },
    function openRestoredVoteACB(id) {
      if (id) game.openMatchVote(room, readWeather(), room.winningModeLabel);
    },
  );
  // Save the TV's match format to the room so the phones can show it. The lobby still only calls setMatchLength.
  const stopFormat = reaction(
    function formatACB() {
      if (room.role !== "host" || !room.code) return null;
      const { bestOf, locked } = game.matchSettingsFor(room.code);
      return { code: room.code, bestOf, locked };
    },
    function saveFormatACB(format) {
      if (format) room.publishMatchFormat(format.bestOf, format.locked);
    },
    { equals: sameFormat },
  );
  return function disconnectACB() {
    stopSaving();
    stopRestoring();
    stopRestoredReady();
    stopFormat();
  };
}

// TV: starts what the phones voted for as soon as the vote is over. An error stops it, so it never retries by itself.
// index.jsx connects this once.
export function connectRematchVote(room, game = demoModel) {
  return reaction(
    function readyChoiceACB() {
      if (room.error) return null;
      const canStart = room.rematchDecision === "shuffle" ? room.canEndMatch : room.canRematch;
      return canStart ? room.rematchDecision : null;
    },
    function startChoiceACB(choice) {
      if (choice) game.startVotedChoice(room);
    },
  );
}

export function connectMatchPause(game, now = () => performance.now()) {
  return reaction(
    function readPauseACB() { return game.matchPaused; },
    function pauseClockACB(paused) { game.syncPauseClock(paused, now()); },
  );
}

let clock;
const stopPauseClock = connectMatchPause(demoModel);
const stopHostRecovery = reaction(
  function readHostRecoveryACB() {
    return (demoModel.playing || demoModel.pendingTie) && Boolean(demoModel.remoteRoom?.code) && demoModel.remoteRoom.reconnectingHost;
  },
  function interruptOnHostLossACB(reconnecting) {
    if (reconnecting) demoModel.interruptRound();
  },
);
const stopClock = reaction(
  function readPlayingACB() { return demoModel.playing || demoModel.endPaused || Boolean(demoModel.roundResult); },
  function syncClockACB(playing) {
    clearInterval(clock);
    if (playing) clock = setInterval(demoModel.tick, demoModel.mode.tickMs);
  },
);

export function connectRoundActionSync(model) {
  // Publish only when the slots or the latest action events change.
  let publishedRoom;
  return reaction(
    function readActionsACB() {
      const room = model.remoteRoom;
      return room?.actionHostEpoch && model.actionSnapshot
        ? { code: room.code, epoch: room.actionHostEpoch, snapshot: model.actionSnapshot }
        : null;
    },
    function syncActionsACB(next, previous) {
      const room = model.remoteRoom;
      if (previous && previous.code !== next?.code) publishedRoom?.publishRoundActions(null, previous.epoch);
      if (next) room.publishRoundActions(next.snapshot, next.epoch);
      publishedRoom = next ? room : null;
    },
    {
      equals(first, second) {
        return JSON.stringify(first) === JSON.stringify(second);
      },
    },
  );
}

const stopActionSync = connectRoundActionSync(demoModel);

if (import.meta.hot) {
  import.meta.hot.dispose(function stopClockACB() {
    clearInterval(clock);
    stopHostRecovery();
    stopPauseClock();
    stopClock();
    stopActionSync();
  });
}
