// View component: a modal that comes from the bottom on a phone and is in the middle on a wider screen (#680).
import { useEffect, useRef } from "react";
import "./points.css";

// It's open as long as it is on the page. onClose runs after the cross, Escape or a tap outside.
export function ScoreDialog({ titleId, onClose, children }) {
  const dialog = useRef(null);

  useEffect(function openACB() { dialog.current.showModal(); }, []);

  // close() gives focus back to the button that opened the modal.
  function closeACB() { dialog.current.close(); }

  function outsideTapACB(event) {
    // The content fills the whole modal, so only a tap on the dimmed page has the dialog itself as its target.
    if (event.target === dialog.current) closeACB();
  }

  return (
    <dialog ref={dialog} className="score-dialog" aria-labelledby={titleId} onClose={onClose} onClick={outsideTapACB}>
      <div className="score-dialog-content">
        <button className="button score-dialog-close" type="button" aria-label="Close" onClick={closeACB}>
          <span className="icon" translate="no" aria-hidden="true">close</span>
        </button>
        {children}
      </div>
    </dialog>
  );
}
