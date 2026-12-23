// View art: every hat, pair of eyes, mouth, skin and extra a snake can have, drawn in one 100-wide space (#679).
// snakePortrait.jsx sets the fill to the part's cloth (its colour, or the pattern on it) and the outline to ink.
// So a shape without its own fill is cloth, and "currentColor" is the part's plain colour.
const INK = "var(--color-ink)";
const WHITE = "var(--color-surface)";
const CREAM = "var(--color-bg)";
const RED = "var(--color-error)";
const YELLOW = "var(--color-yellow)";
const GREEN = "var(--color-success)";

export const HAT_ART = {
  party: <>
    <path d="M50 7 72 48Q50 57 28 48Z" />
    <circle cx="50" cy="8" r="6.5" fill={RED} />
  </>,
  cowboy: <>
    <path d="M32 47C32 24 36 13 43 14Q50 20 57 14C64 13 68 24 68 47Z" />
    <path d="M32 38Q50 43 68 38V47Q50 52 32 47Z" fill={CREAM} strokeWidth="2" />
    <path d="M5 39Q14 50 50 50T95 39Q91 59 50 59T5 39Z" />
  </>,
  crown: <>
    <path d="M22 48 19 20 35 33 50 12 65 33 81 20 78 48Q50 56 22 48Z" />
    <g fill={RED} strokeWidth="2"><circle cx="19" cy="19" r="4" /><circle cx="50" cy="11" r="4" /><circle cx="81" cy="19" r="4" /></g>
  </>,
  wizard: <>
    <path d="M22 47Q36 34 42 14Q48 -2 67 6Q57 9 59 19Q63 36 78 47Q50 57 22 47Z" />
    <path d="M7 45Q50 62 93 45Q88 59 50 61T7 45Z" fill="currentColor" />
  </>,
  propeller: <>
    <path d="M23 49C23 31 35 24 50 24S77 31 77 49Q50 58 23 49Z" />
    <path d="M50 23V14" strokeWidth="3" />
    <g transform="rotate(7 50 13)">
      <ellipse cx="35" cy="13" rx="15" ry="4.8" fill={GREEN} />
      <ellipse cx="65" cy="13" rx="15" ry="4.8" fill={WHITE} />
    </g>
    <circle cx="50" cy="13" r="3.4" fill={INK} stroke="none" />
  </>,
  viking: <>
    <path d="M29 40C12 41 4 28 7 9C13 21 22 25 33 25ZM71 40C88 41 96 28 93 9C87 21 78 25 67 25Z" fill={WHITE} />
    <path d="M23 48C23 26 36 17 50 17S77 26 77 48Q50 57 23 48Z" />
    <path d="M22 41Q50 51 78 41V50Q50 60 22 50Z" fill={YELLOW} />
  </>,
  duck: <>
    <path d="M22 37C22 53 78 56 80 30C72 37 63 37 58 32C68 22 61 7 47 7S29 21 37 31C30 27 22 29 22 37Z" />
    <path d="M33 17 21 21 32 26Z" fill={RED} strokeWidth="2" />
    <circle cx="43" cy="17" r="2.8" fill={INK} stroke="none" />
  </>,
  beanie: <>
    <path d="M24 46C24 24 36 17 50 17S76 24 76 46Z" />
    <path d="M27 40H73A6.5 6.5 0 0 1 73 53H27A6.5 6.5 0 0 1 27 40Z" fill={CREAM} />
    <circle cx="50" cy="13" r="8" fill={WHITE} />
  </>,
  chef: <>
    <path d="M30 36C15 36 13 18 27 17C31 4 46 4 50 12C55 3 70 5 72 17C87 18 85 36 70 36Z" />
    <path d="M30 33H70V50Q50 56 30 50Z" />
  </>,
  top: <>
    <path d="M31 6H69L66 46H34Z" />
    <path d="M33.4 33H66.6L66 43H34Z" fill={RED} stroke="none" />
    <ellipse cx="50" cy="47" rx="37" ry="6.5" fill="currentColor" />
  </>,
  cap: <>
    <path d="M24 47C24 28 35 19 50 19S76 28 76 47Q50 55 24 47Z" />
    <path d="M50 43Q78 35 98 49Q80 58 52 54Q46 48 50 43Z" fill={CREAM} />
    <circle cx="50" cy="18" r="3.4" fill={INK} stroke="none" />
  </>,
  pirate: <>
    <path d="M20 53Q22 38 50 38T80 53Q50 44 20 53Z" fill={RED} />
    <path d="M5 44C10 28 26 24 32 15C38 7 62 7 68 15C74 24 90 28 95 44Q72 38 50 38T5 44Z" />
    <g fill={WHITE}>
      <path d="M46.5 25H53.5V31H46.5Z" strokeWidth="1" />
      <circle cx="50" cy="21" r="6.6" strokeWidth="1" />
    </g>
    <path d="M47 26H53" stroke={WHITE} strokeWidth="2.4" strokeLinecap="butt" />
    <g fill={INK} stroke="none"><circle cx="47.6" cy="21" r="1.7" /><circle cx="52.4" cy="21" r="1.7" /></g>
  </>,
  mushroom: <path d="M11 44C11 19 30 7 50 7S89 19 89 44Q50 56 11 44Z" />,
  cone: <>
    <path d="M44 7H56L69 46H31Z" />
    <path d="M40 19H60L63.4 29H36.6Z" fill={WHITE} strokeWidth="2" />
    <path d="M20 44H80Q83 44 83 48T80 52H20Q17 52 17 48T20 44Z" />
  </>,
  apple: <>
    <path d="M50 17Q50 9 54 4" fill="none" strokeWidth="3" />
    <path d="M55 8Q64 -1 73 4Q65 13 55 8Z" fill={GREEN} strokeWidth="2" />
    <path d="M50 17C40 8 25 14 26 30C27 44 40 50 50 46C60 50 73 44 74 30C75 14 60 8 50 17Z" />
  </>,
};

