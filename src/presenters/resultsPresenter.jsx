// Presenter: connects the TV results and trivia controls to the shared round model.
import { observer } from "mobx-react-lite";
import { promiseStatus } from "../model/resolvePromise.js";
import { ANSWER_DIRECTIONS } from "../model/triviaTieBreak.js";
import { ResultsView } from "../views/resultsView.jsx";

export const ResultsPresenter = observer(function ResultsPresenter({ game, room, keyGroups }) {
  const trivia = game.triviaPromiseState;
  const summary = game.finishedMatchFor(room);
  // The next vote has opened, or the match has ended and the lobby is next.
  const phase = room?.liveMatch?.phase ?? "lobby";
  const roomMovedOn = room && !room.reconnectingHost && (room.voteDisplay || phase === "lobby");

  function retryACB() { game.retryTieBreak(); }
  function acceptTieACB() { game.acceptTie(); }
  function replayACB() { game.playNextRound(); }
  function retryRematchACB() { game.startVotedChoice(room); }

  return (
    <ResultsView
      leaving={Boolean(roomMovedOn || (!game.roundResult && !summary))}
      result={game.roundResult}
      pendingTie={game.pendingTie}
      snakeLengths={game.snakeLengths}
      modeId={game.modeId}
      series={game.matchSeries}
      summary={summary}
      teams={room?.teams}
      readyPlayerIds={room?.readyPlayerIds}
      readyWait={room?.readyWait}
      hosted={Boolean(room)}
      roundNumber={game.roundNumber}
      seconds={game.resultSeconds}
      showsRoundWinner={game.showsRoundWinner}
      roomCode={room?.code}
      waitingForPlayers={room?.voteStatus || room?.startBlockedReason}
      roomError={room?.error}
      replayDisabled={Boolean(room && !room.canOpenVote)}
      rematchVote={room?.rematchDisplay}
      rematchWait={room?.rematchWait}
      rematchBlockedReason={room?.rematchBlockedReason}
      rematchStarting={room?.rematchStarting}
      endingMatch={room?.endingMatch}
      canEndMatch={room?.canEndMatch}
      soundOn={game.soundOn}
      triviaStatus={promiseStatus(trivia)}
      triviaQuestion={trivia.data}
      triviaError={trivia.error?.code}
      retryIn={game.triviaRetrySeconds}
      triviaRematch={game.triviaRematch}
      cursors={game.triviaCursors}
      directions={ANSWER_DIRECTIONS}
      triviaInputs={game.pendingTie ? game.teamInputs : undefined}
      keyGroups={keyGroups}
      onKeyChange={game.changeKey}
      onClearKeys={game.clearKeys}
      onRetry={retryACB}
      onAcceptTie={game.canAcceptTie ? acceptTieACB : undefined}
      onReplay={replayACB}
      onRetryRematch={retryRematchACB}
      onBackToLobby={room?.endMatch}
      onToggleSound={game.toggleSound}
    />
  );
});
