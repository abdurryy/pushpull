// View: a phone screen to read, with one icon, a heading, a short text and at most one button and one link (#641).
import { Stays } from "./screenChange.jsx";
import "./controllerMessage.css";

// note is the bold sentence after the text. sideways has the icon and the note for a phone held sideways, if they differ.
// With a team the whole screen takes that team's colour.
export function ControllerMessage({ icon, heading, text, note, sideways, team, button, link, children }) {
  // A media query shows one of the two.
  const upright = sideways ? "controller-message-upright" : undefined;
  return (
    <section className="controller-message" data-team={team}>
      <div className="controller-message-body">
        {/* The card that won the vote shrinks into the tile, and its name becomes the heading. */}
        <Stays name={"tile-" + heading}>
          <span className="controller-message-tile" aria-hidden="true">
            <span className={"icon " + (upright ?? "")} translate="no">{icon}</span>
            {sideways && <span className="icon controller-message-sideways" translate="no">{sideways.icon}</span>}
          </span>
        </Stays>
        <div className="controller-message-copy">
          <div role="status">
            <Stays name={"title-" + heading} kind="text"><h1>{heading}</h1></Stays>
            <p>
              {text} {note && <strong className={upright}>{note}</strong>}
              {sideways && <strong className="controller-message-sideways">{sideways.note}</strong>}
            </p>
          </div>
          {children}
        </div>
      </div>
      {(button || link) && <div className="controller-message-actions">{button}{link}</div>}
    </section>
  );
}
