// View: the TV scorecard between two rounds of a best-of match (#123).
import { StatusMessage } from "./statusMessage.jsx";
import { ScoreCell } from "./scoreCell.jsx";
import { TeamChip } from "./teamChip.jsx";
import "./betweenRoundsView.css";

function teamName(team) { return "Team " + team.toUpperCase(); }

function headline(winner, roundNumber) {
  if (winner) return teamName(winner) + " wins round " + roundNumber;
  return "Round " + roundNumber + " is a draw";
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
        <span className="icon" translate="no" aria-hidden="true">emoji_events</span>
        First to {winsNeeded} wins
      </p>
      <RaceCard team="b" wins={score.b} winsNeeded={winsNeeded} pop={winner === "b"} />
    </div>
  );
}

// Who is ready for the next round, as on their phones: green with ✓ when ready, beige with … when not.
// The keyboard demo has no room and no phones, so it shows no ready row.
function ReadyRow({ teams, readyPlayerIds }) {
  if (!teams || !readyPlayerIds) return null;
  const players = [...teams.a, ...teams.b];
  if (!players.length) return null;
  function isReadyCB(player) { return readyPlayerIds.includes(player.id); }
  const readyCount = players.filter(isReadyCB).length;
  return (
    <div className="between-ready">
      <p><strong className="numbers">{readyCount} of {players.length}</strong> players ready</p>
      <ul className="between-seats" aria-label="Players">
        {players.map(function seatCB(player) {
          const ready = isReadyCB(player);
          return (
            <li key={player.id} className={"between-seat" + (ready ? " between-seat-ready" : "")}>
              <span aria-hidden="true">{ready ? "✓" : "…"}</span>
              <span className="between-seat-name">{player.name}</span>
              <span className="visually-hidden">{ready ? "ready" : "not ready yet"}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Next({ seconds, hosted, waitingForPlayers, roomError, replayDisabled, onReplay }) {
  return (
    <div className="between-next">
      {waitingForPlayers
        ? <StatusMessage kind="waiting">{waitingForPlayers}</StatusMessage>
        : hosted && !roomError
          ? <StatusMessage kind="waiting">Opening the next vote…</StatusMessage>
          : !roomError && <p>Next round in <strong className="numbers" role="timer">{seconds}s</strong></p>}
      {roomError && <StatusMessage kind="error">{roomError}</StatusMessage>}
      {(!hosted || roomError) && (
        <button className="button" type="button" onClick={onReplay} disabled={replayDisabled || Boolean(waitingForPlayers)}>
          {hosted ? "Try again" : "Continue now"}
        </button>
      )}
    </div>
  );
}

// headingLevel lets a page that embeds the scorecard (the /components gallery) keep its heading order.
export function BetweenRoundsView({ result, series, roundNumber, teams, readyPlayerIds, hosted, seconds, waitingForPlayers, roomError,
  replayDisabled, onReplay, headingRef, headingLevel = 1 }) {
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
      <div className="between-bottom">
        <Next seconds={seconds} hosted={hosted} waitingForPlayers={waitingForPlayers} roomError={roomError} replayDisabled={replayDisabled}
          onReplay={onReplay} />
        <ReadyRow teams={teams} readyPlayerIds={readyPlayerIds} />
      </div>
    </section>
  );
}
