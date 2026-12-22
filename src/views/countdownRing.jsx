// View component: the seconds left inside a ring that empties, for a TV screen that moves on by itself (#635).
import "./countdownRing.css";

// share is how much of the ring is left, from 1 (full) to 0. Say what it counts down to in the text beside it.
export function CountdownRing({ seconds, share }) {
  return (
    <span className="countdown-ring">
      <svg viewBox="0 0 64 64" fill="none" strokeWidth="5" strokeLinecap="round" aria-hidden="true">
        <circle className="countdown-ring-track" cx="32" cy="32" r="28" />
        {/* Turned so the arc starts at 12 o'clock. A path length of 1 lets the dash be the share itself. */}
        {share > 0 && (
          <circle className="countdown-ring-left" cx="32" cy="32" r="28" pathLength="1" strokeDasharray={share + " 1"} transform="rotate(-90 32 32)" />
        )}
      </svg>
      <strong className="numbers">{seconds}<small>s</small></strong>
    </span>
  );
}
