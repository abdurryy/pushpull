// View: shows the open mode ballot, the voters and the count on the TV.
import { PlayerAvatar } from "./accountAvatar.jsx";
import { previews } from "./homeScenes.js";
import { ModePreviewBoard } from "./modePreviewBoard.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { VoteProgressRing } from "./voteProgressRing.jsx";
import "./tvVoteView.css";

function Voters({ players }) {
  return (
    <ul className="tv-vote-voters">
      {players.map(function playerCB(player) {
        return <li key={player.id}><PlayerAvatar name={player.name} team={player.team} snake={player.snake} /><span>{player.name}</span></li>;
      })}
    </ul>
  );
}

function ModeVoteCard({ choice }) {
  const preview = previews.find(scene => scene.id === choice.id);
  return (
    <section className="tv-vote-card vote-option" aria-label={choice.label + " votes"}>
      <div className="tv-vote-preview" aria-hidden="true">
        {preview && <ModePreviewBoard mode={preview} />}
      </div>
      <div className="tv-vote-card-copy">
        <h2 className="vote-option-title">{choice.label}</h2>
        <p>{choice.detail}</p>
        <div className="tv-vote-card-voters">
          {choice.voters.length ? <Voters players={choice.voters} /> : <p>No votes yet</p>}
        </div>
      </div>
    </section>
  );
}

export function TvVoteView({ ballot, error, soundToggle }) {
  const { choices, waiting, counting } = ballot;
  const votes = choices.reduce((count, choice) => count + choice.voters.length, 0);
  const total = votes + waiting.length;
  const allVoted = total > 0 && votes === total;
  return (
    <div className="tv-vote">
      <div className="tv-vote-status">
        <div className="tv-ballot-top">
          <span className="tv-vote-badge" data-complete={allVoted}>
            <span className="icon" translate="no" aria-hidden="true">{allVoted ? "check" : "how_to_vote"}</span>
            {allVoted ? "All votes in" : "Vote now"}
          </span>
          {soundToggle}
        </div>
        <h1 id="tv-ballot-title" aria-live="polite">
          {counting || allVoted ? "Counting votes…" : choices.length === 1 ? "Confirm the next mode" : "Pick the next mode"}
        </h1>
        {error && <StatusMessage kind="error">{error}</StatusMessage>}
        <div className="tv-vote-count">
          <strong>Votes in</strong>
          <VoteProgressRing share={total ? votes / total : 0}>
            <span className="numbers tv-vote-number">{votes}<small>/{total}</small></span>
          </VoteProgressRing>
        </div>
        {waiting.length > 0 && (
          <section aria-label="Still voting" className="tv-vote-waiting vote-waiting" data-last-voter={waiting.length === 1}>
            <h2>Still voting</h2>
            <Voters players={waiting} />
          </section>
        )}
      </div>
      <div className="tv-vote-cards">
        {choices.map(choice => <ModeVoteCard key={choice.id} choice={choice} />)}
      </div>
    </div>
  );
}
