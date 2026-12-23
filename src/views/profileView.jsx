// View: the leaderboard as one long snake, the player's place on it, their games, their controller settings and signing out.
import { useState } from "react";
import { Link } from "react-router-dom";
import { FaceButton } from "./faceButton.jsx";
import { LoginView } from "./loginView.jsx";
import { resultText } from "./pointsCopy.js";
import { PointsChart } from "./pointsList.jsx";
import { PushMark } from "./pushMark.jsx";
import { rankDetail, rankTitle } from "./rankCopy.js";
import { RoundPoints } from "./roundPoints.jsx";
import { ScoreHelp } from "./scoreHelp.jsx";
import { SlowSaveStatus } from "./slowSaveStatus.jsx";
import { PaleSnake, SnakeFollower, SnakeLeaderboard } from "./snakeLeaderboard.jsx";
import { SnakePortrait } from "./snakePortrait.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import "./boardBackdrop.css";
import "./profileView.css";

const DIZZY_SNAKE = { eyes: { id: "dizzy", color: "ink" }, mouth: { id: "grumpy", color: "ink" } };

export function ProfileView(props) {
  const { players } = props.score;
  const [helpOpen, setHelpOpen] = useState(false);
  // The round whose points are open in the modal.
  const [openRoundId, setOpenRoundId] = useState(null);
  const openGame = props.games.recent.find(function isOpenCB({ id }) { return id === openRoundId; });
  // "unsaved" still has every game on screen, only the newest one isn't in Firebase yet.
  const historyLoaded = props.games.status === "loaded" || props.games.status === "unsaved";
  const profileLoaded = props.profile.loadStatus === "loaded";
  const displayName = props.profile.displayName || props.user?.name?.trim() || "Google player";

  function handednessChangeACB(event) {
    props.onChangeHandedness(event.currentTarget.checked);
  }

  function vibrationChangeACB(event) {
    props.onChangeVibration(event.currentTarget.checked);
  }

  function steeringStyleChangedACB(event) {
    props.onChangeSteeringStyle(event.currentTarget.checked ? "buttons" : "drag");
  }

  function renderHeading() {
    if (props.leaderboard.status !== "loaded") return "Leaderboard";
    if (!players.length) return "The snake needs a head";
    if (players[0].id === props.user.uid) return "You're the head of the snake";
    return <><span className="profile-head-name">{players[0].displayName}</span> is the head of the snake</>;
  }

  function renderHelpButton() {
    return <button className="button button-text" type="button" onClick={openHelpACB}>How the score works</button>;
  }

  function renderLeaderboard() {
    const { status, ownRank } = props.leaderboard;
    if (status === "error") {
      return (
        <div className="profile-leaderboard-error">
          <div className="profile-dizzy"><SnakePortrait snake={DIZZY_SNAKE} viewBox="16 40 68 74" /></div>
          <StatusMessage kind="error" onRetry={props.onRetryLeaderboard}>Couldn't load the leaderboard.</StatusMessage>
        </div>
      );
    }
    if (status !== "loaded" || !players.length) {
      return (
        <>
          <div className="profile-intro">
            {status === "loaded" ? <p>Nobody has a score yet. Be&nbsp;the&nbsp;first.</p> : <p role="status">Loading the leaderboard…</p>}
            {status === "loaded" && renderHelpButton()}
          </div>
          <PaleSnake />
        </>
      );
    }
    return (
      <>
        <div className="profile-intro">
          <p>Average points per round, out&nbsp;of&nbsp;1000.</p>
          {renderHelpButton()}
        </div>
        <SnakeLeaderboard rows={players} ownId={props.user.uid} />
        {ownRank && !ownRank.place && (
          <SnakeFollower name={displayName} snake={props.profile.snake} score={ownRank.score} />
        )}
      </>
    );
  }

  // Without a place to show, the way to a room is still here.
  function renderPanel() {
    const { ownRank } = props.leaderboard;
    if (!ownRank) return <Link className="button" to="/play/join">Join a room</Link>;
    return (
      <section className="profile-panel" aria-labelledby="profile-rank">
        <div className="profile-rank">
          <div>
            <h2 id="profile-rank">{rankTitle(ownRank)}</h2>
            <p>{rankDetail(ownRank)}</p>
          </div>
          <div className="profile-snake"><SnakePortrait snake={props.profile.snake} viewBox="-10 -10 120 143" /></div>
        </div>
        <Link className="button" to="/play/join">Join a room</Link>
        <button className="button profile-change" type="button" onClick={props.onChangeSnake} disabled={!profileLoaded}>
          Change your snake
        </button>
      </section>
    );
  }

  function renderStat(label, value) {
    return (
      <div className="profile-stat">
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    );
  }

  function openHelpACB() { setHelpOpen(true); }
  function closeHelpACB() { setHelpOpen(false); }
  function closeRoundACB() { setOpenRoundId(null); }

  // A round from before the points existed has no button.
  function renderGameCB(game) {
    const { points } = game;
    const team = game.team.toUpperCase();
    function openRoundACB() { setOpenRoundId(game.id); }
    return (
      <li className="profile-game" key={game.id}>
        <span className="team-square" data-team={game.team} aria-hidden="true">{team}</span>
        <div>
          <p className="profile-game-mode">{game.modeLabel}</p>
          <p className="profile-hint"><span className="visually-hidden">Team {team}, </span>{resultText(game)}</p>
        </div>
        {points && (
          <button className="button button-secondary profile-game-points" type="button" onClick={openRoundACB}
            aria-label={points.total + " points in " + game.modeLabel + ", see why"}>
            <PointsChart points={points} parts={props.score.parts} />
            {points.total}
          </button>
        )}
      </li>
    );
  }

  function renderGames() {
    const { status, stats, recent } = props.games;
    if (status === "error") {
      return <StatusMessage kind="error" onRetry={props.onRetryHistory}>Couldn't load your games.</StatusMessage>;
    }
    if (!historyLoaded) return <StatusMessage>Loading your games…</StatusMessage>;
    if (!recent.length) return <p>No games yet. Your first one shows up here.</p>;
    return (
      <>
        <dl className="profile-stats">
          {renderStat("Wins", stats.wins)}
          {renderStat("Apples", stats.apples)}
          {renderStat("Cancels", stats.cancels)}
        </dl>
        {recent.some(function hasPointsCB({ points }) { return points; }) && <p>Tap a round to see how you got your points.</p>}
        <ul className="profile-games">{recent.map(renderGameCB)}</ul>
        {status === "unsaved" && (
          <StatusMessage kind="error" onRetry={props.onRetryHistory}>Couldn't save your latest game.</StatusMessage>
        )}
        <p className="profile-hint">A cancel is when you and your teammate steer apart and stop your snake.</p>
      </>
    );
  }

  function renderSettings() {
    const { leftHanded, vibration, steeringStyle } = props.settings;
    if (props.profile.loadStatus === "error") {
      return <StatusMessage kind="error" onRetry={props.onRetryProfile}>Couldn't load your profile.</StatusMessage>;
    }
    if (!profileLoaded) return <StatusMessage>Loading your profile…</StatusMessage>;
    return (
      <>
        <fieldset className="profile-settings">
          <legend className="visually-hidden">Controller settings</legend>
          <label>
            Use direction buttons
            <input type="checkbox" checked={steeringStyle === "buttons"} onChange={steeringStyleChangedACB} />
          </label>
          <label>
            Left-handed layout
            <input type="checkbox" checked={leftHanded} onChange={handednessChangeACB} />
          </label>
          <label>
            Controller vibration
            <input type="checkbox" checked={vibration} onChange={vibrationChangeACB} />
          </label>
        </fieldset>
        <p className="profile-hint">These save as you change them.</p>
        <Link className="button button-text" to="/play/controller">Try the controller</Link>
      </>
    );
  }

  if (props.authChecked && !props.user) {
    return <LoginView forProfile status={props.status} error={props.error} onSignIn={props.onSignIn} />;
  }
  if (!props.authChecked) {
    return <main className="profile board-backdrop"><StatusMessage>Checking your account…</StatusMessage></main>;
  }

  const signingOut = props.status === "loading";
  return (
    <main className="profile board-backdrop">
      <header className="profile-header">
        <PushMark />
        <Link className="button button-text" to={props.fromJoin ? "/play/join" : "/"}>
          {props.fromJoin ? "Back to join" : "Back to home"}
        </Link>
        <FaceButton name={displayName} snake={props.profile.snake} icon="edit" label={displayName + ", change your name and snake"}
          disabled={!profileLoaded} onClick={props.onChangeSnake} />
      </header>
      {/* It stays at the top of the screen, because a change can come from the snake maker or from the settings. */}
      {profileLoaded && props.profile.saveStatus === "error" && (
        <div className="profile-save-error">
          <StatusMessage kind="error" onRetry={props.onRetryProfile}>Couldn't save your changes. Check your connection.</StatusMessage>
        </div>
      )}
      <h1>{renderHeading()}</h1>
      <section className="profile-leaderboard" aria-label="Leaderboard">{renderLeaderboard()}</section>
      <div className="profile-side">
        {renderPanel()}
        <section className="profile-card" aria-labelledby="profile-games">
          <h2 id="profile-games">Your games</h2>
          {renderGames()}
        </section>
        <section className="profile-card" aria-labelledby="profile-controller">
          <div className="profile-card-heading">
            <h2 id="profile-controller">Controller</h2>
            {props.profile.saveStatus === "saving" && <SlowSaveStatus />}
          </div>
          {renderSettings()}
        </section>
        <button className="button button-secondary profile-sign-out" type="button" onClick={props.onSignOut}
          disabled={signingOut} aria-busy={signingOut}>
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
        {props.status === "error" && <StatusMessage kind="error">Signing out didn't work. Try again.</StatusMessage>}
      </div>
      {openGame && <RoundPoints game={openGame} score={props.score} onClose={closeRoundACB} />}
      {helpOpen && <ScoreHelp score={props.score} onClose={closeHelpACB} />}
    </main>
  );
}
