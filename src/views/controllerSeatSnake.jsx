// View: draw the two team seats as a straight snake on a phone card.
import "./controllerSeatSnake.css";

export function ControllerSeatSnake({ team, names }) {
  const seatOrder = team === "a" ? [1, 0] : [0, 1];

  return (
    <span className="controller-seat-snake" data-team={team} aria-hidden="true">
      {seatOrder.map(function seatCB(seat) {
        const name = names[seat];
        const head = seat === 0;
        return (
          <span key={seat} className="controller-snake-seat" data-open={!name} data-head={head}>
            <span className="controller-snake-name">{name || "Open seat"}</span>
            {head && name && <span className="controller-snake-eyes"><span /><span /></span>}
          </span>
        );
      })}
    </span>
  );
}
