// View component: one mode in the TV mode picker's list (#136, #540). A small still, its name as live text, and whether it's picked.
import { ImageSkeleton } from "./imageSkeleton.jsx";
import { modeArt } from "./modeArt.js";
import "./modeTile.css";

export function ModeTile(props) {
  const mode = props.mode;
  // A mode without a still yet shows a plain board-coloured thumbnail with a grid icon, so the rows keep their shape.
  const art = modeArt[mode.id];
  const fallback = <span className="icon mode-tile-fallback" translate="no" aria-hidden="true">grid_on</span>;

  function pickACB() {
    props.onPick(mode.id);
  }

  // The thumbnail is decorative (alt=""): the name sits next to it, and the picked mode's big clip has the description.
  return (
    <button className="mode-tile" type="button" aria-pressed={props.picked} data-playable={mode.playable}
      onClick={pickACB}>
      <ImageSkeleton className="mode-tile-art" src={art?.src} alt="" fallback={fallback} />
      <span className="mode-tile-label">
        <span className="mode-tile-name">
          {props.picked && <span className="icon" translate="no" aria-hidden="true">check_circle</span>}
          {mode.label}
        </span>
        {/* Said in words, not only by the faded still, so the host never mistakes it for a mode in the vote. */}
        {!mode.playable && <span className="mode-tile-soon">Coming soon</span>}
      </span>
    </button>
  );
}
