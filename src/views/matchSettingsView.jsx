// View (TV): previews match presets and shows the host's current best-of length.
import "./matchSettingsView.css";

export function MatchSettingsView(props) {
  const controlsDisabled = props.starting || props.locked;
  const selectedPreset = props.preset?.bestOf === props.bestOf ? props.preset.id : null;

  function renderPresetCB(preset) {
    function choosePresetACB() {
      props.onChoosePreset(preset.id);
    }
    return (
      <button key={preset.id} className="button button-secondary match-settings-preset" type="button"
        aria-pressed={preset.id === selectedPreset} disabled={controlsDisabled} onClick={choosePresetACB}>
        <strong>{preset.label} · Best of {preset.bestOf}</strong>
        <span>{preset.modeLabel ? "Vote includes " + preset.modeLabel : "Vote on two modes"}</span>
        <span>{preset.useWeather ? "Live weather" : "Clear weather"}</span>
      </button>
    );
  }

  function renderOptionCB(bestOf) {
    function chooseACB() {
      props.onChooseBestOf(bestOf);
    }
    const selected = bestOf === props.bestOf;
    return (
      <button key={bestOf} className="button button-secondary match-settings-option numbers" type="button"
        aria-pressed={selected} disabled={controlsDisabled} onClick={chooseACB}>
        {bestOf}
      </button>
    );
  }

  // Once a match has started its format stays the same, so the sentence says why the buttons are disabled.
  const summary = props.locked
    ? "First to " + props.winsNeeded + " wins. Locked until this match ends."
    : "First to " + props.winsNeeded + " wins.";

  return (
    <section className="match-settings" aria-labelledby="match-settings-title">
      <h2 id="match-settings-title" className="match-settings-title">Match settings</h2>
      <div className="match-settings-presets" role="group" aria-label="Match presets">
        {props.presets.map(renderPresetCB)}
      </div>
      <div className="match-settings-length">
        <span id="match-settings-length-label">Best of</span>
        <div className="match-settings-options" role="group" aria-labelledby="match-settings-length-label">
          {props.options.map(renderOptionCB)}
        </div>
        <p className="match-settings-summary" aria-live="polite">
          {props.preset && !selectedPreset ? "Custom · " : ""}{summary}
        </p>
      </div>
    </section>
  );
}
