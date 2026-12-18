// View component: plays a music track while it is on screen and applies the sound setting. It renders nothing.
// Render one per screen: <MusicTrack name="round" intensity={lastTenSeconds ? 1 : 0} muted={!soundOn} />
import { useEffect } from "react";
import { prepareSound, setMuted, setMusicIntensity, startMusic, stopMusic } from "../sound/soundPlayer.js";

export function MusicTrack(props) {
  useEffect(function playTrackACB() {
    if (props.name) startMusic(props.name);
    return stopMusic;
  }, [props.name]);

  useEffect(function applySettingsACB() {
    setMuted(Boolean(props.muted));
    setMusicIntensity(props.intensity || 0);
  }, [props.name, props.muted, props.intensity]);

  // Making the sound system can stop the page for 0.2 s (#152). A screen that starts silent, like the keyboard board,
  // makes it while it waits, so the first round starts without that pause. This runs after the sound setting is applied.
  useEffect(function prepareSoundACB() {
    if (!props.muted) prepareSound();
  }, [props.muted]);

  return null;
}
