// Sound output: one TV cue per mode action. Each cue is named by its action ID, the kind the model gives
// the event once the host confirms the action, so SoundCues plays it with no lookup table.
// Every cue is pitched by team (Team B a fourth higher) and has its own rhythm or attack (#271).
import { instruments, noise, noteFrequency, pitchFor, tone } from "./instruments.js";

// A note's frequency in the team's voice.
function teamNote(note, tuned) {
  return noteFrequency(note) * tuned;
}

// The crate's latch: a dry click with a small wooden knock under it.
function crateLatch(output, time, tuned) {
  noise(output, time, { filter: "bandpass", frequency: 2200 * tuned, volume: 1.4, decay: 0.035 });
  instruments.woodblock(output, time + 0.015, teamNote("D5", tuned), 0.5);
}

export const actionEffects = {
  // Double Snake (#27)

  // Dash: a quick flick of air sweeping upwards. It has no note, so the team only moves the air's colour.
  dash(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    noise(output, time, { filter: "bandpass", frequency: 900 * tuned, sweepTo: 6000 * tuned, volume: 4.5, decay: 0.15 });
  },

  // Ping: a bright bloop and a higher one answering, like a call across the board.
  ping(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    instruments.blip(output, time, teamNote("A5", tuned), 0.85);
    instruments.blip(output, time + 0.12, teamNote("E6", tuned), 0.45);
  },

  // Shed: two dry snips, like scissors closing twice. Noise only, so the team moves the snip's brightness.
  shed(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    noise(output, time, { filter: "highpass", frequency: 4000 * tuned, volume: 0.7, decay: 0.1 });
    noise(output, time + 0.06, { filter: "highpass", frequency: 4000 * tuned, volume: 0.7, decay: 0.1 });
  },

  // Hold up: one muted wooden block with a soft kick under it, like brakes.
  hold(output, time, pitch, team) {
    instruments.woodblock(output, time, teamNote("C4", pitchFor(team, pitch)), 1.4);
    instruments.kick(output, time, 0, 0.67);
  },

  // Orchard Sprint (#83)

  // Sprint: two quick footfalls on wood, same pitch, each with a soft thump.
  "orchard-sprint"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    [0, 0.075].forEach(function footfallCB(delay) {
      instruments.woodblock(output, time + delay, teamNote("C5", tuned), 0.9);
      noise(output, time + delay, { filter: "lowpass", frequency: 700 * tuned, volume: 0.6, decay: 0.05 });
    });
  },

  // Reel apple: a pluck that drops, then a second one that pulls back up past where it started.
  "orchard-reel"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    tone(output, time, { type: "triangle", frequency: teamNote("G5", tuned), slideTo: teamNote("C5", tuned), slideTime: 0.06, volume: 0.65, decay: 0.1 });
    tone(output, time + 0.09, { type: "triangle", frequency: teamNote("C5", tuned), slideTo: teamNote("A5", tuned), slideTime: 0.07, volume: 0.65, decay: 0.22 });
  },

  // Quick turn: a short left-right pair of plucks.
  "orchard-quick-turn"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    instruments.pluck(output, time, teamNote("D5", tuned), 0.6);
    instruments.pluck(output, time + 0.06, teamNote("A5", tuned), 0.6);
  },

  // Action crate refill: a latch, then one quiet wooden chime.
  "orchard-crate-refill"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    crateLatch(output, time, tuned);
    instruments.marimba(output, time + 0.07, teamNote("A5", tuned), 0.3);
  },

  // Action crate replacement: the refill with a second, higher note, so a new button sounds different.
  "orchard-crate-replace"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    crateLatch(output, time, tuned);
    instruments.marimba(output, time + 0.07, teamNote("A5", tuned), 0.3);
    instruments.marimba(output, time + 0.17, teamNote("E6", tuned), 0.25);
  },

  // Wraparound (#84)

  // Edge hook: a call, a tiny swoosh across the board, and a higher reply from the other edge.
  "wrap-edge-hook"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    instruments.pluck(output, time, teamNote("C5", tuned), 0.5);
    noise(output, time + 0.05, { filter: "bandpass", frequency: 1500 * tuned, sweepTo: 4000 * tuned, volume: 1.6, decay: 0.08 });
    instruments.pluck(output, time + 0.14, teamNote("G5", tuned), 0.5);
  },

  // Slipstream: a soft whoosh that fades in and ends on a sharp pluck.
  "wrap-slipstream"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    noise(output, time, { filter: "bandpass", frequency: 500 * tuned, sweepTo: 2500 * tuned, attack: 0.08, volume: 2, decay: 0.16 });
    instruments.pluck(output, time + 0.14, teamNote("C6", tuned), 0.4);
    instruments.woodblock(output, time + 0.14, teamNote("C6", tuned), 0.25);
  },

  // In Sync (#85)

  // Echo step: one soft note and its quieter echo.
  "sync-echo-step"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    instruments.pluck(output, time, teamNote("G5", tuned), 1.07);
    instruments.pluck(output, time + 0.13, teamNote("G5", tuned), 0.5);
  },

  // Unison: two voices slide towards each other from below and above, and land together as a chord.
  "sync-unison"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    tone(output, time, { type: "triangle", frequency: teamNote("G4", tuned), slideTo: teamNote("C5", tuned), slideTime: 0.07, volume: 0.3, decay: 0.12 });
    tone(output, time, { type: "triangle", frequency: teamNote("C6", tuned), slideTo: teamNote("G5", tuned), slideTime: 0.07, volume: 0.3, decay: 0.12 });
    instruments.marimba(output, time + 0.08, teamNote("C5", tuned), 0.3);
    instruments.marimba(output, time + 0.08, teamNote("G5", tuned), 0.3);
  },

  // Checkpoint Chase (#86)

  // Tag from here: one stamp (a dull thump and a knock) with a ringing note after it.
  "checkpoint-tag"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    noise(output, time, { filter: "lowpass", frequency: 1200 * tuned, volume: 1.4, decay: 0.06 });
    instruments.woodblock(output, time, teamNote("C5", tuned), 1.1);
    instruments.marimba(output, time + 0.015, teamNote("G5", tuned), 0.5);
  },

  // Corner cut: two wooden knocks at different pitches, one beat apart, like turning a corner.
  "checkpoint-corner-cut"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    instruments.woodblock(output, time, teamNote("D5", tuned), 0.84);
    instruments.woodblock(output, time + 0.11, teamNote("G5", tuned), 0.84);
  },

  // Hot Apple (#87)

  // Steady grip: two close plucks that settle down onto a lower note.
  "hot-apple-steady-grip"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    instruments.pluck(output, time, teamNote("A5", tuned), 0.67);
    instruments.pluck(output, time + 0.045, teamNote("E5", tuned), 0.6);
  },

  // Rattle: three fast wooden taps.
  "hot-apple-rattle"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    ["G5", "A5", "G5"].forEach(function tapCB(note, index) {
      instruments.woodblock(output, time + index * 0.045, teamNote(note, tuned), 0.8);
    });
  },

  // Closing Walls (#88)

  // Tuck tail: a soft snip, then a light tap.
  "walls-tuck-tail"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    noise(output, time, { filter: "bandpass", frequency: 5000 * tuned, volume: 1.1, decay: 0.045 });
    instruments.woodblock(output, time + 0.05, teamNote("E5", tuned), 1.1);
  },

  // Hold wall: a block hit with a pluck held a little longer under it.
  "walls-hold-wall"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    instruments.woodblock(output, time, teamNote("C5", tuned), 1.55);
    instruments.clap(output, time, 0, 0.53);
    tone(output, time + 0.01, { type: "triangle", frequency: teamNote("G5", tuned), attack: 0.01, volume: 0.6, decay: 0.4 });
  },

  // Switcheroo (#89)

  // Steady stick: the pitch wobbles down and back, then settles on one clear wooden note.
  "switch-steady-stick"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    tone(output, time, { frequency: teamNote("A5", tuned), slideTo: teamNote("E5", tuned), slideTime: 0.04, volume: 0.35, decay: 0.06 });
    tone(output, time + 0.045, { frequency: teamNote("E5", tuned), slideTo: teamNote("G5", tuned), slideTime: 0.04, volume: 0.35, decay: 0.07 });
    instruments.marimba(output, time + 0.09, teamNote("G5", tuned), 0.4);
  },

  // Pass the flip: one pluck slides up while a second slides down, so they cross.
  "switch-pass-flip"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    const low = teamNote("D5", tuned);
    const high = teamNote("A5", tuned);
    tone(output, time, { type: "triangle", frequency: low, slideTo: high, slideTime: 0.06, volume: 1, decay: 0.14 });
    tone(output, time + 0.03, { type: "triangle", frequency: high, slideTo: low, slideTime: 0.06, volume: 1, decay: 0.14 });
  },
};
