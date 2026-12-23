// View: draws the snake head and joystick from the controller's existing input state.
import "./controllerHead.css";

export function ControllerHead({ direction, team, stick, padRef, disabled, pointerHandlers, children }) {
  const ringStyle = stick ? {
    "--stick-x": stick.x + "px",
    "--stick-y": stick.y + "px",
    "--stick-dx": stick.dx + "px",
    "--stick-dy": stick.dy + "px",
  } : undefined;
  return (
    <div className="controller-stick" role="group" aria-label={"Joystick: " + direction}
      aria-disabled={disabled} data-dragging={Boolean(stick)} {...pointerHandlers}>
      <div className="controller-head" data-team={team} data-look={direction} ref={padRef}>
        <div className="controller-head-eyes" aria-hidden="true">
          <span className="controller-head-eye"><span className="controller-head-pupil" /></span>
          <span className="controller-head-eye"><span className="controller-head-pupil" /></span>
        </div>
        <span className="controller-stick-ring" style={ringStyle} aria-hidden="true">
          <span className="controller-stick-thumb" />
        </span>
        <span className="controller-stick-label">Drag to steer</span>
        {children}
      </div>
    </div>
  );
}
