// View component (TV lobby): the card shown before a room exists. Three numbered steps: sign in, create a room,
// everyone joins. The current step is bold and shows its message and its one button under it.
import { Link } from "react-router-dom";
import { RecoveryMessage } from "./recoveryMessage.jsx";
import { Stays } from "./screenChange.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import "./lobbySetup.css";

export function LobbySetup(props) {
  function createRoomACB() {
    props.onCreateRoom();
  }

  function retryRestoreACB() {
    props.onRetryRestore();
  }

  // Step 1 while signed out: checking the sign-in, then the sign-in control from the login presenter.
  // It signs in with a popup, so the host never leaves the TV.
  function renderSignIn() {
    if (!props.authChecked) {
      return <StatusMessage kind="loading">Checking if you're signed in…</StatusMessage>;
    }
    return <div className="lobby-setup-signin">{props.signIn}</div>;
  }

  // Step 2's message, between the step and its button: what is happening, or the room model's error.
  function renderRoomStatus() {
    if (props.restoringCode) return <StatusMessage kind="loading">Reopening room {props.restoringCode}…</StatusMessage>;
    if (props.creating) return <StatusMessage kind="loading">Creating your room…</StatusMessage>;
    if (!props.connected) return <StatusMessage kind="waiting">Connecting to rooms…</StatusMessage>;
    if (props.roomError) {
      return (
        <StatusMessage kind="error">
          <span className="icon" translate="no" aria-hidden="true">error</span>
          <span>{props.roomError}</span>
        </StatusMessage>
      );
    }
    return null;
  }

  function renderCreateRoom() {
    if (!props.roomsAvailable) {
      return (
        <RecoveryMessage title="Rooms unavailable" reason="This copy of Push/Pull can't connect to rooms.">
          <Link className="button" to="/">Back to home</Link>
        </RecoveryMessage>
      );
    }
    // A temporary failure to reopen the room after a reload: retrying keeps the same code and players.
    if (props.restoreFailed) {
      return (
        <>
          {renderRoomStatus()}
          <div className="lobby-setup-actions">
            <button className="button button-secondary" type="button" onClick={createRoomACB} disabled={!props.connected}>
              Create new room
            </button>
            <button className="button" type="button" onClick={retryRestoreACB}>Try again</button>
          </div>
        </>
      );
    }
    // After an error the button still creates a room: a lost room's message asks for a new one.
    return (
      <>
        {renderRoomStatus()}
        <button className="button" type="button" onClick={createRoomACB}
          disabled={props.creating || !props.connected} aria-busy={props.creating}>
          Create room
        </button>
      </>
    );
  }

  // One step: a number (or a check once done), its words, and, for the current step, what to do now.
  function renderStep(number, label, state, action) {
    return (
      <li className={"lobby-setup-step lobby-setup-step-" + state} aria-current={state === "current" ? "step" : undefined}>
        {/* The list already numbers the steps for screen readers, so the circle is for the eye only. */}
        <span className="lobby-setup-number numbers" aria-hidden="true">
          {state === "done" ? <span className="icon" translate="no">check</span> : number}
        </span>
        <span className="lobby-setup-label">{label}</span>
        {state === "current" && <div className="lobby-setup-action">{action}</div>}
      </li>
    );
  }

  const signedIn = props.authChecked && props.signedIn;
  return (
    <Stays name="main" kind="box-ink">
      <section className="lobby-setup" aria-labelledby="lobby-setup-title">
        <h1 id="lobby-setup-title" className="lobby-setup-title">Host a match on this screen</h1>
        <ol className="lobby-setup-steps">
          {signedIn ? renderStep(1, "Signed in", "done") : renderStep(1, "Sign in", "current", renderSignIn())}
          {signedIn ? renderStep(2, "Create a room", "current", renderCreateRoom()) : renderStep(2, "Create a room", "coming")}
          {renderStep(3, "Everyone joins on their phone", "coming")}
        </ol>
      </section>
    </Stays>
  );
}
