// View (TV): the mode picker (#136, #540). Every mode in a list on the left, and the picked mode's looping gameplay
// clip with its name and rule on the right. Players still vote on each round's mode, so picking here only shows how a mode works.
import { Link } from "react-router-dom";
import { previews } from "./homeScenes.js";
import { ImageSkeleton } from "./imageSkeleton.jsx";
import { modeArt } from "./modeArt.js";
import { ModePreviewBoard } from "./modePreviewBoard.jsx";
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

  // A mode with a scripted scene plays it on the live board, which glides as smoothly as the home page (#614).
  // The rule is already written next to the board, so the board is described with the mode's alt text (#617).
  // The other modes loop their recorded clip. With reduced motion the browser shows the still instead,
  // and if the clip can't load, the still takes its place. A mode with neither keeps the board-coloured box.
  function renderClip(mode) {
    const art = modeArt[mode.id];
    const preview = previews.find(function isModeCB(scene) { return scene.id === mode.id; });
    if (preview) {
      return (
        <div className="mode-picker-clip mode-picker-live">
          <ModePreviewBoard key={preview.id} mode={preview} label={art?.alt} />
        </div>
      );
    }
    const still = art
      ? <img className="mode-picker-clip-still" src={art.src} alt={art.alt} />
      : <span className="icon mode-picker-clip-empty" translate="no" aria-hidden="true">grid_on</span>;
    return (
      <ImageSkeleton className="mode-picker-clip" src={art?.clip} stillSrc={art?.src} alt={art ? art.clipAlt : ""}
        stillAlt={art?.alt} fallback={still} />
    );
  }

  // The picked mode's rule, said once in words. aria-live reads it out when the host picks another mode.
  function renderDetail() {
    const picked = props.modes.find(function isPickedCB(mode) { return mode.id === props.pickedId; });
    if (!picked) {
      return <p className="mode-picker-muted" aria-live="polite">Pick a mode to see how it plays.</p>;
    }
    return (
      <>
        {renderClip(picked)}
        <div className="mode-picker-text" aria-live="polite">
          <h2 className="mode-picker-name">{picked.label}</h2>
          <p className="mode-picker-rule">{picked.rule}</p>
          <p className="mode-picker-muted">
            {picked.playable ? "Playable. It can come up in the vote before a round." : "Coming soon. It isn't in the vote yet."}
          </p>
        </div>
      </>
    );
  }

  function renderModes() {
    if (props.modes.length === 0) {
      return <StatusMessage kind="empty">No modes to show. Reload the page to try again.</StatusMessage>;
    }
    return (
      <div className="mode-picker-body">
        <ul className="mode-picker-list">{props.modes.map(renderTileCB)}</ul>
        <section className="mode-picker-detail" aria-label="Picked mode">{renderDetail()}</section>
      </div>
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
