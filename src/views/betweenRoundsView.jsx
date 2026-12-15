// View: the TV scorecard between two rounds of a best-of match (#123).
import { StatusMessage } from "./statusMessage.jsx";
import { RoundMarkers, ScoreCell } from "./scoreCell.jsx";
import { TeamChip } from "./teamChip.jsx";
import "./betweenRoundsView.css";

function teamName(team) { return "Team " + team.toUpperCase(); }

function headline(winner, roundNumber) {
  if (winner) return teamName(winner) + " wins round " + roundNumber;
  return "Round " + roundNumber + " is a draw";
}

function highlightText({ kind, teams }) {
  const name = teams.length === 2 ? "Both teams" : teamName(teams[0]);
  return kind === "lateTug"
    ? name + " pulled apart in the last three seconds."
    : name + " found a rhythm. Both sticks kept pointing the same way.";
}

// How far a team is from the match, in words next to its circles: "3 to win" before its first win,
// then "2 more to win" and "1 more to win" (match point), as in the tested prototype (#307).
function raceText(wins, winsNeeded) {
  if (wins === 0) return winsNeeded + " to win";
  return winsNeeded - wins + " more to win";
}

// One circle per round the team needs, filled for each round won. Screen readers get the count in words,
// since the circles are only a picture of it.
function RaceCircles({ team, wins, winsNeeded }) {
  const circles = [];
  for (let index = 0; index < winsNeeded; index++) {
    circles.push(<span key={index} className={"between-circle" + (index < wins ? " between-circle-won" : "")} />);
  }
  return (
    <span className={"between-circles between-circles-" + team} role="img"
      aria-label={teamName(team) + " has won " + wins + " of " + winsNeeded + " rounds needed"}>
      {circles}
    </span>
  );
}

function RaceCard({ team, wins, winsNeeded, pop }) {
  const matchPoint = winsNeeded - wins === 1;
  return (
    <div className={"between-team between-team-" + team}>
      <div className="between-team-top">
        <TeamChip team={team} />
        <ScoreCell team={team} score={wins} pop={pop} />
      </div>
      <div className="between-team-race">
        <RaceCircles team={team} wins={wins} winsNeeded={winsNeeded} />
        <span className={"between-race-text" + (matchPoint ? " between-race-text-point" : "")}>{raceText(wins, winsNeeded)}</span>
      </div>
    </div>
  );
}

// The race to the match win: each team's card, with the goal between them.
function Race({ score, winner, winsNeeded }) {
  return (
    <div className="between-race">
      {/* Only the team that just won the round pops. The other score did not change. */}
      <RaceCard team="a" wins={score.a} winsNeeded={winsNeeded} pop={winner === "a"} />
      <p className="between-goal">
        <span className="icon" aria-hidden="true">emoji_events</span>
        First to {winsNeeded} wins
      </p>
      <RaceCard team="b" wins={score.b} winsNeeded={winsNeeded} pop={winner === "b"} />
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
        Round {roundNumber} played · best of {series.bestOf}
      </p>
      <Race score={score} winner={winner} winsNeeded={series.winsNeeded} />
      <RoundMarkers results={series.results} />
      {result.highlight && <p className="between-highlight">{highlightText(result.highlight)}</p>}
      <Next seconds={seconds} waitingForPlayers={waitingForPlayers} roomError={roomError} replayDisabled={replayDisabled}
        onReplay={onReplay} />
    </section>
  );
}
