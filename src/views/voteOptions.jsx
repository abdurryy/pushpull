// View component: lists each mode, its voters and the players still deciding.
import { VoteAvatar } from "./accountAvatar.jsx";
import "./voteOptions.css";

function VoterNames({ players, voterId }) {
  if (!players.length) return null;
  return (
    <ul className="vote-voters">
      {players.map(function voterCB(player) {
        const you = player.id === voterId;
        return (
          <li key={player.id} aria-current={you ? "true" : undefined}>
            <VoteAvatar name={player.name} team={player.team} you={you} />
            <span>{player.name}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function VoteOptions({ choices, waiting = [], winnerId, savedMode, canVote, onVote, voterId, team }) {
  function chooseACB(event) { onVote(event.currentTarget.value); }
  return (
    <>
      <div className="vote-options">
        {choices.map(function choiceCB(choice) {
          const picked = savedMode === choice.label;
          return (
            <section key={choice.id} className="vote-option" data-winner={winnerId === choice.id} data-picked-team={picked ? team : undefined}
              aria-label={choice.label + " votes"}>
              {onVote ? (
                <button className="button button-secondary" type="button" value={choice.id}
                  aria-pressed={picked} disabled={!canVote} onClick={chooseACB}>{choice.label}</button>
              ) : (
                <div className="vote-option-heading">
                  <h2>{choice.label}</h2>
                  <span className="numbers" aria-label={(choice.voters?.length ?? 0) + " votes"}>{choice.voters?.length ?? 0}</span>
                </div>
              )}
              <VoterNames players={choice.voters ?? []} voterId={voterId} />
            </section>
          );
        })}
      </div>
      {waiting.length > 0 && (
        <section className="vote-waiting" aria-label="Still voting" data-last-voter={waiting.length === 1}>
          <h2>Still voting</h2>
          <VoterNames players={waiting} voterId={voterId} />
        </section>
      )}
    </>
  );
}
