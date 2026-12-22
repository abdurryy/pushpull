// View (TV): the lobby. Shows the room code and QR code, both teams filling up live, the weather search, the match settings
// and Start match.
// Layout from docs/visual-direction (lobby reference): rail on top, join strip, teams, and the next step at the bottom.
import { Link } from "react-router-dom";
import { CloseRoomButton } from "./closeRoomButton.jsx";
import { JoinQrCode } from "./joinQrCode.jsx";
import { LobbyWeather } from "./lobbyWeather.jsx";
import { MusicTrack } from "./musicTrack.jsx";
import { PushMark } from "./pushMark.jsx";
import { RecoveryMessage } from "./recoveryMessage.jsx";
import { RemovePlayerButton } from "./removePlayerButton.jsx";
import { RoomCode } from "./roomCode.jsx";
import { SoundCues } from "./soundCues.jsx";
import { SoundToggle } from "./soundToggle.jsx";
import { TeamRoster } from "./teamRoster.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TvBallotView } from "./tvBallotView.jsx";
import "./lobbyView.css";

export function LobbyView(props) {
  if (props.ballot && props.connected) {
    return (
      <TvBallotView ballot={props.ballot} error={props.roomError}>
        <MusicTrack name="lobby" muted={!props.soundOn} />
      </TvBallotView>
    );
  }

  function createRoomACB() {
    props.onCreateRoom();
  }

  function startRoundACB() {
    props.onStartRound();
  }

  function retryRestoreACB() {
    props.onRetryRestore();
  }

  function renderJoinStrip() {
    return (
      <section className="lobby-join" aria-labelledby="lobby-join-title">
        <div className="lobby-join-text">
          <h1 id="lobby-join-title" className="lobby-title">Join on your phone</h1>
          <p className="lobby-muted">
            {props.hasRoom
              ? "Scan the QR code, or type this code at " + window.location.host + "."
              : "Create a room and its code appears here."}
          </p>
        </div>
        <div className="lobby-code"><RoomCode code={props.hasRoom ? props.code : ""} /></div>
        <div className="lobby-qr">
          {props.hasRoom
            ? <JoinQrCode code={props.code} />
            :<span className="icon lobby-qr-empty" translate="no" aria-hidden="true">qr_code_2</span>}
        </div>
      </section>
    );
  }

  // The host can't remove anyone while the room is closing, offline, starting a round or already removing someone.
  const removeDisabled = props.closing || !props.connected || props.roundStarting || Boolean(props.removingId);

  function renderUndecidedCB(player) {
    return (
      <li key={player.id} className="lobby-undecided-player">
        {player.name}
        <RemovePlayerButton player={player} removing={player.id === props.removingId}
          disabled={removeDisabled} onRemove={props.onRemoveGuest} />
      </li>
    );
  }

  function renderUndecided() {
    const undecided = props.teams.center;
    if (!props.hasRoom || undecided.length === 0) return null;
    return (
      <section className="lobby-undecided" aria-labelledby="lobby-undecided-title">
        <h2 id="lobby-undecided-title" className="lobby-muted lobby-undecided-title">Still picking a side</h2>
        <ul className="lobby-undecided-list">{undecided.map(renderUndecidedCB)}</ul>
      </section>
    );
  }

  // Before a room exists: what to do first, with Create room (or Sign in) as the one button.
  function renderSetupStep() {
    if (!props.authChecked) {
      return <StatusMessage kind="loading">Checking if you're signed in…</StatusMessage>;
    }
    if (!props.signedIn) {
      // The sign-in control comes from the login presenter and signs in here, so the host never leaves the TV.
      return (
        <>
          <StatusMessage kind="empty">Sign in to host a room on this screen.</StatusMessage>
          <div className="lobby-signin">{props.signIn}</div>
        </>
      );
    }
    if (!props.roomsAvailable) {
      return (
        <>
          <RecoveryMessage title="Rooms unavailable" reason="This copy of Push/Pull can't connect to rooms." />
          <Link className="button" to="/">Back to home</Link>
        </>
      );
    }
    let status = <StatusMessage kind="empty">Create a room, then everyone joins on their phone.</StatusMessage>;
    if (props.restoringCode) status = <StatusMessage kind="loading">Reopening room {props.restoringCode}…</StatusMessage>;
    else if (props.creating) status = <StatusMessage kind="loading">Creating your room…</StatusMessage>;
    else if (!props.connected) status = <StatusMessage kind="waiting">Connecting to rooms…</StatusMessage>;
    else if (props.roomError) status = <RecoveryMessage title="Couldn't open room" reason={props.roomError} />;
    // A temporary failure to reopen the room after a reload: retrying keeps the same code and players.
    if (props.restoreFailed) {
      return (
        <>
          {status}
          <div className="lobby-actions">
            <button className="button button-secondary" type="button" onClick={createRoomACB} disabled={!props.connected}>Create new room</button>
            <button className="button" type="button" onClick={retryRestoreACB}>Try again</button>
          </div>
        </>
      );
    }
    // After an error the button still creates a room: a lost room's message asks for a new one.
    return (
      <>
        {status}
        <button className="button" type="button" onClick={createRoomACB} disabled={props.creating || !props.connected} aria-busy={props.creating}>
          Create room
        </button>
      </>
    );
  }

  // With a room: why Start match is still disabled, or that everyone's in.
  function renderStartStep() {
    let status = <StatusMessage kind="success">Everyone's in. Start when you're ready.</StatusMessage>;
    if (props.closing) status = <StatusMessage kind="loading">Closing room…</StatusMessage>;
    else if (props.roomError) status = <StatusMessage kind="error">{props.roomError}</StatusMessage>;
    else if (props.voteStatus) status = <StatusMessage kind="loading">{props.voteStatus}</StatusMessage>;
    else if (props.startBlockedReason) status = <StatusMessage kind="waiting">{props.startBlockedReason}</StatusMessage>;
    else if (props.interrupted) status = <StatusMessage kind="waiting">The interrupted round ended without a point. Play again from the lobby.</StatusMessage>;
    return (
      <>
        {status}
        <div className="lobby-actions">
          <CloseRoomButton disabled={props.closing || !props.connected} onCloseRoom={props.onCloseRoom} />
          <SoundToggle muted={!props.soundOn} onToggle={props.onToggleSound} />
          <button className="button" type="button" onClick={startRoundACB}
            disabled={Boolean(props.startBlockedReason) || props.roundStarting} aria-busy={props.roundStarting}>
            {props.matchStarted ? "Continue match" : "Start match"}
          </button>
        </div>
      </>
    );
  }

  return (
    <main className="lobby">
      {/* The relaxed lobby track plays while friends join an open room (design.md, Sound). */}
      <MusicTrack name={props.hasRoom ? "lobby" : null} muted={!props.soundOn} />
      {/* A pop when a player joins or leaves (design.md, Game feel). The rosters show the same change. */}
      <SoundCues cues={props.lobbyEvents} />
      <header className="lobby-rail">
        <Link className="lobby-brand" to="/" translate="no"><PushMark /> PUSH/PULL</Link>
        <LobbyWeather city={props.city} weatherSource={props.weatherSource} weatherStatus={props.weatherStatus}
          weatherResult={props.weatherResult} weatherPlaceStatus={props.weatherPlaceStatus} weatherPlaces={props.weatherPlaces}
          weatherPlaceRequiresSelection={props.weatherPlaceRequiresSelection} selectedWeatherPlaceId={props.selectedWeatherPlaceId}
          onCityChange={props.onCityChange} onSearchWeather={props.onSearchWeather} onChoosePlace={props.onChoosePlace}
          onRetryLocalWeather={props.onRetryLocalWeather} />
      </header>
      <div className="lobby-stage">
        {renderJoinStrip()}
        <div className="lobby-teams">
          <TeamRoster team="a" players={props.teams.a} removingId={props.removingId}
            removeDisabled={removeDisabled} onRemove={props.hasRoom ? props.onRemoveGuest : null} />
          <TeamRoster team="b" players={props.teams.b} removingId={props.removingId}
            removeDisabled={removeDisabled} onRemove={props.hasRoom ? props.onRemoveGuest : null} />
        </div>
        {/* Players still picking a side and the match settings share one row, so a short laptop window still fits.
            The match settings come from the lobby presenter, like the sign-in control. */}
        {props.hasRoom && (
          <div className="lobby-extras">
            {renderUndecided()}
            {props.matchSettings}
          </div>
        )}
      </div>
      <footer className="lobby-next">
        {props.hasRoom ? renderStartStep() : renderSetupStep()}
      </footer>
    </main>
  );
}
