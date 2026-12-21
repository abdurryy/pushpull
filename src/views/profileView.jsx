// View: shows the account, the player's last game, stats and earlier games, and lets them edit their settings.
import { Link } from "react-router-dom";
import { AccountAvatar } from "./accountAvatar.jsx";
import { AccountSignIn } from "./accountSignIn.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import "./loginView.css";
import "./profileView.css";

const RESULT_LABELS = { win: "Won", loss: "Lost", tie: "Tied" };
const LAST_RESULT_LABELS = { win: "You won", loss: "You lost", tie: "You tied" };

export function ProfileView(props) {
  // "unsaved" still has every game on screen, only the newest one isn't in Firebase yet.
  const historyLoaded = props.games.status === "loaded" || props.games.status === "unsaved";

  function saveNameACB(event) {
    event.preventDefault();
    props.onSaveName(event.currentTarget.elements.displayName.value);
  }

  function handednessChangeACB(event) {
    props.onChangeHandedness(event.currentTarget.checked);
  }

  function vibrationChangeACB(event) {
    props.onChangeVibration(event.currentTarget.checked);
  }

  function steeringStyleChangedACB(event) {
    props.onChangeSteeringStyle(event.currentTarget.checked ? "buttons" : "drag");
  }

  function renderStat(label, value) {
    return (
      <div className="profile-stat">
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    );
  }

  function describeGame(game) {
    const date = new Date(game.finishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    const apples = game.teamApples + (game.teamApples === 1 ? " apple" : " apples");
    return "Team " + game.team.toUpperCase() + ", " + apples + ", " + date;
  }

  function renderLastGame(game) {
    return (
      <div className="profile-last-game">
        <p className="profile-last-result">{LAST_RESULT_LABELS[game.result]}</p>
        <p className="profile-game-mode">{game.modeLabel}</p>
        <p className="login-hint">{describeGame(game)}</p>
      </div>
    );
  }

  function renderGameCB(game) {
    return (
      <li className="profile-game" key={game.id}>
        <div>
          <p className="profile-game-mode">{game.modeLabel}</p>
          <p className="login-hint">{describeGame(game)}</p>
        </div>
        <p className="profile-game-result">{RESULT_LABELS[game.result]}</p>
      </li>
    );
  }

  function renderLatest() {
    const { status, lastGame } = props.games;
    if (status === "error") {
      return <StatusMessage kind="error" onRetry={props.onRetryHistory}>Couldn't load your games.</StatusMessage>;
    }
    if (!historyLoaded) {
      return <StatusMessage>Loading your games…</StatusMessage>;
    }
    if (!lastGame) {
      return (
        <>
          <p className="login-hint">No games yet. Join a room to play your first one.</p>
          <Link className="button button-secondary" to="/play/join">Join a room</Link>
        </>
      );
    }
    return (
      <>
        {renderLastGame(lastGame)}
        {status === "unsaved" && (
          <StatusMessage kind="error" onRetry={props.onRetryHistory}>Couldn't save your latest game.</StatusMessage>
        )}
      </>
    );
  }

  // Only shown once there is a game. Loading, empty and error are told in the "Last game" card.
  function renderHistory() {
    const { stats, earlierGames } = props.games;
    return (
      <section className="login-card" aria-labelledby="profile-history-heading">
        <h2 className="profile-heading" id="profile-history-heading">All your games</h2>
        <dl className="profile-stats">
          {renderStat("Wins", stats.wins)}
          {renderStat("Apples", stats.apples)}
          {renderStat("Cancels", stats.cancels)}
        </dl>
        <p className="login-hint">A cancel is when you and your teammate steer apart and stop your snake.</p>
        {earlierGames.length > 0 && (
          <>
            <h3 className="profile-heading">Earlier games</h3>
            <ul className="profile-games">{earlierGames.map(renderGameCB)}</ul>
          </>
        )}
      </section>
    );
  }

  function renderLeaderboard() {
    const { status, rows } = props.leaderboard;
    if (status === "error") {
      return <StatusMessage kind="error" onRetry={props.onRetryLeaderboard}>Couldn't load the leaderboard.</StatusMessage>;
    }
    if (status !== "loaded") return <StatusMessage>Loading the leaderboard…</StatusMessage>;
    if (!rows.length) return <StatusMessage kind="empty">No ranked players yet.</StatusMessage>;
    return (
      <ol className="profile-leaderboard">
        {rows.map(function playerCB(player) {
          return (
            <li key={player.id}>
              <div className="profile-game">
                <span className="profile-leaderboard-name">
                  {player.displayName}{player.id === props.user.uid && <strong> (you)</strong>}
                </span>
                <span className="profile-game-result">{player.wins} {player.wins === 1 ? "win" : "wins"}</span>
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  // Idle, saving and saved are one line each, so the controls don't jump when a save starts or finishes.
  function renderSaveStatus() {
    const { saveStatus } = props.profile;
    if (saveStatus === "saving") return <StatusMessage>Saving profile…</StatusMessage>;
    if (saveStatus === "saved") return <StatusMessage kind="success">Profile saved.</StatusMessage>;
    if (saveStatus === "error") {
      return (
        <StatusMessage kind="error" onRetry={props.onRetryProfile}>
          Couldn't save your changes. Check your connection.
        </StatusMessage>
      );
    }
    return <p className="login-hint">These save as you change them.</p>;
  }

  function renderSettings() {
    const { loadStatus, displayName } = props.profile;
    const { leftHanded, vibration, steeringStyle } = props.settings;
    if (loadStatus === "error") {
      return <StatusMessage kind="error" onRetry={props.onRetryProfile}>Couldn't load your profile.</StatusMessage>;
    }
    if (loadStatus !== "loaded") {
      return <StatusMessage>Loading your profile…</StatusMessage>;
    }
    return (
      <>
        <fieldset className="profile-settings">
          <legend className="visually-hidden">Controller settings</legend>
          <label>
            <input type="checkbox" checked={steeringStyle === "buttons"} onChange={steeringStyleChangedACB} />
            Use direction buttons
          </label>
          <label>
            <input type="checkbox" checked={leftHanded} onChange={handednessChangeACB} />
            Left-handed layout
          </label>
          <label>
            <input type="checkbox" checked={vibration} onChange={vibrationChangeACB} />
            Controller vibration
          </label>
        </fieldset>
        {renderSaveStatus()}
        <form className="profile-form" onSubmit={saveNameACB}>
          <label htmlFor="display-name">Display name</label>
          <input id="display-name" name="displayName" type="text" defaultValue={displayName}
            autoComplete="nickname" maxLength={80} required pattern={".*\\S.*"} />
          <button className="button" type="submit">Save name</button>
        </form>
        <Link className="button button-text profile-try-link" to="/play/controller">Try the controller</Link>
      </>
    );
  }

  function renderContent() {
    if (!props.authChecked) {
      return <StatusMessage>Checking your account…</StatusMessage>;
    }
    if (!props.user) {
      return (
        <div className="login-card">
          <p className="login-hint">Sign in to see your profile.</p>
          <AccountSignIn status={props.status} error={props.error} onSignIn={props.onSignIn} />
        </div>
      );
    }

    const { displayName, avatar, loadStatus } = props.profile;
    const name = displayName || props.user.name?.trim() || "Google player";
    const photoUrl = loadStatus === "loaded" ? avatar : props.user.photoUrl;
    const pending = props.status === "loading";
    // The key starts the page over for another account, so a half-typed name never carries over.
    return (
      <div className="profile-content" key={props.user.uid}>
        <div className="login-user">
          <AccountAvatar name={name} photoUrl={photoUrl} />
          <div>
            <p className="profile-name">{name}</p>
            <p className="login-hint">Signed in with Google</p>
          </div>
        </div>
        <section className="login-card" aria-labelledby="profile-games-heading">
          <h2 className="profile-heading" id="profile-games-heading">Last game</h2>
          {renderLatest()}
        </section>
        <section className="login-card" aria-labelledby="profile-settings-heading">
          <h2 className="profile-heading" id="profile-settings-heading">Settings</h2>
          {renderSettings()}
        </section>
        {historyLoaded && props.games.lastGame && renderHistory()}
        <section className="login-card" aria-labelledby="profile-leaderboard-heading">
          <h2 className="profile-heading" id="profile-leaderboard-heading">Global leaderboard</h2>
          {renderLeaderboard()}
        </section>
        <button className="button button-secondary" type="button" onClick={props.onSignOut} disabled={pending} aria-busy={pending}>
          {pending ? "Signing out…" : "Sign out"}
        </button>
        {props.status === "error" && <StatusMessage kind="error">Signing out didn't work. Try again.</StatusMessage>}
      </div>
    );
  }

  return (
    <main className="login">
      <Link className="login-home-link" to="/">Back to home</Link>
      <h1 className="profile-title">Your profile</h1>
      {renderContent()}
    </main>
  );
}
