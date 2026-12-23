// View: draws the snake head and joystick from the controller's existing input state.
import "./controllerHead.css";

const directions = [
  { id: "up", label: "Up" },
  { id: "left", label: "Left" },
  { id: "right", label: "Right" },
  { id: "down", label: "Down" },
];

export function ControllerHead({ direction, team, stick, padRef, disabled, pointerHandlers, buttonHandlers, children }) {
  const buttons = Boolean(buttonHandlers);
  const ringStyle = stick ? {
    "--stick-x": stick.x + "px",
    "--stick-y": stick.y + "px",
    "--stick-dx": stick.dx + "px",
    "--stick-dy": stick.dy + "px",
  } : undefined;
  return (
    <div className="controller-stick" role="group" aria-label={buttons ? "Direction buttons" : "Joystick: " + direction}
      aria-disabled={disabled} data-dragging={Boolean(stick)} {...pointerHandlers}>
      <div className="controller-head" data-team={team} data-look={direction} data-buttons={buttons} ref={padRef}>
        <div className="controller-head-eyes" aria-hidden="true">
          <span className="controller-head-eye"><span className="controller-head-pupil" /></span>
          <span className="controller-head-eye"><span className="controller-head-pupil" /></span>
        </div>
        {buttons ? (
          <div className="controller-directions">
            {directions.map(function directionCB({ id, label }) {
              return (
                <button key={id} type="button" className="controller-direction" value={id} aria-label={label}
                  data-held={direction === id} disabled={disabled} {...buttonHandlers}>
                  <span className="icon" translate="no" aria-hidden="true">{"keyboard_arrow_" + id}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <span className="controller-stick-ring" style={ringStyle} aria-hidden="true">
              <span className="controller-stick-thumb" />
            </span>
            <span className="controller-stick-label">Drag to steer</span>
          </>
        )}
        {children}
      </div>
    </div>
  );
}
