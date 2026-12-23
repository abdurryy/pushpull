// Model (application state): all the data the app needs, and one method per user action.
// index.jsx makes it reactive with MobX, which turns every method below into a MobX action.
import { action } from "mobx";
import { ROUNDS_FOR_SCORE, averagePoints, roundPoints, scoreRounds } from "./playerScore.js";
import { bestTitle, pickTitles, titleNumbers } from "./playerTitles.js";
import { resolvePromise } from "./resolvePromise.js";
import { getRoundMode, roundModeLabel } from "./roundModes.js";
import { makeSnakePart, randomSnake, snakeFromText, snakeToText } from "./snakeParts.js";
import { getLocalWeather, getWeatherForPlace, searchPlaces } from "../api/weatherSource.js";

// How many of the latest games the profile lists.
const RECENT_MATCHES = 5;

function profileName(value) {
  if (typeof value !== "string") return "";
  const name = value.trim().replace(/[\r\n\u2028\u2029]+/g, " ");
  let shortened = "";
  // Iterate whole code points while retaining Firebase's existing string length limit.
  for (const character of name) {
    if (shortened.length + character.length > 80) break;
    shortened += character;
  }
  return shortened.trimEnd();
}

function profileAvatar(value) {
  const httpsUrl = /^https:\/\/[^/\s?#]+\S*$/i;
  return typeof value === "string" && value.length <= 512 && httpsUrl.test(value) ? value : null;
}

export const model = {
  // Signed-in player as plain data ({ uid, name, photoUrl }), or null when signed out.
  user: null,
  // False until Firebase has told us whether someone is signed in, so views don't flash "signed out".
  authChecked: false,
  // Progress of the latest sign-in or sign-out attempt, so the login view can show "Signing in…" and errors.
  authPromiseState: {},

  profile: null,
  profileLoadStatus: "idle",
  profileSaveStatus: "idle",
  profileRetry: 0,
  // True when the account had a saved profile at sign-in, so we know the player has been here before.
  hadSavedProfile: false,
  // The snake the player is making right now: { hat, eyes, mouth, skin, extra } as in snakeParts.js, or null.
  snakeDraft: null,
  // True while a player who already has a snake is changing it.
  snakeMakerOpen: false,
  // The latest one-off message, shown as a pill on top of the screen: { text, leaving }, or null.
  notification: null,
  // The ten best players, one row each: { id, displayName, snake, score, titleNumbers }.
  leaderboard: [],
  leaderboardStatus: "idle",
  leaderboardRetry: 0,

  // The player's finished room rounds, one row per round: { id, modeId, team, outcome, finishedAt, teamApples,
  // teamCancellations }, and since #680 also { counts, teammate }. The status is "idle", "loading", "loaded", "error" (couldn't load) or "unsaved".
  matchHistory: [],
  matchHistoryStatus: "idle",
  matchHistoryRetry: 0,

  cityQuery: "",
  placeSearchState: {},
  selectedWeatherPlaceId: null,
  weatherPromiseState: {},
  // The weather where the host is, found from the IP address when the TV lobby opens.
  localWeatherPromiseState: {},
  // The mode the TV host is reading about in the mode picker (#136). Players still vote on the round's mode.
  pickedModeId: "double-snake",

  // Called by the auth listener whenever someone's session changes.
  setUser(user) {
    if (this.user?.uid !== user?.uid) {
      this.profile = null;
      this.profileLoadStatus = user ? "loading" : "idle";
      this.profileSaveStatus = "idle";
      this.hadSavedProfile = false;
      this.snakeDraft = null;
      this.snakeMakerOpen = false;
      this.matchHistory = [];
      this.matchHistoryStatus = user ? "loading" : "idle";
      this.clearNotification();
    }
    this.user = user;
    this.authChecked = true;
  },

  // A new message replaces the one on screen. notificationTimer.js hides it again.
  showNotification(text) {
    this.notification = { text, leaving: false };
  },

  startNotificationExit() {
    if (this.notification) this.notification.leaving = true;
  },

  clearNotification() {
    this.notification = null;
  },

  retryLeaderboard() {
    this.leaderboardRetry += 1;
  },

  setLeaderboard(status, rows = []) {
    this.leaderboardStatus = status;
    this.leaderboard = rows;
  },

  // The player's own score and the points in each part of it, or null before they have played enough rounds (#680).
  get ownPoints() {
    return averagePoints(this.matchHistory);
  },

  // The titles of the top three as { playerId: titleId }.
  get titles() {
    return pickTitles(this.leaderboard);
  },

  // The player's own title as { id, held }. Without one it's the title they are closest to, and null before they
  // have a score to compare with.
  get ownTitle() {
    const held = this.titles[this.user?.uid];
    if (held) return { id: held, held: true };
    if (!this.ownPoints || !this.leaderboard.length) return null;
    return { id: bestTitle(titleNumbers(this.matchHistory), this.leaderboard), held: false };
  },

  // A saved snake is a short text. The views draw it from its parts.
  get ownSnake() {
    return snakeFromText(this.profile?.snake);
  },

  // The top ten as the views show them: with the parts of each snake, and a title for the top three.
  get leaderboardPlayers() {
    const { titles } = this;
    return this.leaderboard.map(function describeCB(player) {
      return { ...player, snake: snakeFromText(player.snake), title: titles[player.id] };
    });
  },

  // Where the player stands: { place, score, rival, roundsPlayed, roundsNeeded }. The place is null outside the top
  // ten, and the score is null before enough rounds. The rival is the player right above, or right below for number
  // one, with the gap in points. The whole answer is null while the leaderboard or the player's own games aren't
  // there to answer from.
  get ownRank() {
    const uid = this.user?.uid;
    const index = this.leaderboard.findIndex(function isOwnRowCB(row) { return row.id === uid; });
    const onBoard = index !== -1;
    const gamesKnown = this.matchHistoryStatus === "loaded" || this.matchHistoryStatus === "unsaved";
    if (this.leaderboardStatus !== "loaded" || (!onBoard && !gamesKnown)) return null;
    const rounds = { roundsPlayed: scoreRounds(this.matchHistory).length, roundsNeeded: ROUNDS_FOR_SCORE };
    if (!onBoard && !this.ownPoints) return { place: null, score: null, rival: null, ...rounds };

    const place = onBoard ? index + 1 : null;
    const score = onBoard ? this.leaderboard[index].score : this.ownPoints.total;
    const above = onBoard ? index - 1 : this.leaderboard.length - 1;
    const rivalIndex = place === 1 ? 1 : above;
    const rival = this.leaderboard[rivalIndex];
    return {
      place,
      score,
      rival: rival ? { displayName: rival.displayName, place: rivalIndex + 1, gap: Math.abs(rival.score - score) } : null,
      ...rounds,
    };
  },

  receiveProfile(savedProfile) {
    if (!this.user) return;
    this.hadSavedProfile = Boolean(savedProfile);
    const profile = savedProfile ?? { displayName: this.user.name, avatar: this.user.photoUrl };
    this.profile = {
      displayName: profileName(profile.displayName) || profileName(this.user.name) || "Player",
      avatar: profileAvatar(profile.avatar),
      leftHanded: profile.leftHanded === true,
      vibration: profile.vibration !== false,
      steeringStyle: profile.steeringStyle === "buttons" ? "buttons" : "drag",
      // The player's own snake as text (snakeParts.js), or null until they have made one.
      snake: typeof profile.snake === "string" ? profile.snake : null,
    };
    this.profileLoadStatus = "loaded";
    // A player without a snake starts with a finished one, so one tap is enough.
    if (!this.profile.snake) this.snakeDraft = randomSnake();
  },

  // A player makes a snake before they use the profile or join a room. Without a loaded profile we don't
  // know if they have one, so then we don't ask.
  get needsSnake() {
    return this.profileLoadStatus === "loaded" && !this.profile.snake;
  },

  // Many players have saved games but never saved a profile. null means that their games are still loading.
  get isReturningPlayer() {
    if (this.hadSavedProfile || this.matchHistory.length > 0) return true;
    return this.matchHistoryStatus === "loading" ? null : false;
  },

  setDisplayName(value) {
    const name = profileName(value);
    if (this.profile && name) this.profile.displayName = name;
  },

  openSnakeMaker() {
    if (!this.profile) return;
    this.snakeDraft = snakeFromText(this.profile.snake);
    this.snakeMakerOpen = true;
  },

  closeSnakeMaker() {
    this.snakeMakerOpen = false;
  },

  // A new part comes in its own colour and pattern, just like the picture the player tapped.
  pickSnakePart(slot, id) {
    this.snakeDraft[slot] = makeSnakePart(slot, id);
  },

  pickSnakeColor(slot, color) {
    const { id, pattern } = this.snakeDraft[slot];
    this.snakeDraft[slot] = makeSnakePart(slot, id, color, pattern);
  },

  pickSnakePattern(slot, pattern) {
    const { id, color } = this.snakeDraft[slot];
    this.snakeDraft[slot] = makeSnakePart(slot, id, color, pattern);
  },

  shuffleSnake() {
    this.snakeDraft = randomSnake();
  },

  // The name and the snake change together, so they reach Firebase in one save.
  saveSnake(name) {
    this.setDisplayName(name);
    this.profile.snake = snakeToText(this.snakeDraft);
    this.snakeMakerOpen = false;
  },

  // Every edit so far has reached Firebase.
  confirmProfileSaved() {
    this.profileSaveStatus = "saved";
    this.showNotification("Profile saved.");
  },

  retryProfile() {
    if (this.user && (this.profileLoadStatus === "error" || this.profileSaveStatus === "error")) {
      this.profileRetry += 1;
    }
  },

  setLeftHanded(enabled) {
    if (this.profile && typeof enabled === "boolean") this.profile.leftHanded = enabled;
  },

  setVibration(enabled) {
    if (this.profile && typeof enabled === "boolean") this.profile.vibration = enabled;
  },

  setSteeringStyle(style) {
    if (this.profile && (style === "drag" || style === "buttons")) this.profile.steeringStyle = style;
  },

  // A room round ended. The room can deliver the same round again after a reload, so each id is added once.
  addMatch(match) {
    if (!this.user || this.matchHistory.some(function sameRoundCB(saved) { return saved.id === match.id; })) return;
    this.matchHistory = [...this.matchHistory, match];
  },

  // The saved rows arrive as { roundId: row }. A round that ended while they were loading is kept.
  receiveMatchHistory(savedRows) {
    const addedWhileLoading = this.matchHistory;
    this.matchHistory = Object.entries(savedRows).map(function toMatchCB([id, row]) { return { ...row, id }; });
    addedWhileLoading.forEach(this.addMatch, this);
    this.matchHistoryStatus = "loaded";
  },

  // The totals are counted from the history every time, so the two always agree.
  get matchStats() {
    const stats = { wins: 0, apples: 0, cancels: 0 };
    for (const match of this.matchHistory) {
      if (match.outcome === match.team) stats.wins += 1;
      stats.apples += match.teamApples;
      stats.cancels += match.teamCancellations;
    }
    return stats;
  },

  // The latest games first, with the mode's name, the result from this player's side and their points (#680).
  get recentMatches() {
    function newestFirstCB(first, second) { return second.finishedAt - first.finishedAt; }
    function describeCB(match) {
      const lostOrWon = match.outcome === match.team ? "win" : "loss";
      return {
        ...match,
        modeLabel: roundModeLabel(getRoundMode(match.modeId)),
        result: match.outcome === "tie" ? "tie" : lostOrWon,
        points: roundPoints(match),
      };
    }
    return this.matchHistory.slice().sort(newestFirstCB).slice(0, RECENT_MATCHES).map(describeCB);
  },

  setMatchHistoryStatus(status) {
    this.matchHistoryStatus = status;
  },

  retryMatchHistory() {
    this.matchHistoryRetry += 1;
  },

  // The auth service starts a sign-in or sign-out and hands the model the promise.
  // The model only tracks its progress; it doesn't know which service is behind it.
  trackAuthRequest(promise) {
    resolvePromise(promise, this.authPromiseState);
  },

  // The TV host picks a mode in the mode picker to see its rule.
  pickMode(modeId) {
    this.pickedModeId = modeId;
  },

  // The TV host types the city the group is playing in.
  setCityQuery(text) {
    // A forecast belongs to the search that produced it, even when it arrives late.
    if (text.trim() !== this.cityQuery.trim()) {
      resolvePromise(null, this.placeSearchState);
      this.clearPlaceForecast();
    }
    this.cityQuery = text;
  },

  clearPlaceForecast() {
    this.selectedWeatherPlaceId = null;
    resolvePromise(null, this.weatherPromiseState);
  },

  findPlaces() {
    const query = this.cityQuery.trim();
    if (!query) return;
    // setCityQuery clears the results when the text changes, so results that are still here belong to
    // this text. If a city is already chosen from them, searching again would only throw that choice away.
    if (this.placeSearchState.data && this.selectedWeatherPlaceId !== null) return;
    this.clearPlaceForecast();
    const request = searchPlaces(query);
    resolvePromise(request, this.placeSearchState);
    request.then(action("chooseSingleWeatherPlace", ({ places, requiresSelection }) => {
      // Only an unambiguous result from the current search may be applied automatically.
      if (this.placeSearchState.promise === request && !requiresSelection && places.length === 1) {
        this.choosePlace(places[0].id);
      }
    }), function searchFailedACB() { /* resolvePromise already makes the error available to the view. */ });
  },

  get weatherPlaces() {
    return this.placeSearchState.data?.places ?? [];
  },

  choosePlace(id) {
    const place = this.weatherPlaces.find(function matchesIdCB(candidate) { return candidate.id === id; });
    if (!place) return;
    this.selectedWeatherPlaceId = place.id;
    resolvePromise(getWeatherForPlace(place), this.weatherPromiseState);
  },

  // Opening the TV lobby looks up the weather where the host is (#229). It runs once; after a failure the
  // host can retry. Its own promise state means a late answer never replaces a city the host typed.
  findLocalWeather() {
    const state = this.localWeatherPromiseState;
    if (state.promise && !state.error) return;
    resolvePromise(getLocalWeather(), state);
  },

  // Where the lobby's weather comes from: a city the host typed wins, otherwise the local weather.
  get weatherSource() {
    return this.cityQuery.trim() ? "city" : "local";
  },

  // The promise state for that source. The lobby shows it, and the next round uses its data.
  get chosenWeatherState() {
    return this.weatherSource === "city" ? this.weatherPromiseState : this.localWeatherPromiseState;
  },
};
