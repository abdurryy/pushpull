// View (TV): the lobby. A white card with the QR code and room code in the middle, a snake for each team on either
// side, and a bottom row with the match length, who is still picking a side, the status and Start match.
// Before a room exists the card is the setup steps instead. Design: issue #632.
import { useDeferredValue } from "react";
import { Link } from "react-router-dom";
import { PlayerAvatar } from "./accountAvatar.jsx";
import { CloseRoomButton } from "./closeRoomButton.jsx";
import { JoinQrCode } from "./joinQrCode.jsx";
import { LobbySetup } from "./lobbySetup.jsx";
import { LobbyWeather } from "./lobbyWeather.jsx";
import { MusicTrack } from "./musicTrack.jsx";
import { PushMark } from "./pushMark.jsx";
import { RemovePlayerButton } from "./removePlayerButton.jsx";
import { RoomCode } from "./roomCode.jsx";
import { ScreenChange, Stays } from "./screenChange.jsx";
import { NextModeSound, SoundCues } from "./soundCues.jsx";
import { SoundToggle } from "./soundToggle.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TeamSnake } from "./teamSnake.jsx";
import { TvBallotView } from "./tvBallotView.jsx";
import "./lobbyView.css";

export function LobbyView(props) {
  function startRoundACB() {
    props.onStartRound();
  }

  // The host can't remove anyone while the room is closing, offline, starting a round or already removing someone.
  const removeDisabled = props.closing || !props.connected || props.roundStarting || Boolean(props.removingId);

  // One sound button for the lobby and the vote.
  const soundToggle = <SoundToggle muted={!props.soundOn} onToggle={props.onToggleSound} />;

  // The loudest thing: the QR code, with the address and the room code for typing it in by hand.
  function renderJoinCard() {
    return (
      <Stays name="main">
        <section className="lobby-card lobby-join" aria-labelledby="lobby-join-title">
          <h1 id="lobby-join-title" className="lobby-title">Join on your phone</h1>
          <div className="lobby-qr"><JoinQrCode code={props.code} /></div>
          <p className="lobby-join-hint">Scan, or type the code at <strong>{window.location.host}</strong></p>
          <div className="lobby-code"><RoomCode code={props.code} /></div>
        </section>
      </Stays>
    );
  }

  // Before a room exists: sign in and create a room. The sign-in control comes from the login presenter.
  function renderSetup() {
    return (
      <LobbySetup authChecked={props.authChecked} signedIn={props.signedIn} signIn={props.signIn}
        roomsAvailable={props.roomsAvailable} connected={props.connected} creating={props.creating}
        restoringCode={props.restoringCode} restoreFailed={props.restoreFailed} roomError={props.roomError}
        onCreateRoom={props.onCreateRoom} onRetryRestore={props.onRetryRestore} />
    );
  }

  function renderSnake(team) {
    return (
      <TeamSnake team={team} players={props.hasRoom ? props.teams[team] : []} removingId={props.removingId}
        removeDisabled={removeDisabled} onRemove={props.hasRoom ? props.onRemoveGuest : null} />
    );
  }

  function renderRemove(player) {
    return (
      <RemovePlayerButton player={player} removing={player.id === props.removingId}
        disabled={removeDisabled} onRemove={props.onRemoveGuest} />
    );
  }

  function renderPickerCB(player) {
    return (
      <li key={player.id} className="lobby-picker">
        <PlayerAvatar name={player.name} team={player.side === "center" ? undefined : player.side} snake={player.snake} />
        <strong>{player.name}</strong>
        {renderRemove(player)}
      </li>
    );
  }

  // One labelled row of pills, such as "Picking a side" or "Also on Team A".
  function renderGroupCB(group) {
    const labelId = "lobby-pickers-label-" + group.id;
    return (
      <div key={group.id} className="lobby-picker-group">
        <span id={labelId} className="lobby-pickers-label">{group.label}</span>
        <ul className="lobby-picker-list" aria-labelledby={labelId}>{group.players.map(renderPickerCB)}</ul>
      </div>
    );
  }

  // Players without a seat on a snake: those who haven't picked a team yet, and a third or fourth player on a team
  // (a snake has two seats). One picker alone gets a sentence; otherwise each kind gets a label and a pill each,
  // so the host can always see and remove everyone.
  function renderPickers() {
    const pickers = props.teams.center;
    const groups = [
      { id: "center", label: "Picking a side", players: pickers },
      { id: "a", label: "Also on Team A", players: props.teams.a.slice(2) },
      { id: "b", label: "Also on Team B", players: props.teams.b.slice(2) },
    ].filter(function hasPlayersCB(group) { return group.players.length > 0; });
    if (groups.length === 0) return null;
    if (groups.length === 1 && pickers.length === 1) {
      const player = pickers[0];
      return (
        <p className="lobby-picker lobby-picker-one">
          <PlayerAvatar name={player.name} snake={player.snake} />
          <span><strong>{player.name}</strong> is picking a side</span>
          {renderRemove(player)}
        </p>
      );
    }
    return <div className="lobby-pickers">{groups.map(renderGroupCB)}</div>;
  }

  // Why Start match is still disabled, or that everyone's in. StatusMessage reads each change out.
  function renderStatus() {
    if (props.closing) return <StatusMessage kind="loading">Closing room…</StatusMessage>;
    if (props.roomError) return <StatusMessage kind="error">{props.roomError}</StatusMessage>;
    if (props.voteStatus) return <StatusMessage kind="loading">{props.voteStatus}</StatusMessage>;
    if (props.startBlockedReason) return <StatusMessage kind="waiting">{props.startBlockedReason}</StatusMessage>;
    if (props.interrupted) {
      return <StatusMessage kind="waiting">The interrupted round ended without a point. Play again from the lobby.</StatusMessage>;
    }
    return <StatusMessage kind="success">Everyone's in. Start when you're ready.</StatusMessage>;
  }

  // The match settings come from the lobby presenter, like the sign-in control.
  function renderBottomRow() {
    return (
      <footer className="lobby-bottom">
        <div className="lobby-settings">{props.matchSettings}</div>
        <div className="lobby-status">
          {renderPickers()}
          {renderStatus()}
        </div>
        <button className="button lobby-start" type="button" onClick={startRoundACB}
          disabled={Boolean(props.startBlockedReason) || props.roundStarting} aria-busy={props.roundStarting}>
          {props.matchStarted ? "Continue match" : "Start match"}
        </button>
      </footer>
    );
  }

  // The shared vote and the winning mode take the lobby's place on the whole TV.
  function renderBallot() {
    return (
      <TvBallotView ballot={props.ballot} error={props.roomError} soundToggle={soundToggle} teams={props.teams}>
        <MusicTrack name="lobby" muted={!props.soundOn} />
      </TvBallotView>
    );
  }

  const lobby = (
    <main className="lobby">
      {/* The relaxed lobby track plays while friends join an open room (design.md, Sound). */}
      <MusicTrack name={props.hasRoom ? "lobby" : null} muted={!props.soundOn} />
      {/* A pop when a player joins or leaves (design.md, Game feel). The snakes show the same change. */}
      <SoundCues cues={props.lobbyEvents} />
      <header className="lobby-top">
        <Stays name="logo" kind="fit">
          <Link className="lobby-brand" to="/" translate="no"><PushMark /> PUSH/PULL</Link>
        </Stays>
        <div className="lobby-top-actions">
          <LobbyWeather city={props.city} weatherSource={props.weatherSource} weatherStatus={props.weatherStatus}
            weatherResult={props.weatherResult} weatherPlaceStatus={props.weatherPlaceStatus} weatherPlaces={props.weatherPlaces}
            weatherPlaceRequiresSelection={props.weatherPlaceRequiresSelection} selectedWeatherPlaceId={props.selectedWeatherPlaceId}
            onCityChange={props.onCityChange} onSearchWeather={props.onSearchWeather} onChoosePlace={props.onChoosePlace}
            onRetryLocalWeather={props.onRetryLocalWeather} />
          {props.hasRoom && soundToggle}
          {props.hasRoom && <CloseRoomButton disabled={props.closing || !props.connected} onCloseRoom={props.onCloseRoom} />}
        </div>
      </header>
      {/* The card comes first, so its heading is read first. CSS puts it between the two snakes. */}
      <div className="lobby-middle">
        {props.hasRoom ? renderJoinCard() : renderSetup()}
        {renderSnake("a")}
        {renderSnake("b")}
      </div>
      {props.hasRoom && renderBottomRow()}
    </main>
  );

  let screenName = props.hasRoom ? "lobby" : "setup";
  if (props.ballot && props.connected) screenName = "ballot";
  // A room that closes and a lost connection show at once.
  const roomClosed = useDeferredValue(props.hasRoom) && !props.hasRoom;

  // The next-mode sound waits for the room, so a TV that opens on the Next mode screen doesn't play it late.
  return (
    <>
      {props.hasRoom && <NextModeSound ballot={props.ballot} />}
      <ScreenChange name={screenName} instant={!props.connected || roomClosed}>
        {screenName === "ballot" ? renderBallot() : lobby}
      </ScreenChange>
    </>
  );
}
