// View: recovery screen for links to a TV board that is unavailable or still opening.
import { Link } from "react-router-dom";
import { RecoveryMessage } from "./recoveryMessage.jsx";
import "./roomView.css";

export function RoomView({ modeUnavailable, loading, restoringCode, error, onRetry }) {
  if (!modeUnavailable && loading) {
    return (
      <main className="room room-host room-game-recovery">
        <RecoveryMessage as="h1" panel kind="loading" title="Opening the TV board…"
          reason={restoringCode ? "Reopening room " + restoringCode + "…" : "Checking the host session."} />
      </main>
    );
  }
  return (
    <main className="room room-host room-game-recovery">
      <RecoveryMessage as="h1" panel title={modeUnavailable ? "Mode unavailable" : "Game unavailable"}
        reason={modeUnavailable ? "This link points to an unknown mode." : error || "There's no active room on this screen."}>
        {onRetry && !modeUnavailable && <button className="button button-secondary" type="button" onClick={onRetry}>Try again</button>}
        <Link className="button" to="/tv">Open lobby</Link>
      </RecoveryMessage>
    </main>
  );
}
