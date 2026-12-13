// View: the TV match summary when a best-of match ends (#99): the winner, both teams' wins, every round and what next.
import { Link } from "react-router-dom";
import { modeName } from "./modeCopy.js";
import { StatusMessage } from "./statusMessage.jsx";
import { TeamChip } from "./teamChip.jsx";
import "./matchSummaryView.css";

const teams = ["a", "b"];

function teamName(team) { return "Team " + team.toUpperCase(); }

function Totals({ score }) {
  return (
    <div className="summary-totals">
      {teams.map(function teamCB(team) {
        return (
          <div key={team} className={"summary-team summary-team-" + team}>
            <TeamChip team={team}>{teamName(team)}</TeamChip>
            <span className="summary-score numbers">{score[team]}</span>
          </div>
        );
      })}
    </div>
  );
}

// Two columns read top to bottom. Draws add rounds without a win, so the row count follows the list.
function RoundList({ rounds }) {
  return (
    <ol className="summary-rounds" aria-label="Rounds played" style={{ "--summary-rows": Math.ceil(rounds.length / 2) }}>
      {rounds.map(function roundCB(round) {
        return (
          <li key={round.index} className="summary-round">
            <span className="summary-round-number numbers">Round {round.index}</span>
            {/* Rounds saved before modes were recorded have no mode, so none is shown. */}
            {round.modeId && <span>{modeName(round.modeId)}</span>}
            {round.winner ? <TeamChip team={round.winner}>{teamName(round.winner)} won</TeamChip> : <strong>Draw</strong>}
          </li>
        );
      })}
    </ol>
  );
}

export function MatchSummaryView({ summary, roomCode, waitingForPlayers, roomError, replayDisabled, onReplay, headingRef }) {
  const { winner, score, bestOf, rounds } = summary;
  const loser = winner === "a" ? "b" : "a";
  return (
    <section className="summary" aria-labelledby="results-title">
      <h1 id="results-title" tabIndex={-1} ref={headingRef}>{teamName(winner)} wins the match</h1>
      <p className="summary-played">
        Best of {bestOf} · {score[winner]}–{score[loser]} after {rounds.length} {rounds.length === 1 ? "round" : "rounds"}
      </p>
      <Totals score={score} />
      <RoundList rounds={rounds} />
      <div className="summary-actions">
        {waitingForPlayers && <StatusMessage kind="waiting">{waitingForPlayers}</StatusMessage>}
        {roomError && <StatusMessage kind="error">{roomError}</StatusMessage>}
        <div className="summary-buttons">
          <button className="button" type="button" onClick={onReplay} disabled={replayDisabled || Boolean(waitingForPlayers)}>
            Rematch
          </button>
          <Link className="button button-secondary" to={roomCode ? "/tv" : "/"}>{roomCode ? "Back to lobby" : "Back to home"}</Link>
        </div>
      </div>
    </section>
  );
}
