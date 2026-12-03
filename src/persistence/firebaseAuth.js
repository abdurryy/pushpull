// Persistence: keeps the model's signed-in user in sync with Firebase Auth.
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebaseConfig.js";

// Firebase calls this on start-up and whenever someone signs in or out. The model only gets plain data.
export function connectAuthToModel(model) {
  if (!auth) {
    model.setUser(null);
    return;
  }
  function authChangedACB(firebaseUser) {
    if (!firebaseUser) {
      model.setUser(null);
      return;
    }
    model.setUser({
      uid: firebaseUser.uid,
      name: firebaseUser.displayName,
      photoUrl: firebaseUser.photoURL,
    });
  }
  return onAuthStateChanged(auth, authChangedACB);
}
