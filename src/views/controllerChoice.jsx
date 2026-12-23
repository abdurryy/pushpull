// View: a phone choice screen with a heading, full-card buttons and status below.
import { useId } from "react";
import "./controllerChoice.css";

export function ControllerChoice({ heading, detail, options, onPick, slideHandlers, children }) {
  const titleId = useId();

  return (
    <section className="controller-choice" aria-labelledby={titleId}>
      <header className="controller-choice-heading">
        <h1 id={titleId}>{heading}</h1>
        {detail && <p>{detail}</p>}
      </header>
      {options.length > 0 && (
        <div className="controller-choice-cards" role="group" aria-labelledby={titleId} {...slideHandlers}>
          {options.map(function optionCB({ id, label, detail, description, selected, disabled, full, team, content }) {
            const descriptionId = titleId + "-" + id;
            return (
              <button key={id} type="button" className="controller-choice-card" value={id}
                aria-label={label} aria-describedby={descriptionId} aria-pressed={selected}
                disabled={disabled} data-full={full} data-team={team} onClick={onPick}>
                <span className="controller-choice-card-heading">
                  <span>{label}</span>
                  {selected
                    ? <span className="icon" translate="no" aria-hidden="true">check_circle</span>
                    : <span className="controller-choice-card-detail">{detail}</span>}
                </span>
                {content}
                <span id={descriptionId} className="visually-hidden">{description}</span>
              </button>
            );
          })}
        </div>
      )}
      <footer className="controller-choice-footer">{children}</footer>
    </section>
  );
}
