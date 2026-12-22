// View component: lists each option (a mode, or a Play again choice), who picked it and the players still deciding.
// headingLevel lets a page that nests the rows under its own headings (the results podium) keep its heading order.
import { VoteAvatar } from "./accountAvatar.jsx";
import { ImageSkeleton } from "./imageSkeleton.jsx";
import { modeArt } from "./modeArt.js";
import "./voteOptions.css";

// With avatarsOnly, the names are left for screen readers and the avatars' initials show on screen.
function VoterNames({ players, voterId, avatarsOnly = false }) {
  if (!players.length) return null;
  return (
    <ul className="vote-voters">
      {players.map(function voterCB(player) {
        const you = player.id === voterId;
        return (
          <li key={player.id} aria-current={you ? "true" : undefined}>
            <VoteAvatar name={player.name} team={player.team} you={you} />
            <span className={avatarsOnly ? "visually-hidden" : undefined}>{player.name}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function VoteOptions({ choices, waiting = [], waitingTitle = "Still voting", showCounts = true, avatarsOnly = false, winnerId, savedMode, canVote, onVote, voterId, team,
  headingLevel = 2, showModePreviews = false }) {
  const Heading = "h" + headingLevel;
  function chooseACB(event) { onVote(event.currentTarget.value); }
  return (
    <>
      <div className="vote-options" data-count={choices.length}>
        {choices.map(function choiceCB(choice) {
          const picked = savedMode === choice.label;
          const art = showModePreviews ? modeArt[choice.id] : null;
          return (
            <section key={choice.id} className="vote-option" data-winner={winnerId === choice.id} data-picked-team={picked ? team : undefined}
              aria-label={choice.label + " votes"}>
              {onVote ? (
                <button className="button button-secondary" type="button" value={choice.id}
                  aria-pressed={picked} disabled={!canVote} onClick={chooseACB}>{choice.label}</button>
              ) : (
                <div className="vote-option-heading">
                  <Heading className="vote-option-title">{choice.label}</Heading>
                  {showCounts && (
                    <span className="numbers" aria-label={(choice.voters?.length ?? 0) + " votes"}>{choice.voters?.length ?? 0}</span>
                  )}
                </div>
              )}
              {/* The rule text below gives the information needed to vote on either screen. */}
              {art && (
                <ImageSkeleton className="vote-mode-preview" src={art.clip} stillSrc={art.src} alt=""
                  fallback={<img className="vote-mode-still" src={art.src} alt="" />} />
              )}
              {choice.detail && <p className="vote-option-detail">{choice.detail}</p>}
              <VoterNames players={choice.voters ?? []} voterId={voterId} avatarsOnly={avatarsOnly} />
            </section>
          );
        })}
      </div>
      {waiting.length > 0 && (
        <section className="vote-waiting" aria-label={waitingTitle} data-last-voter={waiting.length === 1}>
          <Heading className="vote-waiting-title">{waitingTitle}</Heading>
          <VoterNames players={waiting} voterId={voterId} />
        </section>
      )}
    </>
  );
}
