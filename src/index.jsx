// Bootstrapping: make the model reactive with MobX and mount the root component.
import { createRoot } from "react-dom/client";
import { makeAutoObservable } from "mobx";
import { model } from "./model/PushPullModel.js";
import { ReactRoot, keepOldHashLinksWorking } from "./reactRoot.jsx";
import { connectAuthToModel } from "./persistence/firebaseAuth.js";
import { database } from "./persistence/firebaseConfig.js";
import { connectLeaderboardToModel, connectMatchHistoryToModel, connectProfileToModel } from "./persistence/firebaseModel.js";
import { makeRoomSync } from "./persistence/roomSync.js";
import { makeRoomModel } from "./model/RoomModel.js";
import { makeControllerModel } from "./model/ControllerModel.js";
import { makePracticeModel } from "./model/PracticeModel.js";
import { makeTestSuiteModel } from "./model/TestSuiteModel.js";
import { connectMatchHistory } from "./model/matchHistory.js";
import { connectNotificationTimer } from "./model/notificationTimer.js";
import { connectRematchVote, connectRoomProgress } from "./model/DemoModel.js";
import "./styles/buttons.css";

// An old /#/tv link becomes /tv before the router starts, so it lands on the right screen.
keepOldHashLinksWorking();

// makeAutoObservable turns the model's data into observables and its methods into MobX actions.
// autoBind keeps `this` pointing at the model even when a method is passed around as a callback.
const reactiveModel = makeAutoObservable(model, {}, { autoBind: true });

// The model learns about sign-ins and sign-outs only through this listener (onAuthStateChanged).
const disposeAuth = connectAuthToModel(reactiveModel);
const disposeProfile = connectProfileToModel(reactiveModel, database);
const disposeHistorySync = connectMatchHistoryToModel(reactiveModel, database);
const disposeLeaderboard = connectLeaderboardToModel(reactiveModel, database);
const disposeNotifications = connectNotificationTimer(reactiveModel);

const roomSync = makeRoomSync(database);
const { model: roomModel, dispose: disposeRoom } = makeRoomModel(roomSync, reactiveModel);
const disposeRoomProgress = connectRoomProgress(roomModel, undefined, () => reactiveModel.chosenWeatherState.data);
const disposeRematchVote = connectRematchVote(roomModel);
const disposeMatchHistory = connectMatchHistory(roomModel, reactiveModel);
const { model: practiceModel, dispose: disposePractice } = makePracticeModel(roomModel);
const { model: testSuiteModel, dispose: disposeTestSuite } = makeTestSuiteModel(roomSync, reactiveModel);
if (import.meta.hot) import.meta.hot.dispose(function disposeACB() {
  disposeAuth?.();
  disposeProfile();
  disposeHistorySync();
  disposeLeaderboard();
  disposeNotifications();
  disposePractice();
  disposeRoomProgress();
  disposeRematchVote();
  disposeMatchHistory();
  disposeRoom();
  disposeTestSuite();
});

// Home has no icons, so their font would only load with the next screen, and React holds a screen change until the new
// screen's fonts are here. This way the font is ready before the first change.
function noIconFontACB() {}
document.fonts.load("500 1em 'Material Symbols Rounded'").catch(noIconFontACB);

const roomController = makeControllerModel(roomModel);
createRoot(document.getElementById("root")).render(
  <ReactRoot model={reactiveModel} roomModel={roomModel} roomController={roomController}
    practiceModel={practiceModel} testSuiteModel={testSuiteModel} />,
);

// Handy for debugging in the browser console: type `myModel` to see the application state.
window.myModel = reactiveModel;
window.roomModel = roomModel;
