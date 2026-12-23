// Sound output: one TV cue per ability. Each cue is named by its action ID, the kind the model gives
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
  // The two abilities (#656). The three cues kept the sounds of the actions they grew out of, so their levels stay as measured.

  // Dash: a quick flick of air sweeping upwards, like the rocket firing. It has no note, so the team only moves the air's colour.
  dash(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    noise(output, time, { filter: "bandpass", frequency: 900 * tuned, sweepTo: 6000 * tuned, volume: 4.5, decay: 0.15 });
  },

  // Hook: a pluck that drops as the line flies out, then a second one that reels back up past where it started.
  hook(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    tone(output, time, { type: "triangle", frequency: teamNote("G5", tuned), slideTo: teamNote("C5", tuned), slideTime: 0.06, volume: 0.65, decay: 0.1 });
    tone(output, time + 0.09, { type: "triangle", frequency: teamNote("C5", tuned), slideTo: teamNote("A5", tuned), slideTime: 0.07, volume: 0.65, decay: 0.22 });
  },

  // Reach: the glove grabs the flag. One stamp (a dull thump and a knock) with a ringing note after it.
  reach(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    noise(output, time, { filter: "lowpass", frequency: 1200 * tuned, volume: 1.4, decay: 0.06 });
    instruments.woodblock(output, time, teamNote("C5", tuned), 1.1);
    instruments.marimba(output, time + 0.015, teamNote("G5", tuned), 0.5);
  },

  // Orchard Sprint's crate pilot: a latch, then one quiet wooden chime, when a crate gives a used ability back.
  "orchard-crate-refill"(output, time, pitch, team) {
    const tuned = pitchFor(team, pitch);
    crateLatch(output, time, tuned);
    instruments.marimba(output, time + 0.07, teamNote("A5", tuned), 0.3);
  },
};