// The ink edge keeps a white pupil visible on the white eye. With an ink pupil the edge doesn't show.
function Pupil({ x, y, r = 6.8 }) {
  return <circle cx={x} cy={y} r={r - 1} strokeWidth="2" />;
}

function EyeWhites() {
  return <g fill={WHITE} stroke="none"><circle cx="34" cy="68" r="12.5" /><circle cx="66" cy="68" r="12.5" /></g>;
}

// Drawn under the pupils and lids that cover parts of the eye, in the body's own colour.
const BODY = "var(--snake-body)";
const HEART = "M33 80C14.3 67.9 23.1 54.7 33 64.05C42.9 54.7 51.7 67.9 33 80Z";
const STAR = "M33 55L36.7 63.9L46.3 64.7L39 70.9L41.2 80.3L33 75.3L24.8 80.3L27 70.9L19.7 64.7L29.3 63.9Z";

export const EYE_ART = {
  normal: <><EyeWhites /><Pupil x="34" y="66" /><Pupil x="66" y="66" /></>,
  sleepy: <>
    <EyeWhites /><Pupil x="34" y="71" /><Pupil x="66" y="71" />
    <path d="M21 68a13 13 0 0 1 26 0ZM53 68a13 13 0 0 1 26 0Z" fill={BODY} stroke="none" />
    <path d="M21.5 68H46.5M53.5 68H78.5" strokeWidth="3.2" />
  </>,
  shades: <>
    <path d="M16 58H84V63Q82 80 68 80Q54 80 52 66H48Q46 80 32 80Q18 80 16 63Z" />
    <path d="M24 64 21.6 69M31 64 26.6 73M60 64 57.6 69M67 64 62.6 73" stroke={WHITE} strokeWidth="2.6" />
  </>,
  cross: <><EyeWhites /><Pupil x="39.4" y="69" /><Pupil x="60.6" y="69" /></>,
  hearts: <><path d={HEART} /><path d={HEART} transform="translate(34 0)" /></>,
  glasses: <>
    <EyeWhites />
    <g fill={INK} stroke="none"><circle cx="34" cy="68" r="6.8" /><circle cx="66" cy="68" r="6.8" /></g>
    <g fill="none" stroke="currentColor" strokeWidth="4">
      <circle cx="34" cy="68" r="14.2" /><circle cx="66" cy="68" r="14.2" />
      <path d="M48 66Q50 64 52 66M20 65 17 63M80 65 83 63" />
    </g>
  </>,
  wink: <>
    <circle cx="34" cy="68" r="12.5" fill={WHITE} stroke="none" /><Pupil x="34" y="66" />
    <path d="M55 70Q66 59 77 70" fill="none" strokeWidth="4" />
  </>,
  cyclops: <>
    <circle cx="50" cy="66" r="18" fill={WHITE} stroke="none" /><Pupil x="50" y="64" r={9.6} />
    <circle cx="53.5" cy="60.5" r="2.6" fill={WHITE} stroke="none" />
  </>,
  angry: <>
    <EyeWhites /><Pupil x="36" y="69" /><Pupil x="64" y="69" />
    <path d="M18 52 48 64 46 52ZM82 52 52 64 54 52Z" fill={BODY} stroke="none" />
    <path d="M21 56 46 65M79 56 54 65" strokeWidth="5" />
  </>,
  patch: <>
    <circle cx="34" cy="68" r="12.5" fill={WHITE} stroke="none" />
    <circle cx="34" cy="66" r="6.8" fill={INK} stroke="none" />
    <path d="M18 61 82 56" strokeWidth="3.4" />
    <path d="M53 60H79Q79 81 66 81T53 60Z" />
  </>,
  starry: <><path d={STAR} /><path d={STAR} transform="translate(34 0)" /></>,
  dizzy: <>
    <EyeWhites />
    <path d="M29 63l10 10m0 -10l-10 10M61 63l10 10m0 -10l-10 10" strokeWidth="4.4" />
    <path d="M29 63l10 10m0 -10l-10 10M61 63l10 10m0 -10l-10 10" stroke="currentColor" strokeWidth="2.4" />
  </>,
};

