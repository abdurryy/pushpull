// View artwork: hand-drawn 32-unit shapes shared by the canvas, the pickup notice, the event pill and the stills.
// Every shape is a flat fill with an ink outline and at most one white shine, like the apple.
export const pickupColors = {
  ink: "--color-ink",
  white: "--color-surface",
  apple: "--color-apple",
  leaf: "--color-success",
  lucky: "--color-lucky",
  refill: "--color-refill",
};

// The token behind a shape's colour. "own" is the team that opened the crate and "rival" the other one.
export function pickupColor(name, team = "a") {
  if (name === "own") return "--color-team-" + team;
  if (name === "rival") return "--color-team-" + (team === "a" ? "b" : "a");
  return pickupColors[name];
}

export const APPLE_ART = [
  { d: "M16 12c-1-4-2-6-4-8", stroke: "ink", width: 2.1 },
  { d: "M16 10c.6-4.5 4.1-7 8.5-7-1 4.9-4.2 7.4-8.5 7Z", fill: "leaf", stroke: "ink", width: 1.2 },
  { d: "M16 12c2-1.1 3.4-2 5.7-2 4.1 0 6.8 3.1 6.8 7.5 0 5.7-4 11.5-8.4 11.5-2 0-2.6-.9-4.1-.9s-2.1.9-4.1.9c-4.4 0-8.4-5.8-8.4-11.5C3.5 13.1 6.2 10 10.3 10c2.3 0 3.7.9 5.7 2Z", fill: "apple", stroke: "ink", width: 1.6 },
  { d: "M8.1 18.1c0-1.9 1.1-3.2 2.8-3.6", stroke: "white", width: 1.85 },
];

// Drawn behind Hot Apple's loose apple. It reaches a little outside the 32 units, so the flame shows round the fruit.
export const FLAME_ART = [
  { d: "M10 28.5C3 26-.5 21.5-.5 16.2c0-4.4 2-7.6 4.5-10.2.4 2.8 1.5 4.6 3.2 5.6C7 5.5 10.5 0 16.5-4.5c0 4.5 1.5 7 3.9 9.4 1.3 1.3 2 2.6 2.3 4.2 1.5-1.1 2.5-2.8 2.8-5 4.4 3.5 7 7.7 7 12.1C32.5 21.5 29 26 22 28.5Z", fill: "lucky", stroke: "ink", width: 1.6 },
];

// Both crates are the same tub. The lid is its own part, so it can hop off when a snake opens the crate.
function crate(fill, symbol) {
  return {
    base: [
      { d: "M5 10.5h22v14a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4Z", fill, stroke: "ink", width: 1.8 },
      ...symbol,
    ],
    lid: [
      { d: "M5.5 4h21A2.5 2.5 0 0 1 29 6.5V8.5A2.5 2.5 0 0 1 26.5 11h-21A2.5 2.5 0 0 1 3 8.5V6.5A2.5 2.5 0 0 1 5.5 4Z", fill, stroke: "ink", width: 1.8 },
      { d: "M7 7.4h4.5", stroke: "white", width: 1.7 },
    ],
  };
}

const QUESTION_MARK = [
  { d: "M12.5 17c0-1.9 1.5-3.1 3.5-3.1s3.5 1.2 3.5 3c0 2.4-3.5 2.4-3.5 4.3", stroke: "ink", width: 2.6 },
  { d: "M16 25.2h.01", stroke: "ink", width: 3.2 },
];
// "Comes back": an action crate gives a used ability back.
const RETURN_ARROW = [
  { d: "M20.7 20.1A4.7 4.7 0 1 1 16 15.4", stroke: "ink", width: 2.5 },
  { d: "M15.7 13.1 19.5 15.4 15.7 17.7Z", fill: "ink", stroke: "ink", width: 0.9 },
];

export const LUCKY_CRATE = crate("lucky", QUESTION_MARK);
export const REFILL_CRATE = crate("refill", RETURN_ARROW);
export const CRATE_ART = [...LUCKY_CRATE.base, ...LUCKY_CRATE.lid];
export const REFILL_CRATE_ART = [...REFILL_CRATE.base, ...REFILL_CRATE.lid];

