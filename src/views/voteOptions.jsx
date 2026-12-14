// View component: lists each mode, its voters and the players still deciding.
import { VoteAvatar } from "./accountAvatar.jsx";
import "./voteOptions.css";

function VoterNames({ players }) {
  if (!players.length) return null;
  return (
    <ul className="vote-voters">
      {players.map(function voterCB(player) {
        return (
          <li key={player.id}>
            <VoteAvatar name={player.name} team={player.team} />
            <span>{player.name}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function VoteOptions({ choices, waiting = [], winnerId, savedMode, canVote, onVote }) {
  function chooseACB(event) { onVote(event.currentTarget.value); }
  return (
    <>
      <div className="vote-options">
        {choices.map(function choiceCB(choice) {
          return (
            <section key={choice.id} className="vote-option" data-winner={winnerId === choice.id}
              aria-label={choice.label + " votes"}>
              {onVote ? (
                <button className="button button-secondary" type="button" value={choice.id}
                  aria-pressed={savedMode === choice.label} disabled={!canVote} onClick={chooseACB}>{choice.label}</button>
              ) : (
                <div className="vote-option-heading">
                  <h2>{choice.label}</h2>
                  <span className="numbers" aria-label={(choice.voters?.length ?? 0) + " votes"}>{choice.voters?.length ?? 0}</span>
                </div>
              )}
              <VoterNames players={choice.voters ?? []} />
            </section>
          );
        })}
      </div>
      {waiting.length > 0 && (
        <section className="vote-waiting" aria-label="Still voting">
          <h2>Still voting</h2>
          <VoterNames players={waiting} />
        </section>
      )}
    </>
  );
}
