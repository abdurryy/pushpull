// View component: the host's round × button that removes one guest, with a confirmation that names the guest.
import { useId, useRef } from "react";
import "./closeRoomButton.css";
import "./removePlayerButton.css";

export function RemovePlayerButton({ player, disabled, removing, onRemove }) {
  const dialog = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const name = player.name || "this player";

  function openACB() {
    dialog.current.showModal();
  }

  function cancelACB() {
    dialog.current.close();
  }

  function confirmACB() {
    dialog.current.close();
    onRemove(player.id);
  }

  return (
    <>
      {/* A round ×: the label names the player. While the removal is on its way it waits with an hourglass. */}
      <button className="remove-player-button" type="button" disabled={disabled || removing}
        aria-busy={removing} aria-label={"Remove " + name} onClick={openACB}>
        <span className="icon" translate="no" aria-hidden="true">{removing ? "hourglass_empty" : "close"}</span>
      </button>
      <dialog ref={dialog} className="close-room-dialog remove-player-dialog" aria-labelledby={titleId} aria-describedby={descriptionId}>
        <div className="close-room-content">
          <h2 id={titleId}>{"Remove " + name + "?"}</h2>
          <p id={descriptionId}>Their seat opens for someone else. They can join again with the room code.</p>
          <div className="close-room-actions">
            <button className="button button-secondary" type="button" onClick={cancelACB}>Cancel</button>
            <button className="button" type="button" disabled={disabled} onClick={confirmACB}>Remove</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
