// View (TV): the match settings in the lobby. The host picks Best of 1, 3, 5 or 7 and sees how many wins that takes.
import "./matchSettingsView.css";

export function MatchSettingsView(props) {
  function renderOptionCB(bestOf) {
    function chooseACB() {
      props.onChooseBestOf(bestOf);
    }
    const selected = bestOf === props.bestOf;
    return (
      <button key={bestOf} className="button button-secondary match-settings-option numbers" type="button"
        aria-pressed={selected} disabled={props.locked} onClick={chooseACB}>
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
      <h2 id="match-settings-title" className="match-settings-title">Best of</h2>
      <div className="match-settings-options" role="group" aria-labelledby="match-settings-title">
        {props.options.map(renderOptionCB)}
      </div>
      <p className="match-settings-summary" aria-live="polite">{summary}</p>
    </section>
  );
}
