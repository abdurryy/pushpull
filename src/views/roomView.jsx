// View: shares the host's room code and tracks the live team rosters.
import { Link } from "react-router-dom";
import { CloseRoomButton } from "./closeRoomButton.jsx";
import { MusicTrack } from "./musicTrack.jsx";
import { RecoveryMessage } from "./recoveryMessage.jsx";
import { RoomCode } from "./roomCode.jsx";
import { SoundCues } from "./soundCues.jsx";
import { SoundToggle } from "./soundToggle.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TeamRoster } from "./teamRoster.jsx";
import { TvBallotView } from "./tvBallotView.jsx";
import "./roomView.css";

export function RoomView(props) {
  if (props.ballot && props.connected && props.hostOnline) {
    return (
      <TvBallotView ballot={props.ballot} error={props.error}>
        <MusicTrack name="lobby" muted={!props.soundOn} />
      </TvBallotView>
    );
  }

  function renderLobby() {
    return (
      <>
        <div className="room-share">
          <RoomCode code={props.code} />
          <p>Enter this code on each phone, or share the phone invite.</p>
          <Link className="button button-text" to={"/play/join?code=" + props.code} target="_blank" rel="noopener">Open phone invite</Link>
        </div>
        <div className="room-teams">
          <TeamRoster team="a" players={props.teams.a} youId={props.userId} />
          <TeamRoster team="b" players={props.teams.b} youId={props.userId} />
        </div>
        {props.voteStatus && <StatusMessage kind="waiting">{props.voteStatus}</StatusMessage>}
        <div className="room-actions">
          {!props.loading && (props.ready
            ? <Link className="button" to="/room/game?mode=double-snake">Open game board</Link>
            : <StatusMessage kind="empty">
              {props.clearingSteering ? "Waiting for the phones to clear their steering…" : "Two players on each team can start the round."}
            </StatusMessage>)}
          {props.canPractice && (
            <button type="button" className="button button-secondary" disabled={props.practicePending} onClick={props.onPractice}>
              {props.practicePending ? "Starting practice…" : "Practice steering"}
            </button>
          )}
          <SoundToggle muted={!props.soundOn} onToggle={props.onToggleSound} />
          <CloseRoomButton disabled={props.loading || !props.connected} onCloseRoom={props.onCloseRoom} />
        </div>
      </>
    );
  }

  function renderContent() {
    if (!props.authChecked) return <StatusMessage>Checking sign-in…</StatusMessage>;
    // Signed out: say why in one sentence, as the sign-in page does, and use the same sign-in icon.
    if (!props.userId) {
      return (
        <>
          <StatusMessage kind="empty">Sign in to create a room for your players.</StatusMessage>
          <Link className="button" to="/room/login"><span className="icon" translate="no" aria-hidden="true">login</span>Sign in with Google</Link>
        </>
      );
    }
    if (!props.available) {
      return <RecoveryMessage title="Rooms unavailable" reason="This copy of Push/Pull can't connect to rooms." />;
    }
    if (props.code) return renderLobby();
    // A temporary failure to reopen the room after a reload: retrying keeps the same code and players.
    if (props.restoreFailed) {
      return (
        <div className="room-actions">
          <button className="button" type="button" onClick={props.onRetryRestore}>Try again</button>
          <button className="button button-secondary" type="button" disabled={!props.connected} onClick={props.onCreate}>
            Create new room
          </button>
        </div>
      );
    }
    return (
      <button className="button" type="button" disabled={props.loading || !props.connected}
        aria-busy={props.loading} onClick={props.onCreate}>
        Create room
      </button>
    );
  }

  if (props.modeUnavailable || props.gameUnavailable || props.practiceUnavailable) {
    let title = "Game unavailable";
    if (props.modeUnavailable) title = "Mode unavailable";
    if (props.practiceUnavailable) title = "Practice unavailable";
    return (
      <main className="room room-host room-game-recovery">
        <RecoveryMessage as="h1" panel title={title}
          reason={props.modeUnavailable ? "This link points to an unknown mode." : "There's no active room on this screen."}>
          <Link className="button" to="/room">Open lobby</Link>
        </RecoveryMessage>
      </main>
    );
  }

  return (
    <main className="room room-host">
      {/* The relaxed lobby track plays while friends join an open room (design.md, Sound). */}
      <MusicTrack name={props.code ? "lobby" : null} muted={!props.soundOn} />
      {/* A pop when a player joins or leaves (design.md, Game feel). The rosters show the same change. */}
      <SoundCues cues={props.lobbyEvents} />
      <Link className="button button-text" to="/">Back to home</Link>
      <h1>Host a room</h1>
      {props.available && props.userId && !props.connected && <StatusMessage kind="waiting">Reconnecting…</StatusMessage>}
      {props.restoringCode && <StatusMessage>Reopening room {props.restoringCode}…</StatusMessage>}
      {props.loading && !props.restoringCode && <StatusMessage>{props.code ? "Closing room…" : "Opening room…"}</StatusMessage>}
      {props.code && props.connected && !props.hostOnline && <StatusMessage kind="waiting">Waiting for the host to connect…</StatusMessage>}
      {props.error && <RecoveryMessage title={props.code ? "Room problem" : "Couldn't open room"} reason={props.error} />}
      {props.interrupted && <StatusMessage kind="empty">The interrupted round ended without a point. Play again from the lobby.</StatusMessage>}
      {renderContent()}
    </main>
  );
}
