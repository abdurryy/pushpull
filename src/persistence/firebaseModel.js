// Persistence: load the current account's profile and match history, and save changes as MobX side effects.
import { get, limitToLast, onValue, orderByChild, query, ref, runTransaction, startAt } from "firebase/database";
import { compareStructural, observable, reaction, runInAction, when } from "mobx";
import { averagePoints } from "../model/playerScore.js";
import { titleNumbers } from "../model/playerTitles.js";

// How long a sign-out waits for a profile edit on a slow or lost connection.
const SAVE_BEFORE_SIGN_OUT_MS = 3000;

function watchProfile(model, profileRef, savedOnLoad, isCurrentACB) {
  const initialProfile = { ...model.profile };
  // Only write these optional fields when the player edits them, so legacy profiles and older rules still accept other edits.
  delete initialProfile.steeringStyle;
  delete initialProfile.snake;
  let hasSavedProfile = savedOnLoad;
  let queuedChanges = {};
  let saving = false;

  async function saveQueuedChangesACB() {
    if (saving || !isCurrentACB()) return;
    saving = true;
    runInAction(function savingACB() { model.profileSaveStatus = "saving"; });

    while (isCurrentACB() && Object.keys(queuedChanges).length) {
      const changes = queuedChanges;
      queuedChanges = {};
      try {
        const { snapshot } = await runTransaction(profileRef, function mergeProfileACB(storedProfile) {
          if (!isCurrentACB()) return;
          // Let Firebase check the empty value. The SDK can supply null before it has cached the record.
          if (hasSavedProfile && storedProfile === null) return null;
          // Merge only the edited fields, even if another device created or edited the profile.
          const current = storedProfile ?? initialProfile;
          return { ...initialProfile, ...current, avatar: current.avatar ?? null, ...changes };
        }, { applyLocally: false });
        if (isCurrentACB() && !snapshot.exists()) {
          queuedChanges = {};
          saving = false;
          runInAction(function deletedProfileACB() {
            model.profile = null;
            model.profileLoadStatus = "error";
            model.profileSaveStatus = "error";
          });
          return;
        }
        hasSavedProfile = true;
      } catch {
        saving = false;
        if (isCurrentACB()) {
          // Keep the failed edits for retry. Edits queued during the save take precedence.
          queuedChanges = { ...changes, ...queuedChanges };
          runInAction(function saveFailedACB() { model.profileSaveStatus = "error"; });
        }
        return;
      }
    }

    saving = false;
    if (isCurrentACB()) runInAction(function savedACB() { model.confirmProfileSaved(); });
  }

  const stopSaving = reaction(
    function profileACB() {
      return model.profile && { ...model.profile };
    },
    function queueEditsACB(profile, previous) {
      if (!profile || !isCurrentACB()) return;
      for (const field of Object.keys(profile)) {
        if (profile[field] !== previous[field]) queuedChanges[field] = profile[field];
      }
      if (Object.keys(queuedChanges).length) saveQueuedChangesACB();
    },
  );
  return { stopSaving, retrySaving: saveQueuedChangesACB };
}

export function connectProfileToModel(model, database) {
  let activeSession = null;

  function closeSession() {
    activeSession?.stopSaving?.();
    activeSession = null;
  }

  async function loadProfileACB(uid) {
    closeSession();
    if (!uid) return;
    const session = {};
    activeSession = session;
    runInAction(function loadingACB() {
      model.profileLoadStatus = "loading";
      model.profileSaveStatus = "idle";
    });
    function isCurrentACB() {
      return activeSession === session && model.user?.uid === uid;
    }

    try {
      if (!database) throw new Error("Profile persistence is not configured.");
      const profileRef = ref(database, "users/" + uid + "/profile");
      const snapshot = await get(profileRef);
      if (!isCurrentACB()) return;
      // Start observing edits only after the saved profile or its defaults are in the model.
      runInAction(function loadedACB() {
        model.receiveProfile(snapshot.val());
        const saving = watchProfile(model, profileRef, snapshot.exists(), isCurrentACB);
        session.stopSaving = saving.stopSaving;
        session.retrySaving = saving.retrySaving;
      });
    } catch {
      if (isCurrentACB()) runInAction(function loadFailedACB() { model.profileLoadStatus = "error"; });
    }
  }

  const stopAuth = reaction(
    function signedInUidACB() {
      return model.user?.uid;
    },
    loadProfileACB,
    { fireImmediately: true },
  );

  const stopRetry = reaction(
    function profileRetryACB() { return model.profileRetry; },
    function retryProfileACB() {
      if (model.profileLoadStatus === "error") loadProfileACB(model.user?.uid);
      else if (model.profileSaveStatus === "error") activeSession?.retrySaving?.();
    },
  );

  return function disposeACB() {
    stopAuth();
    stopRetry();
    closeSession();
  };
}

// Resolves when the latest profile edit is saved. Firebase refuses the write once the player has signed out,
// so the auth service waits for this first. After the time limit the sign-out goes ahead anyway.
export function waitForProfileSave(model) {
  function saveFinishedACB() { return model.profileSaveStatus !== "saving"; }
  function tooSlowACB() {}
  return when(saveFinishedACB, { timeout: SAVE_BEFORE_SIGN_OUT_MS }).catch(tooSlowACB);
}

// What everyone can see about a player's saved games (#680). Before ten rounds there is no score, and Firebase leaves out a null.
function gameResults(matches) {
  const points = averagePoints(matches);
  return {
    wins: matches.filter(function wonCB(row) { return row.outcome === row.team; }).length,
    score: points ? points.total : null,
    titleNumbers: points ? titleNumbers(matches) : null,
  };
}

