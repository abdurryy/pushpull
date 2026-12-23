// View: the shared vote, then only the winning mode with how to play it and the time until the round starts.
import { previews } from "./homeScenes.js";
import { modeArt } from "./modeArt.js";
import { modeResultCopy } from "./modeCopy.js";
import { ModePreviewBoard } from "./modePreviewBoard.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { TvVoteView } from "./tvVoteView.jsx";
import { VoteProgressRing } from "./voteProgressRing.jsx";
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
      <VoteProgressRing share={share} stillShare={seconds / totalSeconds}>
        <span className="tv-result-seconds numbers">{seconds}<small>s</small></span>
      </VoteProgressRing>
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

function VoteResult({ mode, outcome, timeLeft, soundToggle }) {
  const { goal, rule, actions } = modeResultCopy(mode);
  const preview = previews.find(function isSceneCB(scene) { return scene.id === mode.id; });
  return (
    <div className="tv-result">
      <div className="tv-result-top">
        <div className="tv-result-text">
          <div className="tv-ballot-top">
            <VoteOutcome outcome={outcome} />
            {soundToggle}
          </div>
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

// soundToggle is the TV's sound button. Both screens show it at the end of the badge row.
export function TvBallotView({ ballot, error, soundToggle, children }) {
  const { winner, winnerMode, outcome, timeLeft } = ballot;
  return (
    <main className="tv-ballot" data-voting={!winnerMode} aria-labelledby="tv-ballot-title">
      {children}
      {/* Always on the page, so screen readers hear the result once when it fills in. The timer stays out of it. */}
      <p className="visually-hidden" aria-live="polite">{winnerMode && resultAnnouncement(winner, outcome)}</p>
      {winnerMode
        ? <>{error && <StatusMessage kind="error">{error}</StatusMessage>}
          <VoteResult mode={winnerMode} outcome={outcome} timeLeft={timeLeft} soundToggle={soundToggle} /></>
        : <TvVoteView ballot={ballot} error={error} soundToggle={soundToggle} />}
    </main>
  );
}
