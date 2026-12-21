// View: the TV podium when a best-of match ends (#99, #127, #308): the result, both teams, "Play again?" and the modes played.
import { Link } from "react-router-dom";
import { modeName } from "./modeCopy.js";
import { StatusMessage } from "./statusMessage.jsx";
import { TeamChip } from "./teamChip.jsx";
import { VoteOptions } from "./voteOptions.jsx";
import "./matchSummaryView.css";

const teams = ["a", "b"];
// Drawn rounds give no point, so a match has no fixed length. Ten cells is the most that stay readable in one row.
const MAX_SHOWN_ROUNDS = 10;

function teamName(team) { return "Team " + team.toUpperCase(); }

function plural(count, word) { return count + " " + word + (count === 1 ? "" : "s"); }

// The winner's wins first, so "4–3" reads as the result under the headline.
function scoreLine(winner, score) {
  const loser = winner === "a" ? "b" : "a";
  return score[winner] + "–" + score[loser];
}

// One team on the podium: its chip, its wins and who played. Only the winner's panel enters with the effect,
// and its "Winner" label says the same in words for when motion is off.
function TeamPanel({ team, wins, players, winner }) {
  const won = team === winner;
  return (
    <div className={"summary-team summary-team-" + team + (won ? " summary-team-winner" : "")}>
      <div className="summary-team-header">
        <TeamChip team={team}>{teamName(team)}</TeamChip>
        {won && (
          <span className="summary-winner-label">
            <span className="icon" translate="no" aria-hidden="true">emoji_events</span>Winner
          </span>
        )}
        <span className="summary-score numbers">{wins}</span>
      </div>
      {players.length > 0 && (
        <ul className="summary-players" aria-label={teamName(team) + " players"}>
          {players.map(function playerCB(player) {
            return <li key={player.id}>{player.name || "Player"}</li>;
          })}
        </ul>
      )}
    </div>
  );
}

// One small cell per round played: its number, its mode and who won it, in words. A drawn round is a plain "Draw" cell.
function ModeStrip({ rounds }) {
  return (
    <ol className="summary-rounds" aria-label="Rounds played">
      {rounds.map(function roundCB(round) {
        return (
          <li key={round.index} className="summary-round">
            <span className="summary-round-number numbers">Round {round.index}</span>
            {/* Rounds saved before modes were recorded have no mode, so none is shown. */}
            {round.modeId && <span className="summary-round-mode">{modeName(round.modeId)}</span>}
            {round.winner ? <TeamChip team={round.winner}>{teamName(round.winner)} won</TeamChip> : <strong>Draw</strong>}
          </li>
        );
      })}
    </ol>
  );
}

// "Play again?" leads the right side (#308): each option with the avatars of the players who picked it, and who is
// still deciding. As in the tested prototype, the rows show initials and no counts: testers read bare numbers as
// something other than votes. The names of players still deciding stay on screen.
// headingLevel is one below the podium title, and the rows sit one below "Play again?".
function PlayAgain({ choices, headingLevel }) {
  const Heading = "h" + headingLevel;
  return (
    <section className="summary-play" aria-labelledby="summary-play-title">
      <div className="summary-play-heading">
        <Heading id="summary-play-title" className="summary-play-title">Play again?</Heading>
        <p>Pick on your phone</p>
      </div>
      <VoteOptions choices={choices.options} waiting={choices.waiting} waitingTitle="Still deciding" showCounts={false} avatarsOnly
        headingLevel={headingLevel + 1} />
    </section>
  );
}

// headingLevel lets a page that embeds the podium (the /components gallery) keep its heading order.
export function MatchSummaryView({ summary, rosters, rematchChoices, roomCode, waitingForPlayers, roomError, replayDisabled, onReplay,
  headingRef, headingLevel = 1 }) {
  const { winner, score, bestOf, rounds } = summary;
  const Heading = "h" + headingLevel;
  const shownRounds = rounds.slice(-MAX_SHOWN_ROUNDS);
  return (
    <section className="summary" aria-labelledby="results-title" data-phones={Boolean(rematchChoices)}>
      <div className="summary-result">
        <Heading id="results-title" className="summary-title" tabIndex={-1} ref={headingRef}>{teamName(winner)} wins the match</Heading>
        <p className="summary-played">
          <span className="numbers">{scoreLine(winner, score)}</span> · best of {bestOf} · {plural(rounds.length, "round")} played
          {shownRounds.length < rounds.length && " · last " + shownRounds.length + " shown"}
        </p>
      </div>
      <div className="summary-podium">
        {teams.map(function teamCB(team) {
          return <TeamPanel key={team} team={team} wins={score[team]} players={rosters?.[team] || []} winner={winner} />;
        })}
      </div>
      {rematchChoices && <PlayAgain choices={rematchChoices} headingLevel={headingLevel + 1} />}
      {/* The host's buttons fill the space under the podium. The status sits beside them, so it never adds a row. */}
      <div className="summary-actions">
        <button className="button" type="button" onClick={onReplay} disabled={replayDisabled || Boolean(waitingForPlayers)}>
          Rematch
        </button>
        <Link className="button button-secondary" to={roomCode ? "/tv" : "/"}>{roomCode ? "Back to lobby" : "Back to home"}</Link>
        {waitingForPlayers && <StatusMessage kind="waiting">{waitingForPlayers}</StatusMessage>}
        {roomError && <StatusMessage kind="error">{roomError}</StatusMessage>}
      </div>
      <ModeStrip rounds={shownRounds} />
    </section>
  );
}
