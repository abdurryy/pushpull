// View: the snake's head on the phone, with the stick or the direction buttons in it and eyes that look where you steer.
import { Stays } from "./screenChange.jsx";
import "./controllerHead.css";

const directions = [
  { id: "up", label: "Up" },
  { id: "left", label: "Left" },
  { id: "right", label: "Right" },
  { id: "down", label: "Down" },
];

function DirectionIcon({ id }) {
  return <span className={"icon controller-chevron controller-chevron-" + id} translate="no" aria-hidden="true">{"keyboard_arrow_" + id}</span>;
}

// The base is drawn where the thumb landed. x and y are pixels in the head, dx and dy are from -1 to 1.
function Stick({ stick }) {
  const place = stick ? {
    "--stick-x": stick.x + "px", "--stick-y": stick.y + "px", "--stick-dx": stick.dx, "--stick-dy": stick.dy,
  } : undefined;
  return (
    <>
      <div className="controller-stick-base" style={place} aria-hidden="true">
        {directions.map(function chevronCB({ id }) { return <DirectionIcon key={id} id={id} />; })}
        <span className="controller-stick-thumb" />
      </div>
      {!stick && <p className="controller-stick-label">Drag to steer</p>}
    </>
  );
}

function DirectionButtons({ direction, disabled, handlers }) {
  return (
    <div className="controller-directions">
      {directions.map(function directionCB({ id, label }) {
        return (
          <button key={id} type="button" className="controller-direction" value={id}
            aria-pressed={direction === id} disabled={disabled} {...handlers}>
            <DirectionIcon id={id} />
            {label}
          </button>
        );
      })}
    </div>
  );
}

// message takes the team name's place, and failed makes it an error. It is a status in ControllerView, so it isn't read twice.
export function ControllerHead({ direction, team, stick, padRef, message, failed, disabled, pointerHandlers, buttonHandlers }) {
  const buttons = Boolean(buttonHandlers);
  return (
    <div className="controller-stick" role="group" aria-label={buttons ? "Direction buttons" : "Joystick: " + direction}
      aria-disabled={disabled} {...pointerHandlers}>
      <Stays name="team">
        <div className="controller-head" data-look={direction} data-buttons={buttons} ref={padRef}>
          <Stays name="team-words" kind="words-center">
            <div className="controller-head-face">
              <div className="controller-eyes" aria-hidden="true">
                <span className="controller-eye"><span className="controller-pupil" /></span>
                <span className="controller-eye"><span className="controller-pupil" /></span>
              </div>
              {buttons
                ? <DirectionButtons direction={direction} disabled={disabled} handlers={buttonHandlers} />
                : <Stick stick={stick} />}
              {!message && team && <p className="controller-head-team">Team {team.toUpperCase()}</p>}
              {message && !failed && <p className="controller-head-message" aria-hidden="true">{message}</p>}
              {message && failed && <p className="controller-head-message" data-failed="true" role="alert">{message}</p>}
            </div>
          </Stays>
        </div>
      </Stays>
    </div>
  );
}
