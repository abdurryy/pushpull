// Presenter: connects the TV results and trivia controls to the shared round model.
import { observer } from "mobx-react-lite";
import { promiseStatus } from "../model/resolvePromise.js";
import { ANSWER_DIRECTIONS } from "../model/triviaTieBreak.js";
import { ResultsView } from "../views/resultsView.jsx";

export const ResultsPresenter = observer(function ResultsPresenter({ game, room, keyGroups }) {
  const trivia = game.triviaPromiseState;
  const summary = game.matchSummary;

  function retryACB() { game.retryTieBreak(); }
  function acceptTieACB() { game.acceptTie(); }

  return (
    <ResultsView
      result={game.roundResult}
      pendingTie={game.pendingTie}
      matchWinner={game.matchSeries?.winner}
      series={game.matchSeries}
      summary={summary}
      teams={room?.teams}
      readyPlayerIds={room?.readyPlayerIds}
      readyWait={room?.readyWait}
      roundNumber={game.roundNumber}
      nextWeather={game.nextRoundWeather}
      seconds={game.resultSeconds}
      roomCode={room?.code}
      waitingForPlayers={room?.voteStatus || room?.startBlockedReason}
      roomError={room?.error}
      replayDisabled={Boolean(room && !(summary ? room.canRematch : room.canOpenVote))}
      countdown={summary ? room?.roundCountdown : null}
      soundOn={game.soundOn}
      triviaStatus={promiseStatus(trivia)}
      triviaQuestion={trivia.data}
      triviaError={trivia.error?.code}
      retryIn={game.triviaRetrySeconds}
      triviaRematch={game.triviaRematch}
      cursors={game.triviaCursors}
      cancelled={game.triviaCancelled}
      directions={ANSWER_DIRECTIONS}
      triviaInputs={room && game.pendingTie ? game.teamInputs : undefined}
      keyGroups={keyGroups}
      onKeyChange={game.changeKey}
      onClearKeys={game.clearKeys}
      onRetry={retryACB}
      onAcceptTie={game.canAcceptTie ? acceptTieACB : undefined}
      onReplay={summary ? game.rematch : game.playNextRound}
      onToggleSound={game.toggleSound}
    />
  );
});
