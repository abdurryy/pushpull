// View: the TV screen between two rounds of a best-of match, drawn as a snake race to the trophy (#123, #633).
import { Link } from "react-router-dom";
import { ScoreCell } from "./scoreCell.jsx";
import { Stays } from "./screenChange.jsx";
import { SeriesRace } from "./seriesRace.jsx";
import { SoundToggle } from "./soundToggle.jsx";
import { TeamChip } from "./teamChip.jsx";
import "./betweenRoundsView.css";

function teamName(team) { return "Team " + team.toUpperCase(); }

function headline(winner, roundNumber) {
  if (winner) return teamName(winner) + " wins round " + roundNumber;
  return "Round " + roundNumber + " is a draw";
}

// The one sentence under the heading: how close the match is to its end. The first matching line wins.
function raceSentence(winner, score, winsNeeded) {
  const needA = winsNeeded - score.a;
  const needB = winsNeeded - score.b;
  if (needA === 1 && needB === 1) return "The next win takes the match.";
  if (winner && winsNeeded - score[winner] === 1) return "One more win takes the match.";
  if (needA === 1) return "Team A needs one more win.";
  if (needB === 1) return "Team B needs one more win.";
  if (winner) return winsNeeded - score[winner] + " more wins take the match.";
  return "Nobody gets a win this round.";
}

// What the TV is waiting for. The vote opens by itself once every phone has pressed Ready, so there is no
// button, except Try again when the vote couldn't open. A missing player or a lost connection says so
// instead of the count. The count only changes when someone presses Ready, so screen readers hear each change once.
function Status({ players, readyPlayerIds, readyWait, waitingForPlayers, roomError, replayDisabled, onReplay }) {
  if (roomError) {
    return (
      <div className="between-status between-status-error">
        <p className="between-status-text between-error" role="alert">
          <span className="icon" translate="no" aria-hidden="true">error</span>
          {roomError}
        </p>
        <button className="button" type="button" onClick={onReplay} disabled={replayDisabled}>Try again</button>
      </div>
    );
  }
  if (waitingForPlayers && waitingForPlayers !== readyWait?.text) {
    return <p className="between-status between-status-text" role="status">{waitingForPlayers}</p>;
  }
  if (!players.length) return null;
  const readyCount = players.filter(function isReadyCB(player) { return readyPlayerIds.includes(player.id); }).length;
  return (
    <div className="between-status" role="status">
      <p className="between-ready-count"><span className="numbers">{readyCount} of {players.length}</span> ready</p>
      {readyWait && <p className="between-ready-names">{readyWait.text}</p>}
    </div>
  );
}

// One chip per player, as on their phones: green with a check when ready, beige with … when not.
function Players({ team, players, readyPlayerIds }) {
  return (
    <ul className="between-seats" aria-label={teamName(team) + " players"}>
      {players.map(function seatCB(player) {
        const ready = readyPlayerIds.includes(player.id);
        return (
          <li key={player.id} className={"between-seat" + (ready ? " between-seat-ready" : "")}>
            {ready ? <span className="icon" translate="no" aria-hidden="true">check</span> : <span aria-hidden="true">…</span>}
            <span className="between-seat-name">{player.name}</span>
            <span className="visually-hidden">{ready ? "ready" : "not ready yet"}</span>
          </li>
        );
      })}
    </ul>
  );
}

// One team's end of the bottom row, from the outside in: its wins, its name and its players.
// Team B's markup runs the other way, so both read from the screen's edge towards the middle.
// It has two names: it comes from the team's score on the last screen and becomes the team's names in the vote.
function TeamSide({ team, wins, pop, players, readyPlayerIds }) {
  const parts = [
    <span key="wins" className="between-wins"><ScoreCell team={team} score={wins} pop={pop} /></span>,
    <TeamChip key="chip" team={team} />,
    players && <Players key="players" team={team} players={players} readyPlayerIds={readyPlayerIds} />,
  ];
  return (
    <Stays name={"team-" + team}>
      <div className="between-end">
        <Stays name={"score-" + team} kind={team === "a" ? "fit-left" : "fit-right"}>
          <div className={"between-side between-side-" + team}>{team === "a" ? parts : parts.reverse()}</div>
        </Stays>
      </div>
    </Stays>
  );
}

// headingLevel lets a page that embeds the screen (the /components gallery) keep its heading order.
export function BetweenRoundsView({ result, series, roundNumber, teams, readyPlayerIds = [], readyWait, waitingForPlayers, roomError,
  replayDisabled, onReplay, inRoom, correctAnswer, soundOn, onToggleSound, headingRef, headingLevel = 1 }) {
  const { winner } = result;
  const players = teams ? [...teams.a, ...teams.b] : [];
  const Heading = "h" + headingLevel;
  const { score, winsNeeded } = series;
  return (
    <section className="between" aria-labelledby="results-title">
      <div className="between-tools">
        <Stays name="back" kind="fit"><Link to={inRoom ? "/tv" : "/"}>{inRoom ? "Back to lobby" : "Back to home"}</Link></Stays>
        <SoundToggle muted={!soundOn} onToggle={onToggleSound} />
      </div>
      <div className="between-top">
        <div className="between-heading">
          <Stays name="title" kind="text">
            <Heading id="results-title" className="between-title" tabIndex={-1} ref={headingRef}>{headline(winner, roundNumber)}</Heading>
          </Stays>
          <p className="between-sentence">{raceSentence(winner, score, winsNeeded)}</p>
          {winner && correctAnswer && (
            <p className="between-trivia" role="status">{teamName(winner)} answered correctly. The answer was {correctAnswer}.</p>
          )}
        </div>
        <Status players={players} readyPlayerIds={readyPlayerIds} readyWait={readyWait} waitingForPlayers={waitingForPlayers}
          roomError={roomError} replayDisabled={replayDisabled} onReplay={onReplay} />
      </div>
      <Stays name="main"><SeriesRace score={score} winsNeeded={winsNeeded} winner={winner} /></Stays>
      <div className="between-bottom">
        {/* Only the team that just won the round pops. The other score did not change. */}
        <TeamSide team="a" wins={score.a} pop={winner === "a"} players={teams?.a} readyPlayerIds={readyPlayerIds} />
        <p className="between-goal">First to {winsNeeded} {winsNeeded === 1 ? "win" : "wins"}</p>
        <TeamSide team="b" wins={score.b} pop={winner === "b"} players={teams?.b} readyPlayerIds={readyPlayerIds} />
      </div>
    </section>
  );
}
