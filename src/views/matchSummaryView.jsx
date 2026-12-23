// View: the full TV screen when a best-of match ends (#640). The two team snakes stand beside a card with the score
// and the phones' vote on what to play next. The keyboard game has one "Play again" button instead of the vote.
import { Link } from "react-router-dom";
import { CountdownRing } from "./countdownRing.jsx";
import { PushMark } from "./pushMark.jsx";
import { Stays } from "./screenChange.jsx";
import { SoundToggle } from "./soundToggle.jsx";
import { TeamChip } from "./teamChip.jsx";
import { TeamSnake } from "./teamSnake.jsx";
import "./matchSummaryView.css";

// The vote is open for fifteen seconds, so fifteen seconds is a full ring.
const FULL_RING_SECONDS = 15;
const KEYBOARD_TEAMS = {
  a: [{ id: "a1", name: "A1" }, { id: "a2", name: "A2" }],
  b: [{ id: "b1", name: "B1" }, { id: "b2", name: "B2" }],
};

function teamName(team) { return "Team " + team.toUpperCase(); }

function ScoreTile({ team, score }) {
  return (
    <Stays name={"score-" + team} kind="fit">
      <p className={"summary-score summary-score-" + team}>
        <span className="visually-hidden">{teamName(team)}: </span>
        <strong key={score} className="summary-score-number">{score}</strong>
      </p>
    </Stays>
  );
}

// One option with a chip for each player who picked it. A screen reader hears each new chip.
function VoteRow({ option }) {
  function renderVoterCB(player) {
    return (
      <li key={player.id}>
        <TeamChip team={player.team}><span className="summary-voter-name">{player.name || "Player"}</span></TeamChip>
        <span className="visually-hidden"> voted for {option.label}</span>
      </li>
    );
  }
  return (
    <li className="summary-option">
      <div className="summary-option-words">
        <strong className="summary-option-name">{option.label}</strong>
        <span>{option.detail}</span>
      </div>
      <ul className="summary-voters" aria-label={option.label + " votes"} aria-live="polite">{option.voters.map(renderVoterCB)}</ul>
    </li>
  );
}

// What the players should do or wait for now, in one sentence.
function statusText({ vote, wait, blockedReason, starting, ending }) {
  if (!vote) return "Same keys, new match from 0–0.";
  if (ending) return "Opening the lobby…";
  if (starting) return "Get your phones ready…";
  if (blockedReason) return blockedReason;
  if (wait) return "Vote on your phone. Waiting for " + wait.names + "…";
  if (vote.options.every(function noVotersCB(option) { return option.voters.length === 0; })) {
    return "Vote on your phone. The first vote starts the clock.";
  }
  return "The vote is over.";
}

function VoteClock({ seconds }) {
  const label = "Vote ends in " + seconds + (seconds === 1 ? " second" : " seconds");
  // A timer is not read out while it counts. A screen reader reads the label when it gets here.
  return (
    <div className="summary-clock" role="timer" aria-label={label}>
      Vote ends in <CountdownRing seconds={seconds} share={seconds / FULL_RING_SECONDS} />
    </div>
  );
}

// headingLevel lets a page that embeds the screen (the /components gallery) keep its heading order.
export function MatchSummaryView(props) {
  const { summary, vote, starting, error, headingLevel = 1 } = props;
  const { winner } = summary;
  const teams = props.teams ?? KEYBOARD_TEAMS;
  const score = starting ? { a: 0, b: 0 } : summary.score;
  const Heading = "h" + headingLevel;
  const Subheading = "h" + (headingLevel + 1);
  // A player who has picked an option gets a check on their half of the snake.
  const votedIds = vote?.options.flatMap(function voterIdsCB(option) {
    return option.voters.map(function idCB(player) { return player.id; });
  });

  function renderSnake(team) {
    const outcome = team === winner ? "won" : "lost";
    return (
      <TeamSnake team={team} players={teams[team]} votedIds={starting ? undefined : votedIds}
        outcome={starting ? undefined : outcome} />
    );
  }

  function renderNextMatch() {
    if (starting) return <p className="summary-new-match">New match, same teams.<br />First to {(summary.bestOf + 1) / 2} wins.</p>;
    if (!vote) return <button className="button summary-main-button" type="button" onClick={props.onReplay}>Play again</button>;
    return (
      <>
        <Subheading className="summary-question">Play again?</Subheading>
        <ul className="summary-options">
          {vote.options.map(function optionCB(option) { return <VoteRow key={option.id} option={option} />; })}
        </ul>
      </>
    );
  }

  function renderLeave() {
    const icon = <span className="icon" translate="no" aria-hidden="true">logout</span>;
    if (!vote) return <Link className="button button-secondary" to="/">{icon}Back to home</Link>;
    return (
      <button className="button button-secondary" type="button" onClick={props.onBackToLobby} disabled={!props.canLeave}>
        {icon}Back to lobby
      </button>
    );
  }

  return (
    <section className="summary" aria-labelledby="results-title">
      <header className="summary-top">
        <Stays name="logo" kind="fit">
          <Link className="summary-brand" to="/" translate="no"><PushMark /> PUSH/PULL</Link>
        </Stays>
        <div className="summary-tools">
          <SoundToggle muted={!props.soundOn} onToggle={props.onToggleSound} />
          <Stays name="leave" kind="fit">{renderLeave()}</Stays>
        </div>
      </header>
      {/* The card comes first, so the result is read first. CSS puts it between the two snakes. */}
      <div className="summary-middle">
        <Stays name="main">
          <div className="summary-card">
            <Heading id="results-title" className="summary-title" tabIndex={-1} ref={props.headingRef}>
              {starting ? "Rematch!" : teamName(winner) + " wins!"}
            </Heading>
            <div className="summary-scores">
              <ScoreTile team="a" score={score.a} />
              <ScoreTile team="b" score={score.b} />
            </div>
            {renderNextMatch()}
          </div>
        </Stays>
        {renderSnake("a")}
        {renderSnake("b")}
      </div>
      <footer className="summary-bottom">
        {error ? (
          <p className="summary-status summary-error" role="alert">
            <span className="icon" translate="no" aria-hidden="true">error</span>{error}
          </p>
        ) : <p className="summary-status" role="status">{statusText(props)}</p>}
        {error && <button className="button summary-main-button" type="button" onClick={props.onRetry}>Try again</button>}
        {!error && props.wait && <VoteClock seconds={props.wait.seconds} />}
      </footer>
    </section>
  );
}
