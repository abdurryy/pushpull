// View: shows the account, the player's stats and last games, and lets them edit their profile.
import { Link } from "react-router-dom";
import { AccountAvatar } from "./accountAvatar.jsx";
import { AccountSignIn } from "./accountSignIn.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import "./loginView.css";
import "./profileView.css";

const RESULT_LABELS = { win: "Won", loss: "Lost", tie: "Tied" };

export function ProfileView(props) {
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

  function renderGameCB(game) {
    const date = new Date(game.finishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    const apples = game.teamApples + (game.teamApples === 1 ? " apple" : " apples");
    return (
      <li className="profile-game" key={game.id}>
        <div>
          <p className="profile-game-mode">{game.modeLabel}</p>
          <p className="login-hint">Team {game.team.toUpperCase()}, {apples}, {date}</p>
        </div>
        <p className="profile-game-result">{RESULT_LABELS[game.result]}</p>
      </li>
    );
  }

  function renderGames() {
    if (props.historyStatus === "error") {
      return <StatusMessage kind="error" onRetry={props.onRetryHistory}>Couldn't load your games.</StatusMessage>;
    }
    if (props.historyStatus !== "loaded" && props.historyStatus !== "unsaved") {
      return <StatusMessage>Loading your games…</StatusMessage>;
    }
    if (!props.recentGames.length) {
      return (
        <>
          <p className="login-hint">No games yet. Join a room to play your first one.</p>
          <Link className="button button-secondary" to="/play/join">Join a room</Link>
        </>
      );
    }
    return (
      <>
        {props.historyStatus === "unsaved" && (
          <StatusMessage kind="error" onRetry={props.onRetryHistory}>Couldn't save your latest game.</StatusMessage>
        )}
        <dl className="profile-stats">
          {renderStat("Wins", props.stats.wins)}
          {renderStat("Apples", props.stats.apples)}
          {renderStat("Cancels", props.stats.cancels)}
        </dl>
        <p className="login-hint">A cancel is when you and your teammate steer apart and stop your snake.</p>
        <h3 className="profile-subheading">Last games</h3>
        <ul className="profile-games">{props.recentGames.map(renderGameCB)}</ul>
      </>
    );
  }

  function renderSaveStatus() {
    if (props.profileSaveStatus === "saving") return <StatusMessage>Saving profile…</StatusMessage>;
    if (props.profileSaveStatus === "saved") return <StatusMessage kind="success">Profile saved.</StatusMessage>;
    if (props.profileSaveStatus === "error") {
      return <StatusMessage kind="error" onRetry={props.onRetryProfile}>Couldn't save your profile.</StatusMessage>;
    }
  }

  function renderEditor() {
    if (props.profileLoadStatus === "error") {
      return <StatusMessage kind="error" onRetry={props.onRetryProfile}>Couldn't load your profile.</StatusMessage>;
    }
    if (props.profileLoadStatus !== "loaded") {
      return <StatusMessage>Loading your profile…</StatusMessage>;
    }
    return (
      <>
        <form className="profile-form" key={props.user.uid} onSubmit={saveNameACB}>
          <label htmlFor="display-name">Display name</label>
          <input id="display-name" name="displayName" type="text" defaultValue={props.displayName}
            autoComplete="nickname" maxLength={80} required pattern={".*\\S.*"} />
          <button className="button" type="submit">Save name</button>
        </form>
        <fieldset className="profile-settings">
          <legend>Controller settings</legend>
          <label>
            <input type="checkbox" checked={props.steeringStyle === "buttons"} onChange={steeringStyleChangedACB} />
            Use direction buttons
          </label>
          <label>
            <input type="checkbox" checked={props.leftHanded} onChange={handednessChangeACB} />
            Left-handed layout
          </label>
          <label>
            <input type="checkbox" checked={props.vibration} onChange={vibrationChangeACB} />
            Controller vibration
          </label>
        </fieldset>
        {renderSaveStatus()}
        <Link className="button button-text" to="/play/controller">Try the controller</Link>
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

    const name = props.displayName || props.user.name?.trim() || "Google player";
    const avatar = props.profileLoadStatus === "loaded" ? props.avatar : props.user.photoUrl;
    const pending = props.status === "loading";
    return (
      <>
        <div className="login-card">
          <div className="login-user">
            <AccountAvatar name={name} photoUrl={avatar} />
            <div>
              <p className="login-text"><strong>{name}</strong></p>
              <p className="login-hint">Signed in with Google</p>
            </div>
          </div>
        </div>
        <section className="login-card" aria-labelledby="profile-games-heading">
          <h2 className="profile-heading" id="profile-games-heading">Your games</h2>
          {renderGames()}
        </section>
        <div className="login-card">
          {renderEditor()}
          <button className="button button-secondary" type="button" onClick={props.onSignOut} disabled={pending} aria-busy={pending}>
            {pending ? "Signing out…" : "Sign out"}
          </button>
          {props.status === "error" && <StatusMessage kind="error">Signing out didn't work. Try again.</StatusMessage>}
        </div>
      </>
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