// What came out of a Lucky Box, one picture per outcome. An action crate shows the ability's own icon instead.
export const OUTCOME_ART = {
  growth: [
    { d: "M16 4.5 26.5 15.5H20.5V27.5H11.5V15.5H5.5Z", fill: "own", stroke: "ink", width: 2 },
  ],
  shrink: [
    { d: "M16 27.5 5.5 16.5H11.5V4.5H20.5V16.5H26.5Z", fill: "own", stroke: "ink", width: 2 },
  ],
  steal: [
    { d: "M3.5 11.5C7 9 12 9.5 16 11.5c4-2 9-2.5 12.5 0 1.2 6.5-1.5 11.5-6.5 11.5-3.4 0-4.2-3.3-6-3.3S13.4 23 10 23c-5 0-7.7-5-6.5-11.5Z", fill: "ink", stroke: "ink", width: 1.6 },
    { d: "M7.4 14.6c2.2-1.3 4.7-.8 5.9 1.7-2 1.7-5 1.2-5.9-1.7Z", fill: "white" },
    { d: "M24.6 14.6c-2.2-1.3-4.7-.8-5.9 1.7 2 1.7 5 1.2 5.9-1.7Z", fill: "white" },
  ],
  snip: [
    { d: "M14.3 18.5 20.3 4.2c1.6 1.1 2.1 2.9 1.5 4.7L17.7 19.5Z", fill: "white", stroke: "ink", width: 1.6 },
    { d: "M17.7 18.5 11.7 4.2c-1.6 1.1-2.1 2.9-1.5 4.7L14.3 19.5Z", fill: "white", stroke: "ink", width: 1.6 },
    { d: "M14.2 24.2a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 0 1 6.6 0ZM24.4 24.2a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 0 1 6.6 0Z", stroke: "ink", width: 4.6 },
    { d: "M14.2 24.2a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 0 1 6.6 0ZM24.4 24.2a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 0 1 6.6 0Z", stroke: "own", width: 1.9 },
    { d: "M16 18h.01", stroke: "ink", width: 2.6 },
  ],
  swap: [
    { d: "M4.5 7.7H17.5V3.7L27.5 10 17.5 16.3V12.3H4.5Z", fill: "own", stroke: "ink", width: 1.7 },
    { d: "M27.5 19.7H14.5V15.7L4.5 22 14.5 28.3V24.3H27.5Z", fill: "rival", stroke: "ink", width: 1.7 },
  ],
  bonusApple: [
    { d: "M16 16.6c-.8-3.2-1.2-4-2-5", stroke: "ink", width: 1.9 },
    { d: "M16 16.6c1.6-.9 2.7-1.6 4.6-1.6 3.3 0 5.4 2.5 5.4 6 0 4.6-3.2 9.2-6.7 9.2-1.6 0-2.1-.7-3.3-.7s-1.7.7-3.3.7C9.2 30.2 6 25.6 6 21c0-3.5 2.2-6 5.4-6 1.8 0 3 .7 4.6 1.6Z", fill: "apple", stroke: "ink", width: 1.6 },
    { d: "M9.7 21.5c0-1.5.9-2.6 2.2-2.9", stroke: "white", width: 1.7 },
    { d: "M8.5 12.2 7 3.2l5 3.6 4-5 4 5 5-3.6-1.5 9Z", fill: "lucky", stroke: "ink", width: 1.6 },
  ],
  freeze: [
    { d: "M16 5v22M6.5 10.5l19 11m0-11-19 11M13 7l3 3 3-3m-6 18 3-3 3 3M7 14l4-1-1-4m15 9-4 1 1 4M7 18l4 1-1 4m15-9-4-1 1-4", stroke: "ink", width: 2.1 },
  ],
  appleDelivery: [
    { d: "M14 21.5C8 21.5 3 17 2 7.5c3.5 0 5.5 1 7.5 2.5 3.5 1.5 6 4 7 7.5Z", fill: "white", stroke: "ink", width: 1.6 },
    { d: "M4.5 13.5l5 .5m-2.5 4 4-.5", stroke: "ink", width: 1.5 },
    { d: "M20 15.5c-.7-3-1.5-4.4-3-5.9", stroke: "ink", width: 1.9 },
    { d: "M20 14c.4-3.3 3-5.2 6.3-5.2-.7 3.6-3.1 5.5-6.3 5.2Z", fill: "leaf", stroke: "ink", width: 1.2 },
    { d: "M20 15.5c1.5-.8 2.5-1.5 4.2-1.5 3 0 5 2.3 5 5.5 0 4.2-3 8.5-6.2 8.5-1.5 0-1.9-.7-3-.7s-1.6.7-3 .7c-3.3 0-6.2-4.3-6.2-8.5 0-3.2 2-5.5 5-5.5 1.7 0 2.7.7 4.2 1.5Z", fill: "apple", stroke: "ink", width: 1.6 },
    { d: "M14.2 20c0-1.4.8-2.4 2.1-2.7", stroke: "white", width: 1.6 },
  ],
};

// The scissors shut, for the moment they cut the tail.
export const SCISSORS_SHUT = [
  { d: "M14.7 19 15 5c0-1.3 2-1.3 2 0L17.3 19Z", fill: "white", stroke: "ink", width: 1.6 },
  ...OUTCOME_ART.snip.slice(2),
];
