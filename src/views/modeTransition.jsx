// View component: the next-mode reveal on the TV board between two modes (#124), placed inside the rules card.
// The parent gives it the round ID as its key, so it plays once per round and never on a repeated phase update.
import { useState } from "react";
import { PushMark } from "./pushMark.jsx";
import { SoundCues } from "./soundCues.jsx";
import { modeName } from "./modeCopy.js";
import "./modeTransition.css";

// SoundCues treats cues it already has when it mounts as played, so the cue is only added once the reveal starts.
const REVEAL_CUES = [{ id: "next-mode", kind: "nextMode" }];

// Decorative: the heading and the vote status already say which mode won, so screen readers hear it once.
export function ModeTransition({ modeId }) {
  const [revealed, setRevealed] = useState(false);

  // The sound starts with the card's own motion, like the clash in the round intro (#151). With reduced motion the
  // animation still starts, with no duration, so the cue still plays with the words.
  function revealStartedACB() {
    setRevealed(true);
  }

  return (
    <div className="mode-transition" aria-hidden="true" onAnimationStart={revealStartedACB}>
      <SoundCues cues={revealed ? REVEAL_CUES : undefined} />
      <PushMark variant="entry" />
      <div className="mode-transition-words">
        <p className="mode-transition-label">Next mode</p>
        <p className="mode-transition-name">{modeName(modeId)}</p>
      </div>
    </div>
  );
}
