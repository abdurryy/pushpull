// View (TV): the lobby. Shows the room code and QR code, both teams filling up live, the weather search, the match settings
// and Start match.
// Layout from docs/visual-direction (lobby reference): rail on top, join strip, teams, and the next step at the bottom.
import QRCode from "react-qr-code";
import { Link } from "react-router-dom";
import { CloseRoomButton } from "./closeRoomButton.jsx";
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
import { formatWeatherPlace, WeatherPlaceResults } from "./weatherPlaceResults.jsx";
import "./lobbyView.css";

// The address a phone opens after scanning: this same site, on the join screen with the code filled in.
function joinUrl(code) {
  return new URL("/play/join?code=" + code, window.location.href).href;
}

// One short line about the weather, e.g. "Stockholm, Sweden: 4 m/s wind, rain or snow, night".
// "near you" marks the weather found from the host's location, so it reads as a guess the host can change.
// Without the place, e.g. "4 m/s wind, rain or snow, night", for when the list of matching cities already names it.
function describeWeather(result, nearYou, withPlace = true) {
  const weather = result.weather;
  const wet = weather.precipitation > 0 ? "rain or snow" : "dry";
  const light = weather.isDay ? "daytime" : "night";
  const conditions = weather.windSpeed + " m/s wind, " + wet + ", " + light;
  if (!withPlace) return conditions;
  return formatWeatherPlace(result.city) + (nearYou ? " (near you)" : "") + ": " + conditions;
}

// The weather line stays on one row of the rail, so a long one ends in "…" and the title shows all of it on hover.
function weatherLine(text) {
  return <p className="lobby-weather-result" role="status" title={text}>{text}</p>;
}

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

  function cityInputACB(event) {
    props.onCityChange(event.target.value);
  }

  function weatherSubmitACB(event) {
    event.preventDefault();
    props.onSearchWeather();
  }

  function retryLocalWeatherACB() {
    props.onRetryLocalWeather();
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
            ? <QRCode value={joinUrl(props.code)} title={"QR code that opens the join screen for room " + props.code}
                fgColor="var(--color-ink)" bgColor="var(--color-surface)" viewBox="0 0 256 256" />
            : <span className="icon lobby-qr-empty" translate="no" aria-hidden="true">qr_code_2</span>}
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

  // Nobody has typed a city: the weather where the host is, found when the lobby opened.
  function renderLocalWeatherStatus() {
    if (props.weatherStatus === "loading") {
      return <StatusMessage kind="searching">Finding the weather where you are… You can start in clear conditions.</StatusMessage>;
    }
    if (props.weatherStatus === "error") {
      return (
        <StatusMessage kind="error" onRetry={retryLocalWeatherACB}>
          No weather near you. Type a city, or start in clear conditions.
        </StatusMessage>
      );
    }
    if (props.weatherStatus === "done") {
      return weatherLine(describeWeather(props.weatherResult, true));
    }
    return <p className="lobby-muted">No weather yet. Type a city, or start in clear conditions.</p>;
  }

  function renderWeatherStatus() {
    if (props.weatherSource === "local") return renderLocalWeatherStatus();
    // The city picker beside the forecast already names the chosen place.
    const withPlace = props.weatherPlaces.length <= 1 && !props.weatherPlaceRequiresSelection;
    return (
      <WeatherPlaceResults searchStatus={props.weatherPlaceStatus} places={props.weatherPlaces}
        requiresSelection={props.weatherPlaceRequiresSelection} selectedId={props.selectedWeatherPlaceId} forecastStatus={props.weatherStatus}
        onSearch={props.onSearchWeather} onChoosePlace={props.onChoosePlace}>
        {props.weatherResult && weatherLine(describeWeather(props.weatherResult, false, withPlace))}
      </WeatherPlaceResults>
    );
  }

  // The weather search works in every state, so the host can pick a city while players join.
  function renderWeather() {
    const searching = props.weatherPlaceStatus === "loading";
    return (
      <section className="lobby-weather" aria-label="Weather">
        <form className="lobby-weather-form" onSubmit={weatherSubmitACB}>
          <label className="lobby-weather-label" htmlFor="lobby-city">City</label>
          <input id="lobby-city" className="lobby-weather-input" value={props.city} onChange={cityInputACB}
            placeholder="Stockholm" autoComplete="address-level2" />
          <button className="button button-secondary" type="submit"
            disabled={props.city.trim() === "" || searching} aria-busy={searching}>
            Check weather
          </button>
        </form>
        <div className="lobby-weather-status">{renderWeatherStatus()}</div>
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
          {/* The mode picker is its own TV screen: the lobby has no art (docs/visual-direction, Artwork scale). */}
          <Link className="button button-text" to="/tv/modes">Browse modes</Link>
          {props.canPractice && (
            <button type="button" className="button button-secondary" disabled={props.practicePending} onClick={props.onPractice}>
              {props.practicePending ? "Starting practice…" : "Practice steering"}
            </button>
          )}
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
        {renderWeather()}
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
