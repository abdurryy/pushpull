// View (TV): the host's match length, Best of 1, 3, 5 or 7. Every new match picks its modes with the mode vote.
import "./matchSettingsView.css";

export function MatchSettingsView(props) {
  const controlsDisabled = props.starting || props.locked;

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
    <section className="match-settings" aria-label="Match settings">
      <div className="match-settings-length">
        <span id="match-settings-length-label">Best of</span>
        <div className="match-settings-options" role="group" aria-labelledby="match-settings-length-label">
          {props.options.map(renderOptionCB)}
        </div>
        <p className="match-settings-summary" aria-live="polite">{summary}</p>
      </div>
    </section>
  );
}
