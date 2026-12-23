// Presenter: connects the keyboard and room board to the reactive round model.
import { observer } from "mobx-react-lite";
import { demoModel, keyGroups, roundActionKeyLabels, roundActionKeys } from "../model/DemoModel.js";
import { getRoundMode, listRoundModes, ORCHARD_SPRINT_CRATES } from "../model/roundModes.js";
import { promiseStatus } from "../model/resolvePromise.js";
import { DemoView } from "../views/demoView.jsx";
import { TvGameView } from "../views/tvGameView.jsx";
import { ResultsPresenter } from "./resultsPresenter.jsx";

// The vote's phases after the phones pick a mode, before the round starts.
const INTRO_PHASES = ["modeIntro", "countdown"];

const practiceModes = listRoundModes();
const pilotPracticeModes = listRoundModes({ includePilots: true }).map(function practiceModeCB(mode) {
  return { id: mode.id, label: mode.id === ORCHARD_SPRINT_CRATES ? mode.label + " (crates)" : mode.label };
});

export const DemoPresenter = observer(function DemoPresenter({ model, modeId, room = null, onChoosePracticeMode }) {
  // Once the vote picks a mode, the TV shows that mode's empty board and rules card until the round starts (#104),
  // also after a round, so the results make way for the next mode's card.
  const nextMode = INTRO_PHASES.includes(room?.liveMatch?.phase) ? getRoundMode(room.votedRound?.voteResult?.modeId) : null;
  const mode = nextMode ?? demoModel.mode ?? getRoundMode(modeId);
  // Round 1 of a new match: the finished match's score and round number stay off its intro.
  const newMatchIntro = Boolean(nextMode && demoModel.seriesForRoom(room.code)?.winner);
  const bestOf = (newMatchIntro ? room.votedRound.bestOf : null) ?? demoModel.matchSeries?.bestOf;
  const winsNeeded = newMatchIntro ? room.matchFormat?.winsNeeded : demoModel.matchSeries?.winsNeeded;
  // The round ID keys the next-mode reveal (#124), so a repeated phase update never replays it.
  const revealKey = nextMode ? room.liveMatch.activeRoundId : null;
  const round = nextMode ? null : demoModel.round;
  const weather = model.weatherPromiseState;
  function readWeatherACB() {
    return room ? model.chosenWeatherState.data : model.cityQuery.trim() ? model.weatherPromiseState.data : null;
  }
  const selectedWeather = readWeatherACB();
  const savedRound = room ? demoModel.savedRoundFor(room.code) : null;
  const interruptedRound = savedRound === demoModel.interruptedRoomRound ? savedRound : null;

  function startRoundACB() {
    if (room) demoModel.openMatchVote(room, readWeatherACB(), modeId);
    else demoModel.startRound(modeId, readWeatherACB(), null, readWeatherACB);
  }

  // The room board on the TV has its own layout (#137). The keyboard board keeps the demo page.
  const GameView = room ? TvGameView : DemoView;

  return (
    <GameView
      round={round}
      results={(demoModel.roundResult || demoModel.finishedMatchFor(room)) && !nextMode && <ResultsPresenter game={demoModel} room={room} keyGroups={keyGroups} />}
      snakes={nextMode ? [] : demoModel.boardSnakes}
      apples={nextMode ? [] : demoModel.boardApples}
      appleHold={nextMode ? null : demoModel.boardAppleHold}
      idleDropTicks={mode.idleDropTicks}
      checkpoints={nextMode ? [] : demoModel.boardCheckpoints}
      checkpointProgress={round?.progress}
      checkpointGoal={mode.checkpointGoal}
      box={nextMode ? null : demoModel.boardBox}
      modeId={mode.id}
      practiceModes={modeId === ORCHARD_SPRINT_CRATES ? pilotPracticeModes : practiceModes}
      onChoosePracticeMode={onChoosePracticeMode}
      rule={mode.rule}
      goal={mode.goal}
      modeActions={mode.actions}
      switcherooCue={nextMode ? null : demoModel.switcherooDisplay}
      actionSlots={nextMode ? null : demoModel.actionSnapshot}
      bestOf={bestOf}
      winsNeeded={winsNeeded}
      crate={mode.crate}
      pickups={round?.pickups}
      pickupGoal={mode.pickupGoal}
      luckyResult={demoModel.luckyResult}
      inputs={demoModel.teamInputs}
      events={newMatchIntro ? [] : demoModel.events}
      tickMs={mode.tickMs}
      soundOn={demoModel.soundOn}
      roundNumber={newMatchIntro ? 1 : demoModel.roundNumber}
      seconds={newMatchIntro ? mode.seconds : demoModel.seconds}
      playing={demoModel.playing}
      crashPaused={demoModel.crashPaused}
      canPause={demoModel.canPauseMatch}
      matchPaused={demoModel.matchPaused}
      pauseRequest={room?.pauseRequest}
      roundResumed={room?.roundResumed}
      keyGroups={keyGroups}
      actionKeys={roundActionKeys}
      actionKeyLabels={roundActionKeyLabels}
      roomCode={room?.code}
      teams={room?.teams}
      reconnecting={Boolean(room?.reconnectingHost)}
      roomError={room?.error}
      interrupted={Boolean(interruptedRound && demoModel.remoteRoom === room && !demoModel.round)}
      interruptedScore={newMatchIntro ? null : savedRound?.score ?? (room ? demoModel.regularScore : undefined)}
      canStart={room ? Boolean(room.canOpenVote) : true}
      voteStatus={room?.voteStatus}
      ballot={room?.voteDisplay}
      countdown={room?.roundCountdown}
      revealKey={revealKey}
      columns={mode.columns}
      rows={mode.rows}
      teamACancelled={demoModel.teamACancelled}
      teamBCancelled={demoModel.teamBCancelled}
      teamStopReasons={demoModel.teamStopReasons}
      weather={demoModel.weather}
      weatherCues={nextMode ? null : demoModel.boardWeatherCues}
      cityQuery={model.cityQuery}
      weatherStatus={model.cityQuery.trim() ? promiseStatus(weather) : "idle"}
      weatherPlace={selectedWeather?.city}
      weatherPlaceStatus={promiseStatus(model.placeSearchState)}
      weatherPlaces={model.weatherPlaces}
      weatherPlaceRequiresSelection={model.placeSearchState.data?.requiresSelection}
      selectedWeatherPlaceId={model.selectedWeatherPlaceId}
      onCityChange={model.setCityQuery}
      onSearch={model.findPlaces}
      onChoosePlace={model.choosePlace}
      onStart={startRoundACB}
      onPause={demoModel.pauseMatch}
      onResume={demoModel.resumeMatch}
      onKeyChange={demoModel.changeKey}
      onClearKeys={demoModel.clearKeys}
      onExit={demoModel.leaveDemo}
      onToggleSound={demoModel.toggleSound}
    />
  );
});
