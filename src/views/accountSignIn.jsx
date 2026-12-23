// View component: Google sign-in and its feedback, shared by the account entry points.
import { Stays } from "./screenChange.jsx";
import { StatusMessage } from "./statusMessage.jsx";

const ERROR_MESSAGES = {
  "auth/popup-closed-by-user": "The sign-in window was closed before you finished.",
  "auth/cancelled-popup-request": "The sign-in window was closed before you finished.",
  "auth/popup-blocked": "Pop-ups are blocked. Allow them and try again.",
  "auth/network-request-failed": "No connection to the sign-in service. Check your internet and try again.",
  "auth/operation-not-allowed": "Google sign-in isn't switched on for this app yet.",
  "auth/configuration-not-found": "Sign-in isn't set up for this app yet.",
  "auth/missing-config": "Sign-in isn't set up for this app yet.",
  "auth/unauthorized-domain": "Signing in isn't allowed from this web address yet.",
};

// Without internet, Firebase can't load Google's sign-in script and only reports an internal error (#638).
function errorMessage(error) {
  if (error?.code === "auth/internal-error" && !navigator.onLine) return ERROR_MESSAGES["auth/network-request-failed"];
  return ERROR_MESSAGES[error?.code] || "Signing in didn't work. Try again.";
}

// stayName: the button moves to the part with this name on the next screen (screenChange.jsx).
export function AccountSignIn({ status, error, onSignIn, secondary = false, label = "Continue with Google", stayName }) {
  const pending = status === "loading";
  const buttonClass = secondary ? "button button-secondary" : "button";

  function signInClickACB() {
    onSignIn();
  }

  return (
    <>
      <Stays name={stayName}>
        <button className={buttonClass} type="button" onClick={signInClickACB} disabled={pending} aria-busy={pending}>
          {!pending && <span className="icon" translate="no" aria-hidden="true">login</span>}
          {pending ? "Signing in…" : label}
        </button>
      </Stays>
      {status === "error" && (
        <StatusMessage kind="error">{errorMessage(error)}</StatusMessage>
      )}
    </>
  );
}
