// View: the shared vote, then only the winning mode with how to play it and the time until the round starts.
import { GameBoard } from "./gameBoard.jsx";
import { ACTION_STEP, abilityBoard, clipResult, previewBoard, previews, revealClip } from "./homeScenes.js";
import { modeArt } from "./modeArt.js";
import { modeResultCopy } from "./modeCopy.js";
import { holdEffectsCB, useReducedMotion } from "./modeAbilityPlaylist.jsx";
import { PREVIEW_TICK_MS, useSceneStep } from "./modePreviewBoard.jsx";
import { ScreenChange, Stays } from "./screenChange.jsx";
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

function VoteResult({ mode, outcome, timeLeft, soundToggle, teams }) {
  const { goal, rule, actions } = modeResultCopy(mode);
  const preview = previews.find(function isSceneCB(scene) { return scene.id === mode.id; });
  const sceneStep = useSceneStep();
  const reduced = useReducedMotion();
  // With animation off, the existing room clock advances the clips without moving within them.
  const elapsedMs = timeLeft.totalSeconds * (1 - timeLeft.share) * 1000;
  const { ability, step } = revealClip(reduced ? Math.floor(elapsedMs / PREVIEW_TICK_MS) : sceneStep, actions.length);
  const playing = actions[ability];
  const board = playing
    ? abilityBoard(mode.id, playing.id, reduced ? ACTION_STEP : step)
    : preview && previewBoard(preview, reduced ? preview.still ?? 0 : Math.min(step, 12));
  const boardLabel = playing ? clipResult(mode.id, playing.id) : modeArt[mode.id]?.alt ?? preview?.rule;
  const effects = reduced && playing ? board.effects.map(holdEffectsCB) : board?.effects;

  function renderActionCB(action) {
    const active = action === playing;
    return (
      <Stays key={action.id} name={"action-" + action.id}>
        <li data-playing={active} data-press={active && !reduced && step === ACTION_STEP - 1}>
          <span className="icon" translate="no" aria-hidden="true">{action.icon}</span>
          <div>
            <strong>{action.label}</strong>
            <p>{action.text}</p>
          </div>
        </li>
      </Stays>
    );
  }

  return (
    <div className="tv-result">
      <div className="tv-result-top">
        <div className="tv-result-text">
          <div className="tv-ballot-top">
            <VoteOutcome outcome={outcome} />
            {soundToggle}
          </div>
          <Stays name={"title-" + mode.id} kind="text"><h1 id="tv-ballot-title">{mode.label}</h1></Stays>
          <div className="tv-result-rules">
            <p className="tv-result-goal">{goal}</p>
            <p>{rule}</p>
          </div>
          <StartTimer timeLeft={timeLeft} />
        </div>
        {board && (
          <Stays name={"mode-" + mode.id}>
            <div className="tv-result-board" data-ability={playing?.id}>
              <GameBoard key={ability} {...board} effects={effects} tickMs={PREVIEW_TICK_MS} label={boardLabel} inputPlayers={teams} />
            </div>
          </Stays>
        )}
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
export function TvBallotView({ ballot, error, soundToggle, teams, children }) {
  const { winner, winnerMode, outcome, timeLeft } = ballot;
  return (
    <main className="tv-ballot" aria-labelledby="tv-ballot-title">
      {children}
      {/* Always on the page, so screen readers hear the result once when it fills in. The timer stays out of it. */}
      <p className="visually-hidden" aria-live="polite">{winnerMode && resultAnnouncement(winner, outcome)}</p>
      <ScreenChange name={winnerMode ? "next" : "vote"}>
        {winnerMode && error && <StatusMessage kind="error">{error}</StatusMessage>}
        {winnerMode
          ? <VoteResult key={winnerMode.id} mode={winnerMode} outcome={outcome} timeLeft={timeLeft} soundToggle={soundToggle} teams={teams} />
          : <TvVoteView ballot={ballot} error={error} soundToggle={soundToggle} />}
      </ScreenChange>
    </main>
  );
}
