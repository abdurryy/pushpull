// Presenter for the TV lobby: reads the app and room models, passes props to the view, and turns each view event into one model method.
import { observer } from "mobx-react-lite";
import { demoModel } from "../model/DemoModel.js";
import { promiseStatus } from "../model/resolvePromise.js";
import { AccountSignIn } from "../views/accountSignIn.jsx";
import { LobbyView } from "../views/lobbyView.jsx";
import { MatchSettingsView } from "../views/matchSettingsView.jsx";
import { LoginPresenter } from "./loginPresenter.jsx";
import { PracticePresenter } from "./practicePresenter.jsx";

export const LobbyPresenter = observer(function LobbyPresenter(props) {
  const roomModel = props.roomModel;
  // A typed city's weather, or the weather where the host is: the model decides which one counts.
  const weatherState = props.model.chosenWeatherState;
  // Only show a room this screen hosts. A room joined as a player belongs to the phone screens.
  const hosting = roomModel.role === "host";
  // Best of 1, 3, 5 or 7 for this room, and whether a started match has locked it.
  const matchSettings = demoModel.matchSettingsFor(roomModel.code);
  const preset = demoModel.presetFor(roomModel.code);
  const playlist = demoModel.playlistSettingsFor(roomModel.code);

  function createRoomACB() {
    roomModel.createRoom();
  }

  function cityChangedACB(text) {
    props.model.setCityQuery(text);
  }

  function searchWeatherACB() {
    props.model.findPlaces();
  }

  function chooseBestOfACB(bestOf) {
    demoModel.setMatchLength(bestOf, roomModel.code);
  }

  function choosePresetACB(id) {
    demoModel.applyPreset(id, roomModel.code);
  }

  function chooseFormatACB(format) {
    demoModel.chooseMatchFormat(roomModel.code, format);
  }

  function togglePlaylistModeACB(id) {
    demoModel.toggleMatchPlaylistMode(roomModel.code, id);
  }

  function startRoundACB() {
    demoModel.openMatchVote(roomModel, weatherState.data);
  }

  if (hosting && roomModel.practiceActive) return <PracticePresenter model={props.practice} room={roomModel} />;

  // The sign-in control is the login presenter's, like on the home screen, so the lobby never calls the auth service.
  // Firebase signs in with a popup, so the host stays on /tv and the auth listener updates the model here.
  return (
    <LobbyView
      authChecked={props.model.authChecked}
      signedIn={Boolean(props.model.user)}
      roomsAvailable={roomModel.available}
      connected={roomModel.connected}
      code={hosting ? roomModel.code : null}
      hasRoom={hosting && Boolean(roomModel.room)}
      creating={roomModel.loading}
      restoringCode={roomModel.restoringCode}
      restoreFailed={roomModel.restoreFailed}
      closing={hosting && roomModel.loading}
      roomError={roomModel.error}
      teams={roomModel.teams}
      startBlockedReason={roomModel.startBlockedReason}
      canPractice={Boolean(props.practice.readyTeams.length)}
      practicePending={roomModel.practicePending}
      onPractice={props.practice.open}
      roundStarting={roomModel.roundStarting}
      voteStatus={roomModel.voteStatus}
      ballot={hosting ? roomModel.voteDisplay : null}
      removingId={roomModel.removingUid}
      city={props.model.cityQuery}
      weatherSource={props.model.weatherSource}
      weatherStatus={promiseStatus(weatherState)}
      weatherResult={weatherState.data}
      weatherPlaceStatus={promiseStatus(props.model.placeSearchState)}
      weatherPlaces={props.model.weatherPlaces}
      weatherPlaceRequiresSelection={props.model.placeSearchState.data?.requiresSelection}
      selectedWeatherPlaceId={props.model.selectedWeatherPlaceId}
      signIn={<LoginPresenter model={props.model} view={AccountSignIn} />}
      matchStarted={matchSettings.locked}
      matchSettings={<MatchSettingsView options={matchSettings.options} bestOf={matchSettings.bestOf}
        winsNeeded={matchSettings.winsNeeded} locked={matchSettings.locked}
        starting={roomModel.roundStarting} presets={demoModel.presetOptions}
        preset={preset} onChoosePreset={choosePresetACB} onChooseBestOf={chooseBestOfACB}
        playlist={playlist} onChooseFormat={chooseFormatACB} onTogglePlaylistMode={togglePlaylistModeACB} />}
      onCreateRoom={createRoomACB}
      onRetryRestore={roomModel.retryRestore}
      onCloseRoom={roomModel.departRoom}
      onRemoveGuest={roomModel.removeGuest}
      onCityChange={cityChangedACB}
      onSearchWeather={searchWeatherACB}
      onChoosePlace={props.model.choosePlace}
      onRetryLocalWeather={props.model.findLocalWeather}
      onStartRound={startRoundACB}
      lobbyEvents={roomModel.lobbyEvents}
      soundOn={demoModel.soundOn}
      onToggleSound={demoModel.toggleSound}
    />
  );
});
