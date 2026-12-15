// Auth service: starts Google sign-in and sign-out requests for the login presenter.
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { auth } from "../persistence/firebaseConfig.js";
import { waitForProfileSave } from "../persistence/firebaseModel.js";

function missingConfigError() {
  const error = new Error("Sign-in configuration is missing.");
  error.code = "auth/missing-config";
  return error;
}

// The service tracks progress; only the auth listener changes the signed-in user.
export function signInWithGoogle(model) {
  const request = auth
    ? signInWithPopup(auth, new GoogleAuthProvider())
    : Promise.reject(missingConfigError());
  model.trackAuthRequest(request);
}

// Track a nonempty result: signOut resolves to nothing, which the promise state would read as "still loading".
export function signOutUser(model) {
  function signOutACB() {
    return signOut(auth);
  }
  function signedOutACB() {
    return { signedOut: true };
  }
  const request = auth
    ? waitForProfileSave(model).then(signOutACB).then(signedOutACB)
    : Promise.reject(missingConfigError());
  model.trackAuthRequest(request);
}
