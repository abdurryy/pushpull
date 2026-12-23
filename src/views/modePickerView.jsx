// View (TV): Browse modes (#136, #620). Laid out like the home page's mode guide: every mode with its picture in a
// list on the left, and the picked mode's count, name, rule and live board on the right, with Previous and Next.
// Beside the board, a playlist shows the mode's usual preview and then how to use each of its two abilities (#657).
// Players still vote on each round's mode, so picking here only shows how a mode works.
import { Link } from "react-router-dom";
import { previews } from "./homeScenes.js";
import { HomeModeArt } from "./homeModeArt.jsx";
import { ImageSkeleton } from "./imageSkeleton.jsx";
import { ModeAbilityPlaylist } from "./modeAbilityPlaylist.jsx";
import { modeArt } from "./modeArt.js";
import { ModePreviewBoard } from "./modePreviewBoard.jsx";
import { PushMark } from "./pushMark.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TvBallotView } from "./tvBallotView.jsx";
import "./modePickerView.css";

// Where a mode sits in the home guide (previews in homeScenes.js). A mode without a scene goes last.
function guidePosition(mode) {
  const position = previews.findIndex(function isSceneCB(scene) { return scene.id === mode.id; });
  return position === -1 ? previews.length : position;
}

function byGuideOrderCB(first, second) {
  return guidePosition(first) - guidePosition(second);
}

export function ModePickerView(props) {
  if (props.ballot) return <TvBallotView ballot={props.ballot} />;

  // The home guide's order, so "Mode n of 8" and Previous / Next agree on both pages (#624).
  const modes = [...props.modes].sort(byGuideOrderCB);
  // The model always has a picked mode. If its id is unknown, show the first mode rather than an empty page.
  const pickedIndex = Math.max(0, modes.findIndex(function isPickedCB(mode) { return mode.id === props.pickedId; }));
  const picked = modes[pickedIndex];
  const hasExamples = Boolean(picked?.playable && picked.abilities?.length);

  function previousACB() {
    props.onPickMode(modes[pickedIndex === 0 ? modes.length - 1 : pickedIndex - 1].id);
  }

  function nextACB() {
    props.onPickMode(modes[pickedIndex === modes.length - 1 ? 0 : pickedIndex + 1].id);
  }

  // The left and right arrow keys step through the modes, like the home guide. Shortcuts with a modifier are left alone.
  function arrowACB(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft") previousACB();
    else if (event.key === "ArrowRight") nextACB();
    else return;
    event.preventDefault();
  }

  function renderModeCB(mode) {
    const isPicked = mode === picked;
    function pickACB() { props.onPickMode(mode.id); }
    return (
      <li key={mode.id}>
        <button className="mode-picker-mode" type="button" aria-pressed={isPicked} onClick={pickACB}>
          <HomeModeArt mode={mode.id} />
          <span className="mode-picker-mode-name">
            {mode.label}
            {/* Said in words, so the host never mistakes it for a mode in the vote. */}
            {!mode.playable && <span className="mode-picker-soon">Coming soon</span>}
          </span>
          {isPicked && <span className="mode-picker-arrow" aria-hidden="true">›</span>}
        </button>
      </li>
    );
  }

  // A mode with a scripted scene plays it on the live board, which glides as smoothly as the home page (#614).
  // The rule is already written above the board, so the board is described with the mode's alt text (#617).
  // A playable mode with abilities gets the playlist of examples (#657). Its key starts it afresh for every mode,
  // so no clip, pause or timer carries over. A mode without a scene loops its recorded clip, or its still under
  // reduced motion or when the clip fails.
  function renderBoard() {
    const art = modeArt[picked.id];
    const preview = previews.find(function isSceneCB(scene) { return scene.id === picked.id; });
    if (preview && hasExamples) {
      return <ModeAbilityPlaylist key={picked.id} mode={picked} scene={preview} label={art?.alt} />;
    }
    if (preview) {
      return (
        <div className="mode-picker-board">
          <ModePreviewBoard key={preview.id} mode={preview} label={art?.alt} />
        </div>
      );
    }
    const still = art
      ? <img className="mode-picker-still" src={art.src} alt={art.alt} />
      : <span className="icon mode-picker-empty" translate="no" aria-hidden="true">grid_on</span>;
    return (
      <ImageSkeleton className="mode-picker-board" src={art?.clip} stillSrc={art?.src} alt={art ? art.clipAlt : ""}
        stillAlt={art?.alt} fallback={still} />
    );
  }

  function renderProgressCB(mode) {
    return <span key={mode.id} data-current={mode === picked} />;
  }

  function renderModes() {
    if (modes.length === 0) {
      return <StatusMessage kind="empty">No modes to show. Reload the page to try again.</StatusMessage>;
    }
    return (
      <div className="mode-picker-panel" onKeyDown={arrowACB}>
        <nav className="mode-picker-list" aria-labelledby="mode-picker-title">
          <h1 className="mode-picker-title" id="mode-picker-title">Game modes</h1>
          <ul>{modes.map(renderModeCB)}</ul>
        </nav>
        <section className={"mode-picker-detail" + (hasExamples ? " mode-picker-detail-examples" : "")}
          aria-labelledby="mode-picker-name">
          <p className="mode-picker-count numbers">Mode {pickedIndex + 1} of {modes.length}</p>
          {/* aria-live reads the new name and rule when the host picks another mode. */}
          <div className="mode-picker-caption" aria-live="polite" aria-atomic="true">
            <h2 className="mode-picker-name" id="mode-picker-name">{picked.label}</h2>
            <p className="mode-picker-rule">{picked.rule}</p>
          </div>
          {renderBoard()}
          <div className="mode-picker-controls">
            <button className="button button-secondary" type="button" onClick={previousACB}>← Previous</button>
            <span className="mode-picker-progress" aria-hidden="true">{modes.map(renderProgressCB)}</span>
            <button className="button" type="button" onClick={nextACB}>Next →</button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <main className="mode-picker">
      <header className="mode-picker-rail">
        <Link className="mode-picker-brand" to="/" translate="no"><PushMark /> PUSH/PULL</Link>
        <Link className="button button-secondary" to="/tv">Back to lobby</Link>
      </header>
      {renderModes()}
    </main>
  );
}
