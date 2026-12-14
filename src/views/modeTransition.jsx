// View component: the next-mode reveal on the TV board between two modes (#124), placed inside the rules card.
// The parent gives it the round ID as its key, so it plays once per round and never on a repeated phase update.
import { PushMark } from "./pushMark.jsx";
import { modeName } from "./modeCopy.js";
import "./modeTransition.css";

// Decorative: the heading and the vote status already say which mode won, so screen readers hear it once.
export function ModeTransition({ modeId }) {
  return (
    <div className="mode-transition" aria-hidden="true">
      <PushMark variant="entry" />
      <div className="mode-transition-words">
        <p className="mode-transition-label">Next mode</p>
        <p className="mode-transition-name">{modeName(modeId)}</p>
      </div>
    </div>
  );
}
