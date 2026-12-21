// View: sign-in and room code entry.
import { Link } from "react-router-dom";
import { PushMark } from "./pushMark.jsx";
import { RoomCodeInput } from "./roomCodeInput.jsx";
import { RecoveryMessage } from "./recoveryMessage.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import "./joinView.css";

export function JoinView(props) {
  function joinACB(event) {
    event.preventDefault();
    if (props.connected && !props.loading && props.codeInput.length === 4) props.onJoin();
  }

  function renderCode() {
    return (
      <>
        <div className="join-heading">
          {props.error ? (
            <RecoveryMessage as="h1" title="Couldn't join room" reason={props.error} />
          ) : props.removedRoomCode ? (
            <RecoveryMessage as="h1" title="Removed from room" kind="empty"
              reason={"The host removed you from room " + props.removedRoomCode + ". Enter a code to join a room again."} />
          ) : props.closedRoomCode ? (
            <RecoveryMessage as="h1" title="Room closed" kind="empty"
              reason={"The host closed room " + props.closedRoomCode + ". Enter a new code to join another room."} />
          ) : (
            <>
              <h1>Join a room</h1>
              <p className="join-instructions">Enter the four characters shown on the TV.</p>
            </>
          )}
        </div>
        <form className="join-form" onSubmit={joinACB}>
          <RoomCodeInput value={props.codeInput} invalid={Boolean(props.error)} onCodeChange={props.onCodeChange} />
          {!props.connected && <StatusMessage kind="waiting">Connection lost. Reconnecting…</StatusMessage>}
          {props.loading && props.connected && <StatusMessage>Joining room…</StatusMessage>}
          <button
            className="button"
            type="submit"
            disabled={!props.connected || props.loading || props.codeInput.length !== 4}
            aria-busy={props.loading}
          >
            {props.error ? "Try again" : "Join room"}
          </button>
        </form>
      </>
    );
  }

  function renderContent() {
    if (!props.authChecked) return <StatusMessage>Checking sign-in…</StatusMessage>;
    if (!props.user) {
      return (
        <>
          <h1>Join a room</h1>
          <p className="join-instructions">Sign in so your team can see your name.</p>
          <Link
            className="button"
            to={{ pathname: "/play/login", search: props.codeInput ? "?" + new URLSearchParams({ code: props.codeInput }) : "" }}
          >
            <span className="icon" translate="no" aria-hidden="true">login</span>
            Sign in with Google
          </Link>
        </>
      );
    }
    if (!props.available) {
      return (
        <RecoveryMessage as="h1" panel title="Rooms unavailable" reason="This copy of Push/Pull can't connect to rooms.">
          <Link className="button" to="/">Back to home</Link>
        </RecoveryMessage>
      );
    }

    return renderCode();
  }

  return (
    <main className="join">
      <header className="join-header">
        <Link className="button button-text" to="/" aria-label="Push/Pull home"><PushMark /> <span translate="no">PUSH/PULL</span></Link>
        {props.user && <span className="join-name">{props.user.name}</span>}
      </header>
      <div className="join-content">{renderContent()}</div>
    </main>
  );
}
