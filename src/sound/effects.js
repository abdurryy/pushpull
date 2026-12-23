// Sound (output layer): one sound effect per event in design.md's Game feel table.
// Each effect gets an output node, a start time, a pitch (1 is normal, soundPlayer varies it a little) and the team.
import { instruments, noteFrequency, pitchFor } from "./instruments.js";
import { luckyBoxEffects } from "./luckyBoxEffects.js";
import { actionEffects } from "./actionEffects.js";

// Plays notes one after another: [[note, delay in seconds], ...].
function melody(instrument, output, time, pitch, volume, notes) {
  notes.forEach(function playNoteCB([note, delay]) {
    instrument(output, time + delay, noteFrequency(note) * pitch, volume);
  });
}

export const soundEffects = {
  // Apple eaten: two quick rising wooden notes.
  eat(output, time, pitch, team) {
    melody(instruments.marimba, output, time, pitchFor(team, pitch), 0.5, [["E5", 0], ["A5", 0.07]]);
  },

  ...luckyBoxEffects,

  // Snake crashed: a low thud and a falling tone.
  crash(output, time, pitch) {
    instruments.kick(output, time, 0, 0.9);
    instruments.thud(output, time, 0, 0.6);
    instruments.drop(output, time, noteFrequency("E4") * pitch, 0.3);
  },

  // Teammates started pulling apart: two low plucks a semitone apart, like a rope creaking. Quieter than a crash.
  tug(output, time, pitch, team) {
    const voice = pitchFor(team, pitch);
    instruments.pluck(output, time, noteFrequency("D4") * voice, 0.32);
    instruments.pluck(output, time + 0.05, noteFrequency("C#4") * voice, 0.32);
    instruments.woodblock(output, time + 0.05, noteFrequency("A4") * voice, 0.12);
  },

  // Teammates pushed the same way for a moment: two notes in unison, then the fifth above, landing together.
  sync(output, time, pitch, team) {
    melody(instruments.marimba, output, time, pitchFor(team, pitch), 0.36, [["A5", 0], ["A5", 0.06], ["E6", 0.12]]);
  },

  // Score went up: three rising notes.
  point(output, time, pitch, team) {
    melody(instruments.marimba, output, time, pitchFor(team, pitch), 0.45, [["C5", 0], ["E5", 0.08], ["G5", 0.16]]);
  },

  // Checkpoint claimed (#669): the same three rising notes as a score.
  checkpoint(output, time, pitch, team) {
    soundEffects.point(output, time, pitch, team);
  },

  // Hot apple grabbed (#669): the same two notes as any other apple.
  grab(output, time, pitch, team) {
    soundEffects.eat(output, time, pitch, team);
  },

  // The arrows meet: one pitched strike with two short bursts of electrical noise.
  roundClash(output, time, pitch) {
    instruments.woodblock(output, time, noteFrequency("C5") * pitch, 0.59);
    instruments.pluck(output, time, noteFrequency("G5") * pitch, 0.45);
    instruments.clap(output, time, 0, 0.74);
    instruments.snip(output, time + 0.035, 0, 0.7);
    instruments.snip(output, time + 0.075, 0, 0.48);
  },

  // "3", "2", "1": a woodblock tick with a short pitched tail.
  count(output, time, pitch) {
    const frequency = noteFrequency("A5") * pitch;
    instruments.woodblock(output, time, frequency, 0.9);
    instruments.pluck(output, time + 0.014, frequency, 0.38);
  },

  // "Go!": the marimba jumps from G to C and lands on a bright major chord.
  go(output, time, pitch) {
    melody(instruments.marimba, output, time, pitch, 0.31, [["G5", 0], ["C6", 0.075]]);
    ["C5", "E5", "G5"].forEach(function playChordNoteCB(note) {
      instruments.pluck(output, time + 0.075, noteFrequency(note) * pitch, 0.16);
    });
  },

  // The vote is decided and the TV shows the next mode (#151, #676): D, A and the D above land on a soft chord.
  // The first note comes together with the mode's name. The third note makes it sound finished, because "Go!" comes
  // 15 seconds later, and keeps it apart from the two notes of join.
  nextMode(output, time, pitch) {
    melody(instruments.marimba, output, time, pitch, 0.34, [["D5", 0], ["A5", 0.14], ["D6", 0.28]]);
    ["D5", "A5"].forEach(function playChordNoteCB(note) {
      instruments.pluck(output, time + 0.28, noteFrequency(note) * pitch, 0.14);
    });
  },

  // Each of the last 10 seconds: a small, quiet tick.
  tick(output, time, pitch) {
    instruments.woodblock(output, time, noteFrequency("E6") * pitch, 1.2);
  },

  // Round won: a rising run that lands on a full chord with bass.
  win(output, time, pitch) {
    melody(instruments.marimba, output, time, pitch, 0.32, [["C5", 0], ["E5", 0.1], ["G5", 0.2], ["C6", 0.3]]);
    ["C5", "E5", "G5"].forEach(function playChordNoteCB(note) {
      instruments.pluck(output, time + 0.45, noteFrequency(note) * pitch, 0.18);
    });
    instruments.marimba(output, time + 0.45, noteFrequency("E6") * pitch, 0.3);
    instruments.bass(output, time + 0.45, noteFrequency("C3") * pitch, 0.35);
  },

  // Round tied: two calm notes that step down, neither happy nor sad.
  tie(output, time, pitch) {
    melody(instruments.marimba, output, time, pitch, 0.45, [["E5", 0], ["C5", 0.18]]);
  },

  // A player took a seat: a rising fifth.
  join(output, time, pitch, team) {
    melody(instruments.marimba, output, time, pitchFor(team, pitch), 0.45, [["G5", 0], ["D6", 0.09]]);
  },

  // A player left: the same notes falling, a little quieter.
  leave(output, time, pitch, team) {
    melody(instruments.marimba, output, time, pitchFor(team, pitch), 0.35, [["D6", 0], ["G5", 0.09]]);
  },

  // Abilities (Dash, Hook, Reach), named by action ID.
  "action-miss"(output, time, pitch, team) {
    melody(instruments.pluck, output, time, pitchFor(team, pitch), 0.3, [["G5", 0], ["E5", 0.06]]);
  },

  "action-clash"(output, time, pitch, team) {
    melody(instruments.woodblock, output, time, pitchFor(team, pitch), 0.55, [["D5", 0]]);
  },

  ...actionEffects,
};

export const SOUND_NAMES = Object.keys(soundEffects);