const SMILE = "M38 91Q50 102 62 91";

export const MOUTH_ART = {
  smile: <path d={SMILE} fill="none" stroke="currentColor" strokeWidth="3.6" />,
  tongue: <>
    <path d="M50 97V104M50 104 44.8 108.6M50 104 55.2 108.6" stroke="currentColor" strokeWidth="4" />
    <path d={SMILE} fill="none" strokeWidth="3.6" />
  </>,
  fangs: <>
    <path d="M39 93 43 103 47 95.4ZM61 93 57 103 53 95.4Z" strokeWidth="2" />
    <path d="M34 90Q50 101 66 90" fill="none" strokeWidth="3.6" />
  </>,
  moustache: <path d="M50 93C44 84 31 86 25 97C33 102 44 101 50 96C56 101 67 102 75 97C69 86 56 84 50 93Z" strokeWidth="1.6" />,
  gum: <><circle cx="50" cy="99" r="11.5" /><path d="M44 96Q45 92 49 91.5" fill="none" stroke={WHITE} /></>,
  grin: <>
    <path d="M33 89H67C66 101 60 107 50 107S34 101 33 89Z" strokeWidth="3" />
    <path d="M42 89.5V105M50 89.5V107M58 89.5V105M35 97H65" strokeWidth="1.8" />
  </>,
  grumpy: <path d="M38 99Q50 87 62 99" fill="none" stroke="currentColor" strokeWidth="3.6" />,
  beard: <>
    <path d="M19 82Q34 94 50 88Q66 94 81 82Q84 116 50 128Q16 116 19 82Z" />
    <path d="M42 97Q50 104 58 97" fill="none" strokeWidth="3.6" />
  </>,
  lips: <>
    <path d="M33 95Q42 85 50 90Q58 85 67 95Q58 107 50 106T33 95Z" />
    <path d="M35 95Q50 99 65 95" fill="none" strokeWidth="2" />
  </>,
  oh: <ellipse cx="50" cy="97" rx="5.4" ry="7" strokeWidth="2" />,
};

const CHAIN = "M17 106Q50 144 83 106";
const HEADBAND = "M13 70C10 24 90 24 87 70";
const FLOWERS = [[18, 109], [30, 117.5], [43, 122.5], [57, 122.5], [70, 117.5], [82, 109]];

function flowerCB([x, y]) {
  return <g key={x}><circle cx={x} cy={y} r="7" /><circle cx={x} cy={y} r="2.6" fill={YELLOW} stroke="none" /></g>;
}

