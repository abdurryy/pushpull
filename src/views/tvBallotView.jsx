// View: the shared vote, then only the winning mode with how to play it and the time until the round starts.
import { previews } from "./homeScenes.js";
import { modeArt } from "./modeArt.js";
import { modeResultCopy } from "./modeCopy.js";
import { ModePreviewBoard } from "./modePreviewBoard.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { VoteOptions } from "./voteOptions.jsx";
import "./tvBallotView.css";

// The badge names the outcome and the text beside it says how the vote went.
function VoteOutcome({ outcome }) {
  const { votes, total, tied } = outcome;
  return (
    <p className="tv-result-outcome">
      <span className="tv-result-badge">
        <span className="icon" translate="no" aria-hidden="true">{tied ? "shuffle" : "emoji_events"}</span>
        {tied ? "Tie vote" : "Next mode"}
      </span>
      <span className="numbers">{tied ? votes + "–" + votes + " · Chosen at random" : votes + " of " + total + " votes"}</span>
    </p>
  );
}

// The ring follows the room's clock. With reduced motion the CSS uses the share that changes once a second.
function StartTimer({ timeLeft }) {
  const { seconds, totalSeconds, share } = timeLeft;
  return (
    <div className="tv-result-timer" role="timer" aria-label={"Game starts in " + seconds + " seconds"}>
      <strong>Game starts in</strong>
      <span className="tv-result-clock" style={{ "--share": share, "--share-by-second": seconds / totalSeconds }}>
        <svg viewBox="0 0 64 64" fill="none" strokeWidth="5" strokeLinecap="round" aria-hidden="true">
          <circle className="tv-result-track" cx="32" cy="32" r="28" />
          {/* Turned so the arc starts at 12 o'clock. A path length of 1 lets the dash be the share itself. */}
          <circle className="tv-result-arc" cx="32" cy="32" r="28" pathLength="1" transform="rotate(-90 32 32)" />
        </svg>
        <span className="tv-result-seconds numbers">{seconds}<small>s</small></span>
      </span>
    </div>
  );
}

function renderActionCB(action) {
  return (
    <li key={action.id}>
      <span className="icon" translate="no" aria-hidden="true">{action.icon}</span>
      <div>
        <strong>{action.label}</strong>
        <p>{action.text}</p>
      </div>
    </li>
  );
}

function VoteResult({ mode, outcome, timeLeft }) {
  const { goal, rule, actions } = modeResultCopy(mode);
  const preview = previews.find(function isSceneCB(scene) { return scene.id === mode.id; });
  return (
    <div className="tv-result">
      <div className="tv-result-top">
        <div className="tv-result-text">
          <VoteOutcome outcome={outcome} />
          <h1 id="tv-ballot-title">{mode.label}</h1>
          <div className="tv-result-rules">
            <p className="tv-result-goal">{goal}</p>
            <p>{rule}</p>
          </div>
          <StartTimer timeLeft={timeLeft} />
        </div>
        {preview && <ModePreviewBoard key={preview.id} mode={preview} label={modeArt[preview.id]?.alt} />}
      </div>
      {actions.length > 0 && <ul className="tv-result-actions">{actions.map(renderActionCB)}</ul>}
    </div>
  );
}

function resultAnnouncement(winner, { votes, total, tied }) {
  if (tied) return "The vote was a tie. " + winner + " was chosen at random.";
  return winner + " won the vote with " + votes + " of " + total + " votes.";
}

export function TvBallotView({ ballot, error, children }) {
  const { winner, winnerMode, outcome, timeLeft, counting } = ballot;
  return (
    <main className="tv-ballot" aria-labelledby="tv-ballot-title">
      {children}
      {/* Always on the page, so screen readers hear the result once when it fills in. The timer stays out of it. */}
      <p className="visually-hidden" aria-live="polite">{winnerMode && resultAnnouncement(winner, outcome)}</p>
      {!winnerMode && <h1 id="tv-ballot-title" aria-live="polite">{counting ? "Counting votes…" : "Voting for a game mode…"}</h1>}
      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      {winnerMode
        ? <VoteResult mode={winnerMode} outcome={outcome} timeLeft={timeLeft} />
        : <VoteOptions {...ballot} showModePreviews={!counting} />}
    </main>
  );
}
