// View: room code entry for a signed-in player.
import { Link } from "react-router-dom";
import { FaceButton } from "./faceButton.jsx";
import { PushMark } from "./pushMark.jsx";
import { rankDetail, rankTitle } from "./rankCopy.js";
import { RoomCodeInput } from "./roomCodeInput.jsx";
import { RecoveryMessage } from "./recoveryMessage.jsx";
import { StaysFace } from "./screenChange.jsx";
import { SnakePortrait } from "./snakePortrait.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import "./joinView.css";

// Tells the profile where the player came from, so its way back leads here.
const FROM_JOIN = { from: "join" };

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
            className="button join-button"
            type="submit"
            disabled={!props.connected || props.loading || props.codeInput.length !== 4}
            aria-busy={props.loading}
          >
            <StaysFace name="card-last" className="join-button-face" wordsKind="words-center">
              {props.error ? "Try again" : "Join room"}
            </StaysFace>
          </button>
        </form>
      </>
    );
  }

  function renderContent() {
    if (!props.authChecked) return <StatusMessage>Checking sign-in…</StatusMessage>;
    if (!props.available) {
      return (
        <RecoveryMessage as="h1" panel title="Rooms unavailable" reason="This copy of Push/Pull can't connect to rooms.">
          <Link className="button" to="/">Back to home</Link>
        </RecoveryMessage>
      );
    }

    // Until the profile has loaded we don't know if the player has to make a snake first (#679).
    if (props.profileStatus === "loading") return <StatusMessage>Loading your profile…</StatusMessage>;
    if (props.profileStatus === "error") {
      return <StatusMessage kind="error" onRetry={props.onRetryProfile}>Couldn't load your profile.</StatusMessage>;
    }

    return renderCode();
  }

  // The player's snake looks over the edge of the card. Without a place to show, the card is only the way in.
  function renderProfileCard() {
    const rank = props.ownRank;
    return (
      <Link className="join-card" to="/profile" state={FROM_JOIN}>
        <span className="join-card-snake"><SnakePortrait snake={props.snake} viewBox="-10 -10 120 117" /></span>
        <span className="join-card-text">
          {rank && <span className="join-card-title">{rankTitle(rank)}</span>}
          {rank && rankDetail(rank) && <span>{rankDetail(rank)}</span>}
          <span className="join-card-link">See the leaderboard and your rounds</span>
        </span>
      </Link>
    );
  }

  const name = props.displayName || props.user?.name || "Player";
  return (
    <main className="join">
      <header className="join-header">
        <Link className="button button-text" to="/" aria-label="Push/Pull home"><PushMark /> <span translate="no">PUSH/PULL</span></Link>
        {props.user && <FaceButton name={name} snake={props.snake} to="/profile" state={FROM_JOIN} label={name + ", your profile"} />}
      </header>
      <div className="join-content">{renderContent()}</div>
      {props.profileStatus === "loaded" && props.saveStatus === "error" && (
        <StatusMessage kind="error" onRetry={props.onRetryProfile}>
          Couldn't save your changes. Check your connection.
        </StatusMessage>
      )}
      {props.profileStatus === "loaded" && renderProfileCard()}
    </main>
  );
}
