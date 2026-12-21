// View (TV): the mode picker (#136). Every approved mode as a tile, and the picked mode's name and rule underneath.
// Players still vote on each round's mode, so picking here only shows how a mode works.
import { Link } from "react-router-dom";
import { ModeTile } from "./modeTile.jsx";
import { PushMark } from "./pushMark.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TvBallotView } from "./tvBallotView.jsx";
import "./modePickerView.css";

export function ModePickerView(props) {
  if (props.ballot) return <TvBallotView ballot={props.ballot} />;

  function renderTileCB(mode) {
    return (
      <li key={mode.id}>
        <ModeTile mode={mode} picked={mode.id === props.pickedId} onPick={props.onPickMode} />
      </li>
    );
  }

  // The picked mode's rule, said once in words. aria-live reads it out when the host picks another tile.
  function renderDetail() {
    const picked = props.modes.find(function isPickedCB(mode) { return mode.id === props.pickedId; });
    if (!picked) return <p className="mode-picker-muted">Pick a mode to see how it works.</p>;
    return (
      <>
        <h2 className="mode-picker-name">{picked.label}</h2>
        <p className="mode-picker-rule">{picked.rule}</p>
        <p className="mode-picker-muted">
          {picked.playable ? "Playable. It can come up in the vote before a round." : "Coming soon. It isn't in the vote yet."}
        </p>
      </>
    );
  }

  function renderModes() {
    if (props.modes.length === 0) {
      return <StatusMessage kind="empty">No modes to show. Reload the page to try again.</StatusMessage>;
    }
    return (
      <>
        <ul className="mode-picker-grid">{props.modes.map(renderTileCB)}</ul>
        <section className="mode-picker-detail" aria-live="polite">{renderDetail()}</section>
      </>
    );
  }

  return (
    <main className="mode-picker">
      <header className="mode-picker-rail">
        <Link className="mode-picker-brand" to="/" translate="no"><PushMark /> PUSH/PULL</Link>
        <Link className="button button-secondary" to="/tv">Back to lobby</Link>
      </header>
      <div className="mode-picker-stage">
        <div className="mode-picker-heading">
          <h1 className="mode-picker-title">Modes</h1>
          <p className="mode-picker-muted">Players vote between two playable modes before each round.</p>
        </div>
        {renderModes()}
      </div>
    </main>
  );
}
