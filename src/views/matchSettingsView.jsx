// View (TV): shows the match presets, length, format and upcoming playlist mode.
import "./matchSettingsView.css";

export function MatchSettingsView(props) {
  const { format, nextModeLabel, editableModes } = props.playlist;
  const selectedModeCount = editableModes.filter(function selectedCB(mode) { return mode.selected; }).length;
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
        {format === "vote" && <span>{preset.modeLabel ? "Vote includes " + preset.modeLabel : "Vote on two modes"}</span>}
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

  function chooseFormatACB(event) {
    props.onChooseFormat(event.target.value);
  }

  function renderPlaylistModeCB(mode) {
    function toggleModeACB() {
      props.onTogglePlaylistMode(mode.id);
    }
    return (
      <button key={mode.id} className="button button-secondary" type="button" aria-pressed={mode.selected}
        disabled={controlsDisabled || (mode.selected && selectedModeCount === 1)} onClick={toggleModeACB}>
        {mode.label}
      </button>
    );
  }

  // Once a match has started its format stays the same, so the sentence says why the buttons are disabled.
  const summary = props.locked
    ? "First to " + props.winsNeeded + " wins. Locked until this match ends."
    : "First to " + props.winsNeeded + " wins.";

  return (
    <section className="match-settings" aria-label="Match settings">
      {/* Two columns, so the settings take as little of the TV's height as possible:
          the presets and the next playlist mode on the left, Best of and Mode format stacked on the right. */}
      <div className="match-settings-column">
        <div className="match-settings-presets" role="group" aria-label="Match presets">
          {props.presets.map(renderPresetCB)}
        </div>
        <p className="match-settings-summary match-settings-next" aria-live="polite">
          {nextModeLabel && <>Next mode <strong>{nextModeLabel}</strong></>}
        </p>
      </div>
      <div className="match-settings-column">
        <div className="match-settings-length">
          <span id="match-settings-length-label">Best of</span>
          <div className="match-settings-options" role="group" aria-labelledby="match-settings-length-label">
            {props.options.map(renderOptionCB)}
          </div>
          <p className="match-settings-summary" aria-live="polite">
            {props.preset && !selectedPreset ? "Custom · " : ""}{summary}
          </p>
        </div>
        <div className="match-settings-format">
          <label htmlFor="match-mode-format">Mode format</label>
          <select id="match-mode-format" value={format} disabled={controlsDisabled} onChange={chooseFormatACB}>
            <option value="vote">Mode vote</option>
            <option value="mixed">Mixed playlist</option>
            <option value="surprise">Surprise playlist</option>
          </select>
          {editableModes.length > 0 && !controlsDisabled && (
            <>
              <button type="button" className="button button-secondary" popoverTarget="match-playlist-modes">
                Edit modes
              </button>
              <div className="match-settings-mode-picker" id="match-playlist-modes" popover="auto"
                role="group" aria-labelledby="playlist-mode-label">
                <strong id="playlist-mode-label">Choose modes for this match</strong>
                <div className="match-settings-mode-grid">{editableModes.map(renderPlaylistModeCB)}</div>
                <button type="button" className="button button-secondary" popoverTarget="match-playlist-modes"
                  popoverTargetAction="hide">Done</button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