export function connectLeaderboardToModel(model, database) {
  let stopRanking;
  let stopHistory;
  // The signed-in player's own results from Firebase: { uid, results }, or null without games.
  const savedGames = observable.box(null);

  const stopReading = reaction(
    function leaderboardAccountACB() { return [model.user?.uid, model.leaderboardRetry]; },
    function watchRankingACB([uid]) {
      stopRanking?.();
      if (!uid) {
        model.setLeaderboard("idle");
        return;
      }
      model.setLeaderboard(database ? "loading" : "error");
      if (!database) return;
      // startAt leaves out the players without a score.
      const topPlayers = query(ref(database, "leaderboard"), orderByChild("score"), startAt(0), limitToLast(10));
      stopRanking = onValue(topPlayers, function rankedACB(snapshot) {
        const rows = [];
        snapshot.forEach(function rowCB(child) {
          const { displayName, snake, score, titleNumbers: numbers } = child.val();
          rows.push({ id: child.key, displayName, snake: snake ?? null, score, titleNumbers: numbers });
        });
        model.setLeaderboard("loaded", rows.reverse());
      }, function loadErrorACB() { model.setLeaderboard("error"); });
    },
    { fireImmediately: true, equals: compareStructural },
  );

  const stopPublishing = reaction(
    function ownRankingACB() {
      const games = savedGames.get();
      const saved = model.profileSaveStatus === "idle" || model.profileSaveStatus === "saved";
      if (!model.profile || !saved || !games || games.uid !== model.user?.uid) return null;
      return [games.uid, model.profile.displayName, model.profile.snake, games.results];
    },
    function publishACB(player) {
      if (!player) return;
      const [uid, displayName, snake, results] = player;
      void runTransaction(ref(database, "leaderboard/" + uid), function publishRowACB(current) {
        if (model.user?.uid !== uid || (current && current.wins > results.wins)) return;
        // Without a snake here, keep one that another device has published. Firebase leaves out a null.
        return { displayName, snake: snake ?? current?.snake ?? null, ...results };
      }, { applyLocally: false }).catch(function publishErrorACB() {
        // Old production rules can reject publication until the leaderboard rules are deployed.
      });
    },
    { equals: compareStructural },
  );

  const stopAccount = reaction(
    function accountACB() { return model.user?.uid; },
    function watchSavedHistoryACB(uid) {
      stopHistory?.();
      runInAction(function resetGamesACB() { savedGames.set(null); });
      if (!uid || !database) return;
      stopHistory = onValue(ref(database, "users/" + uid + "/matchHistory"), function historyACB(snapshot) {
        if (model.user?.uid !== uid) return;
        const matches = Object.values(snapshot.val() ?? {});
        runInAction(function receiveGamesACB() {
          savedGames.set(matches.length ? { uid, results: gameResults(matches) } : null);
        });
      }, function historyErrorACB() {});
    },
    { fireImmediately: true },
  );

  return function disposeACB() {
    stopReading();
    stopPublishing();
    stopAccount();
    stopRanking?.();
    stopHistory?.();
  };
}

// A saved round never changes. If another device or an earlier visit saved it first, that row is kept.
function saveMatch(matchRef, match) {
  const { id, ...row } = match;
  return runTransaction(matchRef, function createOnlyACB(storedRow) {
    return storedRow === null ? row : undefined;
  }, { applyLocally: false });
}

// Loads users/{uid}/matchHistory at sign-in, then saves each round the model adds to it.
export function connectMatchHistoryToModel(model, database) {
  let savedIds = new Set();
  let latestLoad = 0;

  async function loadHistoryACB([uid]) {
    const load = ++latestLoad;
    savedIds = new Set();
    if (!uid) return;
    runInAction(function loadingACB() { model.setMatchHistoryStatus("loading"); });
    try {
      if (!database) throw new Error("Match history is not configured.");
      const snapshot = await get(ref(database, "users/" + uid + "/matchHistory"));
      // The account changed, or a newer load started, while this one was on its way.
      if (load !== latestLoad) return;
      const savedRows = snapshot.val() ?? {};
      savedIds = new Set(Object.keys(savedRows));
      runInAction(function loadedACB() { model.receiveMatchHistory(savedRows); });
    } catch {
      if (load === latestLoad) runInAction(function loadFailedACB() { model.setMatchHistoryStatus("error"); });
    }
  }

  function saveNewMatchesACB(matches) {
    const load = latestLoad;
    const uid = model.user?.uid;
    for (const match of matches) {
      if (savedIds.has(match.id)) continue;
      savedIds.add(match.id);
      saveMatch(ref(database, "users/" + uid + "/matchHistory/" + match.id), match).catch(function saveFailedACB() {
        if (load === latestLoad) runInAction(function unsavedACB() { model.setMatchHistoryStatus("unsaved"); });
      });
    }
  }

  const stopLoading = reaction(
    // "Try again" raises matchHistoryRetry. Loading again also saves the rounds that are missing in Firebase.
    function accountACB() { return [model.user?.uid, model.matchHistoryRetry]; },
    loadHistoryACB,
    { fireImmediately: true, equals: compareStructural },
  );
  const stopSaving = reaction(
    // Wait for the saved rows, so a round that is already in Firebase isn't written again.
    function loadedMatchesACB() {
      const loaded = model.matchHistoryStatus === "loaded" || model.matchHistoryStatus === "unsaved";
      return loaded ? model.matchHistory : [];
    },
    saveNewMatchesACB,
  );

  return function disposeACB() {
    stopLoading();
    stopSaving();
    latestLoad += 1;
  };
}
