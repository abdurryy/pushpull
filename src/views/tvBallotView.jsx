// View: the shared vote and its winning mode before the round starts.
import { ModeIntro } from "./modeIntro.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { VoteOptions } from "./voteOptions.jsx";
import "./tvBallotView.css";

export function TvBallotView({ ballot, error, children }) {
  const { winner, winnerMode, counting } = ballot;
  const status = winner ? winner + " won the vote." : counting ? "Counting votes…" : "Voting for a game mode…";
  return (
    <main className="tv-ballot" aria-labelledby="tv-ballot-title">
      {children}
      <h1 id="tv-ballot-title" aria-live="polite">{status}</h1>
      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      <VoteOptions {...ballot} showModePreviews={!winner && !counting} />
      {winnerMode && <ModeIntro goal={winnerMode.goal} rule={winnerMode.rule} actions={winnerMode.actions} />}
    </main>
  );
}
