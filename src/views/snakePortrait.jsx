// View component: draws a player's own snake from its parts (#679). Its size follows the parent.
// shape="head" is the head without anything around the neck. shape="face" is the same head on a round disc, with
// the hat sticking out on top.
import { useId } from "react";
import { EXTRA_ART, EYE_ART, HAT_ART, MOUTH_ART, PATTERN_ART, SKIN_ART } from "./snakeArt.jsx";
import "./snakePortrait.css";

export const SNAKE_COLOR_VALUES = {
  red: "var(--color-error)",
  pink: "var(--color-pink)",
  yellow: "var(--color-yellow)",
  green: "var(--color-success)",
  purple: "var(--color-purple)",
  brown: "var(--color-warning)",
  ink: "var(--color-ink)",
  white: "var(--color-surface)",
};
// Ink marks show on the light colours, and cream marks on the others.
const LIGHT_COLORS = ["pink", "yellow", "white"];

// The body goes on far below the picture, so every crop ends in body.
const BODY = "M16 600V74A34 34 0 0 1 84 74V600Z";
const VIEWS = { full: "-10 -10 120 162", head: "-10 -10 120 120", face: "2.5 16 95 95" };
// These sit below the face, so only the full picture has room for them.
const NECK_EXTRAS = ["bowtie", "scarf", "chain", "tie", "bell", "flowers"];

// The part once in its plain colour, then once more with the pattern on top.
function SnakePart({ art, choice }) {
  const patternId = useId();
  if (!art) return null;
  const color = SNAKE_COLOR_VALUES[choice.color];
  const marks = PATTERN_ART[choice.pattern];
  return (
    <g className="snake-portrait-part" color={color}>
      <g fill={color}>{art}</g>
      {marks && (
        <>
          <pattern id={patternId} width="12" height="12" patternUnits="userSpaceOnUse" stroke="none"
            fill={LIGHT_COLORS.includes(choice.color) ? "var(--color-ink)" : "var(--color-bg)"}>
            {marks}
          </pattern>
          <g fill={"url(#" + patternId + ")"}>{art}</g>
        </>
      )}
    </g>
  );
}

function SnakeSkin({ choice }) {
  const patternId = useId();
  const skin = SKIN_ART[choice?.id];
  if (!skin) return null;
  return (
    <>
      <pattern id={patternId} x="16" y="42" width={skin.width} height={skin.height} patternUnits="userSpaceOnUse"
        color={SNAKE_COLOR_VALUES[choice.color]}>
        {skin.tile}
      </pattern>
      <path d={BODY} fill={"url(#" + patternId + ")"} opacity="0.6" />
    </>
  );
}

// snake: { hat, eyes, mouth, skin, extra }, each { id, color, pattern }. A slot that is left out isn't drawn.
// body: the body's colour, such as a team colour. viewBox: another crop. label: only when no text names the player.
export function SnakePortrait({ snake, shape = "full", body = "var(--color-board-dot)", viewBox, label }) {
  const clipId = useId();
  const face = shape === "face";
  const { hat, eyes, mouth, skin, extra } = snake;
  const showExtra = shape === "full" || !NECK_EXTRAS.includes(extra?.id);

  return (
    <svg className={"snake-portrait snake-portrait-" + shape} viewBox={viewBox ?? VIEWS[shape]}
      preserveAspectRatio="xMidYMin slice" style={{ "--snake-body": body }}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {face && (
        <>
          <clipPath id={clipId}><circle cx="50" cy="63.5" r="47.5" /><path d="M-10 -20H110V63.5H-10Z" /></clipPath>
          <circle className="snake-portrait-disc" cx="50" cy="63.5" r="47.5" />
        </>
      )}
      <g clipPath={face ? "url(#" + clipId + ")" : undefined}>
        <path d={BODY} fill="var(--snake-body)" />
        <SnakeSkin choice={skin} />
        {/* The headband goes under the hat, and everything else sits in front of the face. */}
        <SnakePart art={MOUTH_ART[mouth?.id]} choice={mouth} />
        <SnakePart art={EYE_ART[eyes?.id]} choice={eyes} />
        {showExtra && <SnakePart art={EXTRA_ART[extra?.id]} choice={extra} />}
        <SnakePart art={HAT_ART[hat?.id]} choice={hat} />
      </g>
    </svg>
  );
}