export const EXTRA_ART = {
  bowtie: <>
    <path d="M50 119 25 107Q22 119 25 131ZM50 119 75 107Q78 119 75 131Z" />
    <path d="M45 113H55V125H45Z" fill="currentColor" />
  </>,
  scarf: <>
    <path d="M61 124 78 119 81 146 66 149Z" />
    <path d="M13 107Q50 124 87 107V120Q50 137 13 120Z" />
  </>,
  chain: <>
    <path d={CHAIN} fill="none" strokeWidth="8.5" strokeDasharray=".1 7.2" />
    <path d={CHAIN} fill="none" stroke="currentColor" strokeWidth="5" strokeDasharray=".1 7.2" />
    <circle cx="50" cy="129" r="8.5" />
    <path d="M50 124L51.3 127.2L54.8 127.5L52.1 129.7L52.9 133L50 131.3L47.1 133L47.9 129.7L45.2 127.5L48.7 127.2Z" strokeWidth="1" />
  </>,
  headphones: <>
    <path d={HEADBAND} fill="none" strokeWidth="8" />
    <path d={HEADBAND} fill="none" stroke="currentColor" strokeWidth="3.6" />
    <path d="M7 58H17Q19 58 19 60V80Q19 82 17 82H12Q7 82 7 76ZM93 58H83Q81 58 81 60V80Q81 82 83 82H88Q93 82 93 76Z" />
  </>,
  tie: <>
    <path d="M46 116 38 141 50 150 62 141 54 116Z" />
    <path d="M43 107H57L54 117H46Z" fill="currentColor" />
  </>,
  bell: <>
    <path d="M14 109Q50 124 86 109V118Q50 133 14 118Z" />
    <circle cx="50" cy="130" r="8.5" fill={YELLOW} />
    <path d="M44 131H56M50 131V136" strokeWidth="2" />
  </>,
  hoops: <g fill="none">
    <g strokeWidth="5.5"><circle cx="15" cy="92" r="7" /><circle cx="85" cy="92" r="7" /></g>
    <g stroke="currentColor" strokeWidth="2.6"><circle cx="15" cy="92" r="7" /><circle cx="85" cy="92" r="7" /></g>
  </g>,
  blush: <g stroke="none"><circle cx="25" cy="85" r="7" /><circle cx="75" cy="85" r="7" /></g>,
  flowers: <g strokeWidth="2">{FLOWERS.map(flowerCB)}</g>,
};

const LITTLE_STAR = "M7 1L8.6 4.8L12.7 5.1L9.6 7.8L10.5 11.9L7 9.7L3.5 11.9L4.4 7.8L1.3 5.1L5.4 4.8Z";
const LITTLE_HEART = "M6.5 11.5C-2 6 2 0 6.5 4.25C11 0 15 6 6.5 11.5Z";

// A skin repeats one small tile over the whole body.
export const SKIN_ART = {
  scales: { width: 17, height: 16, tile: <path d="M2 3Q8.5 11 15 3M-6.5 11Q0 19 6.5 11M10.5 11Q17 19 23.5 11"
    fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /> },
  stripes: { width: 68, height: 18, tile: <path d="M0 2H68V10H0Z" fill="currentColor" /> },
  spots: { width: 24, height: 24, tile: <g fill="currentColor"><circle cx="6" cy="6" r="4.4" /><circle cx="18" cy="18" r="4.4" /></g> },
  zigzag: { width: 17, height: 18, tile: <path d="M-2 12.2 8.5 3 19 12.2" fill="none" stroke="currentColor"
    strokeWidth="4.5" strokeLinejoin="round" /> },
  checks: { width: 17, height: 17, tile: <path d="M0 0H8.5V17H17V8.5H0Z" fill="currentColor" /> },
  stars: { width: 26, height: 26, tile: <g fill="currentColor"><path d={LITTLE_STAR} /><path d={LITTLE_STAR} transform="translate(13 13)" /></g> },
  hearts: { width: 24, height: 24, tile: <g fill="currentColor"><path d={LITTLE_HEART} /><path d={LITTLE_HEART} transform="translate(12 12)" /></g> },
};

// The marks a pattern puts on cloth. They are drawn on top of the plain colour.
export const PATTERN_ART = {
  stripes: <path d="M0 0H5V12H0Z" />,
  dots: <><circle cx="3" cy="3" r="2.1" /><circle cx="9" cy="9" r="2.1" /></>,
  stars: <path d="M6 2L7.1 4.5L9.8 4.8L7.7 6.6L8.4 9.2L6 7.8L3.6 9.2L4.3 6.6L2.2 4.8L4.9 4.5Z" />,
};
