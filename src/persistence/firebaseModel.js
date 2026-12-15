// Persistence: load the current account's profile and save edits as a MobX side effect.
import { get, ref, runTransaction } from "firebase/database";
import { reaction, runInAction } from "mobx";

function watchProfile(model, profileRef, savedOnLoad, isCurrentACB) {
  const initialProfile = { ...model.profile };
  // Only write this optional field when the player edits it, so legacy profiles and older rules still accept other edits.
  delete initialProfile.steeringStyle;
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
    if (isCurrentACB()) runInAction(function savedACB() { model.profileSaveStatus = "saved"; });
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
