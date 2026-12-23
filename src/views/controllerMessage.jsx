// View: a phone screen to read, with one icon, a heading, a short text and at most one button and one link (#641).
import "./controllerMessage.css";

// note is the bold sentence after the text. With a team the whole screen takes that team's colour.
export function ControllerMessage({ icon, heading, text, note, team, button, link, children }) {
  return (
    <section className="controller-message" data-team={team}>
      <div className="controller-message-body">
        <span className="controller-message-tile" aria-hidden="true">
          <span className="icon" translate="no">{icon}</span>
        </span>
        <div className="controller-message-copy">
          <div role="status">
            <h1>{heading}</h1>
            <p>{text} {note && <strong>{note}</strong>}</p>
          </div>
          {children}
        </div>
      </div>
      {(button || link) && <div className="controller-message-actions">{button}{link}</div>}
    </section>
  );
}
