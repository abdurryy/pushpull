// View: the TV scorecard between two rounds of a best-of match (#123).
import { StatusMessage } from "./statusMessage.jsx";
import { RoundMarkers, ScoreCell, scoreState } from "./scoreCell.jsx";
import { TeamChip } from "./teamChip.jsx";
import "./betweenRoundsView.css";

const teams = ["a", "b"];

function teamName(team) { return "Team " + team.toUpperCase(); }

function winsLeft(series, score, team) { return series.winsNeeded - score[team]; }

function plural(count, word) { return count + " " + word + (count === 1 ? "" : "s"); }

function headline(winner, roundNumber) {
  if (winner) return teamName(winner) + " wins round " + roundNumber;
  return "Round " + roundNumber + " is a draw";
}

// One line on what the last round changed. A draw gets its own copy because nobody scored.
function lastRoundText(winner, score) {
  if (!winner) return "A draw gives no point, so the score stays " + score.a + "–" + score.b + ".";
  return teamName(winner) + " now has " + plural(score[winner], "win") + ".";
}

function highlightText({ kind, teams }) {
  const name = teams.length === 2 ? "Both teams" : teamName(teams[0]);
  return kind === "lateTug"
    ? name + " pulled apart in the last three seconds."
    : name + " found a rhythm. Both sticks kept pointing the same way.";
}

// The path to winning, in words: match point first, since it is the loudest news.
function pathText(series, score) {
  const left = teams.map(function leftCB(team) { return winsLeft(series, score, team); });
  if (left[0] === 1 && left[1] === 1) return "Match point for both teams. The next round decides the match.";
  const onMatchPoint = teams.filter(function pointCB(team) { return winsLeft(series, score, team) === 1; });
  if (onMatchPoint.length) {
    return "Match point for " + teamName(onMatchPoint[0]) + ". One more win takes the match.";
  }
  return teamName("a") + " needs " + plural(left[0], "more win") + ". " + teamName("b") + " needs " + plural(left[1], "more win") + ".";
}

function Tally({ score, winner, winsNeeded }) {
  return (
    <div className="between-tally">
      {teams.map(function teamCB(team) {
        // Only the team that just won the round pops. The other score did not change.
        return (
          <div key={team} className={"between-team between-team-" + team}>
            <TeamChip team={team} />
            <ScoreCell team={team} score={score[team]} state={scoreState(score, team, winsNeeded)} pop={team === winner} />
          </div>
        );
      })}
    </div>
  );
}

function Next({ seconds, waitingForPlayers, roomError, replayDisabled, onReplay }) {
  return (
    <div className="between-next">
      {waitingForPlayers
        ? <StatusMessage kind="waiting">{waitingForPlayers}</StatusMessage>
        : !roomError && <p>Voting opens in <strong className="numbers" role="timer">{seconds}s</strong></p>}
      {roomError && <StatusMessage kind="error">{roomError}</StatusMessage>}
      <button className="button" type="button" onClick={onReplay} disabled={replayDisabled || Boolean(waitingForPlayers)}>
        Continue now
      </button>
    </div>
  );
}

// headingLevel lets a page that embeds the scorecard (the /components gallery) keep its heading order.
export function BetweenRoundsView({ result, series, roundNumber, seconds, waitingForPlayers, roomError, replayDisabled, onReplay, headingRef,
  headingLevel = 1 }) {
  const { winner } = result;
  const Heading = "h" + headingLevel;
  const score = series.score;
  return (
    <section className="between" aria-labelledby="results-title">
      <Heading id="results-title" className="between-title" tabIndex={-1} ref={headingRef}>{headline(winner, roundNumber)}</Heading>
      <p className="between-played">
        Round {roundNumber} played · first to {series.winsNeeded} wins (best of {series.bestOf})
      </p>
      <Tally score={score} winner={winner} winsNeeded={series.winsNeeded} />
      <RoundMarkers results={series.results} />
      <p>{lastRoundText(winner, score)}</p>
      <p className="between-path">{pathText(series, score)}</p>
      {result.highlight && <p className="between-highlight">{highlightText(result.highlight)}</p>}
      <Next seconds={seconds} waitingForPlayers={waitingForPlayers} roomError={roomError} replayDisabled={replayDisabled}
        onReplay={onReplay} />
    </section>
  );
}
