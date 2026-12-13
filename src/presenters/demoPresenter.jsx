// Presenter: connects the keyboard and room board to the reactive round model.
import { observer } from "mobx-react-lite";
import { demoModel, keyGroups, roundActionKeys } from "../model/DemoModel.js";
import { getRoundMode } from "../model/roundModes.js";
import { promiseStatus } from "../model/resolvePromise.js";
import { DemoView } from "../views/demoView.jsx";
import { ResultsPresenter } from "./resultsPresenter.jsx";

export const DemoPresenter = observer(function DemoPresenter({ model, modeId, room = null }) {
  const mode = demoModel.mode ?? getRoundMode(modeId);
  // Before a round, the TV explains the mode the phones voted for, not the one just played (#104).
  const shownMode = (!demoModel.playing && getRoundMode(room?.votedRound?.voteResult?.modeId)) || mode;
  const weather = model.weatherPromiseState;
  function readWeatherACB() {
    return room ? model.chosenWeatherState.data : model.cityQuery.trim() ? model.weatherPromiseState.data : null;
  }
  const selectedWeather = readWeatherACB();
  const savedRound = room ? demoModel.savedRoundFor(room.code) : null;
  const interruptedRound = savedRound === demoModel.interruptedRoomRound ? savedRound : null;

  function startRoundACB() {
    if (room) room.openRoundVote(readWeatherACB(), modeId);
    else demoModel.startRound(modeId, readWeatherACB(), null, readWeatherACB);
  }

  return (
    <DemoView
      round={demoModel.round}
      results={demoModel.roundResult && <ResultsPresenter game={demoModel} room={room} keyGroups={keyGroups} />}
      snakes={demoModel.boardSnakes}
      apples={demoModel.boardApples}
      box={demoModel.round?.box}
      modeId={shownMode.id}
      rule={shownMode.rule}
      goal={shownMode.goal}
      modeActions={shownMode.actions}
      crate={mode.crate}
      pickups={demoModel.round?.pickups}
      pickupGoal={mode.pickupGoal}
      luckyResult={demoModel.luckyResult}
      inputs={demoModel.teamInputs}
      events={demoModel.events}
      tickMs={mode.tickMs}
      soundOn={demoModel.soundOn}
      roundNumber={demoModel.roundNumber}
      seconds={demoModel.seconds}
      playing={demoModel.playing}
      keyGroups={keyGroups}
      actionKeys={roundActionKeys}
      roomCode={room?.code}
      teams={room?.teams}
      reconnecting={Boolean(room?.reconnectingHost)}
      roomError={room?.error}
      interrupted={Boolean(interruptedRound && demoModel.remoteRoom === room && !demoModel.round)}
      interruptedScore={savedRound?.score ?? (room ? demoModel.regularScore : undefined)}
      canStart={room ? Boolean(room.canOpenVote) : true}
      voteStatus={room?.voteStatus}
      countdown={room?.roundCountdown}
      columns={mode.columns}
      rows={mode.rows}
      teamACancelled={demoModel.teamACancelled}
      teamBCancelled={demoModel.teamBCancelled}
      weather={demoModel.weather}
      cityQuery={model.cityQuery}
      weatherStatus={model.cityQuery.trim() ? promiseStatus(weather) : "idle"}
      weatherCity={selectedWeather?.city?.name}
      onCityChange={model.setCityQuery}
      onSearch={model.findWeather}
      onStart={startRoundACB}
      onKeyChange={demoModel.changeKey}
      onClearKeys={demoModel.clearKeys}
      onExit={demoModel.leaveDemo}
      onToggleSound={demoModel.toggleSound}
    />
  );
});
