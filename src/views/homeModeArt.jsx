// View artwork: close-ups of the eight rules for the Home guide, drawn at menu size.
import { APPLE_ART, pickupColors } from "./pickupArt.js";

export function AppleArt() {
  function drawShapeCB({ d, fill, stroke, width }) {
    return <path key={d} d={d} fill={fill ? "var(" + pickupColors[fill] + ")" : "none"}
      stroke={stroke && "var(" + pickupColors[stroke] + ")"} strokeWidth={width} />;
  }
  return APPLE_ART.map(drawShapeCB);
}

const orange = "var(--color-team-a)";
const blue = "var(--color-team-b)";
const ink = "var(--color-ink)";
const white = "var(--color-surface)";

// Both eyes look along the track, like the faces on the game canvas.
function Eyes({ x, y }) {
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <circle cy="-3.6" r="3.3" fill={white} />
      <circle cy="3.6" r="3.3" fill={white} />
      <circle cx="1" cy="-3.6" r="1.85" fill={ink} />
      <circle cx="1" cy="3.6" r="1.85" fill={ink} />
    </g>
  );
}

function Rival({ colour }) {
  return (
    <g>
      <path d="M12 32V22Q12 13 21 13H37" stroke={colour} strokeWidth="17" />
      <path d="M20 10l-2 3 2 3m6-6-2 3 2 3" stroke={white} opacity=".45" strokeWidth="2" />
      <Eyes x="39" y="13" />
    </g>
  );
}

function Wall() {
  return (
    <g>
      <rect x="4" y="7" width="11" height="42" rx="3" fill="var(--color-sunken)" stroke={ink} strokeWidth="3" />
      <path d="M5 22l9-10M5 34l9-10M5 46l9-10" stroke={ink} strokeWidth="4" />
    </g>
  );
}

const pictures = {
  "double-snake": (
    <>
      <Rival colour={orange} />
      <g transform="rotate(180 32 28)"><Rival colour={blue} /></g>
    </>
  ),
  "orchard-sprint": (
    <>
      <path d="M9 18h10M4 28h12M9 38h9" stroke={orange} strokeWidth="4" />
      <g transform="translate(15 4) scale(1.5) rotate(12 16 16)"><AppleArt /></g>
    </>
  ),
  wraparound: (
    <>
      <ellipse cx="11" cy="28" rx="7" ry="20" fill="var(--color-team-b-soft)" stroke={blue} strokeWidth="4" />
      <ellipse cx="53" cy="28" rx="7" ry="20" fill="var(--color-team-b-soft)" stroke={blue} strokeWidth="4" />
      <path d="M11 20h15a8 8 0 0 1 0 16H11ZM53 20h-6a8 8 0 0 0 0 16h6Z" fill={orange} />
      <path d="M11 8a7 20 0 0 0 0 40M53 8a7 20 0 0 1 0 40" stroke={blue} strokeWidth="4" />
      <Eyes x="28" y="28" />
    </>
  ),
  "in-sync": (
    <>
      <path d="M12 16h15" stroke={orange} strokeWidth="16" />
      <path d="M12 40h15" stroke={blue} strokeWidth="16" />
      <Eyes x="29" y="16" />
      <Eyes x="29" y="40" />
      <path d="M43 10l6 6-6 6m10-12 6 6-6 6" stroke={orange} strokeWidth="4" />
      <path d="M43 34l6 6-6 6m10-12 6 6-6 6" stroke={blue} strokeWidth="4" />
    </>
  ),
  "checkpoint-chase": (
    <>
      <path d="M51 47H23C7 47 5 35 14 35" stroke={blue} strokeWidth="3.5" strokeDasharray="2 7" />
      <circle cx="53" cy="47" r="5" fill={blue} />
      <g transform="rotate(10 27 24)">
        <path d="M23 41V7" stroke={orange} strokeWidth="6" />
        <path d="M25 6h32v24H25Z" fill={white} stroke={ink} strokeWidth="3" />
        <path d="M25 6h8v8h-8zm16 0h8v8h-8zm-8 8h8v8h-8zm16 0h8v8h-8zm-24 8h8v8h-8zm16 0h8v8h-8z" fill={ink} />
      </g>
    </>
  ),
  "hot-apple": (
    <>
      <path d="M32 54C12 54 4 38 14 18q0 9 6 10C17 17 34 14 30 1q14 6 13 22l8-8q-2 7 3 16c3 13-7 23-22 23Z" fill={orange} />
      <path d="M32 52q-19-2-12-19l5 4q-1-8 9-16l5 12 6-6q7 22-13 25Z" fill="var(--color-team-a-soft)" />
      <g transform="translate(15 20) scale(1.06)"><AppleArt /></g>
    </>
  ),
  "closing-walls": (
    <>
      <Wall />
      <g transform="rotate(180 32 28)"><Wall /></g>
      <path d="M22 21l6 7-6 7" stroke={orange} strokeWidth="5" />
      <path d="M42 21l-6 7 6 7" stroke={blue} strokeWidth="5" />
    </>
  ),
  switcheroo: (
    <>
      <path d="M8 14c22 0 22 28 44 28m-5-8 9 8-9 8" stroke={orange} strokeWidth="7" />
      <path d="M8 42c22 0 22-28 44-28" stroke="var(--mode-paper)" strokeWidth="13" />
      <path d="M8 42c22 0 22-28 44-28m-5-8 9 8-9 8" stroke={blue} strokeWidth="7" />
    </>
  ),
};

export function HomeModeArt({ mode }) {
  return (
    <svg className="home-mode-art" viewBox="0 0 64 56" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {pictures[mode]}
    </svg>
  );
}
