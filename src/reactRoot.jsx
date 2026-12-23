// Root component: navigation. Maps each route to its presenter. Plain paths (/tv) work because Firebase Hosting serves index.html for every route.
import { useEffect } from "react";
import { createBrowserRouter, Navigate, Outlet, replace, RouterProvider, useLocation, useSearchParams } from "react-router-dom";
import { reaction } from "mobx";
import { observer } from "mobx-react-lite";
import { HomePresenter } from "./presenters/homePresenter.jsx";
import { LobbyPresenter } from "./presenters/lobbyPresenter.jsx";
import { ModePickerPresenter } from "./presenters/modePickerPresenter.jsx";
import { LoginPresenter } from "./presenters/loginPresenter.jsx";
import { JoinPresenter } from "./presenters/joinPresenter.jsx";
import { RoomPresenter } from "./presenters/roomPresenter.jsx";
import { DemoPresenter } from "./presenters/demoPresenter.jsx";
import { ControllerPresenter } from "./presenters/controllerPresenter.jsx";
import { GalleryPresenter } from "./presenters/galleryPresenter.jsx";
import { ProfilePresenter } from "./presenters/profilePresenter.jsx";
import { SnakeMakerPresenter } from "./presenters/snakeMakerPresenter.jsx";
import { NotificationPresenter } from "./presenters/notificationPresenter.jsx";
import { NotFoundView } from "./views/notFoundView.jsx";
import { endRunningChange, NoScreenNames, ScreenChange } from "./views/screenChange.jsx";
import { TestSuitePresenter } from "./presenters/testSuitePresenter.jsx";
import { DOUBLE_SNAKE, getRoundMode } from "./model/roundModes.js";
import { demoModel } from "./model/DemoModel.js";
import { promiseStatus } from "./model/resolvePromise.js";

// "#/play/join?code=K7M4" becomes "https://pushpull.live/play/join?code=K7M4". An old invite carried its room
// code inside the fragment, so the query comes along to the new address.
// Our own origin always goes in front: a fragment like "#/.//example.com" reads as a path here but as another
// site's address on its own, and that would send the visitor away from Push/Pull.
function hashAsUrl() {
  const target = new URL(window.location.hash.slice(1), window.location.origin);
  if (target.origin !== window.location.origin) return window.location.origin + "/";
  return window.location.origin + target.pathname + target.search;
}

// Links we shared before put the route in the fragment (/#/tv). Old bookmarks and invites keep working because
// we turn them into a path (/tv). index.jsx calls this before the router reads the address.
export function keepOldHashLinksWorking() {
  if (window.location.hash.startsWith("#/")) {
    window.history.replaceState(null, "", hashAsUrl());
  }
  // An old link can also be opened while the app is already running. That only changes the fragment,
  // which this router ignores, so load the address instead.
  window.addEventListener("hashchange", function hashChangedACB() {
    if (window.location.hash.startsWith("#/")) window.location.replace(hashAsUrl());
  });
}

// A save can finish just after the player has moved on to a round. The pill must never cover the stick or the board.
const PLAY_SCREENS = ["/play/controller", "/play/room-controller", "/tv/game"];

// Wraps every route: the screen itself, with the notification pill on top.
function AppLayout({ model }) {
  const { pathname } = useLocation();
  return (
    <>
      <Outlet />
      {!PLAY_SCREENS.includes(pathname) && <NotificationPresenter model={model} />}
    </>
  );
}

// Signing in happens on the join address: when Firebase reports the user, the join form takes over (#638).
const JoinRoute = observer(function JoinRoute({ app, room }) {
  // Right after signing in, the sign-in screen stays until the profile is here, so it changes straight to the next one.
  const profileComing = app.profileLoadStatus === "loading" && app.profileRetry === 0
    && promiseStatus(app.authPromiseState) !== "idle";

  let screen = { name: "code", content: <JoinPresenter app={app} room={room} /> };
  // The code from an invite link stays in the room model while the player makes a snake (#679).
  if (app.needsSnake) screen = { name: "snake", content: <SnakeMakerPresenter model={app} /> };
  if (app.authChecked && (!app.user || profileComing)) {
    screen = { name: "sign-in", content: <LoginPresenter model={app} roomCode={room.codeInput} /> };
  }

  // The form stays up while the address changes, so it can turn into the two teams.
  return (
    <>
      {room.joined && <Navigate to="/play/room-controller" replace />}
      <ScreenChange name={screen.name}>{screen.content}</ScreenChange>
    </>
  );
});

// The snake maker opens on top of the profile, and a player without a snake makes one first (#679). Someone who
// is already in a room is never stopped. Leaving the page closes the maker.
const ProfileRoute = observer(function ProfileRoute({ app, room }) {
  // The join screen says where its link comes from, so the way back leads there.
  const { state } = useLocation();
  useEffect(function closeOnLeaveACB() { return app.closeSnakeMaker; }, [app]);
  if (app.snakeMakerOpen || (app.needsSnake && !room.joined)) return <SnakeMakerPresenter model={app} />;
  return <ProfilePresenter model={app} fromJoin={state?.from === "join"} />;
});

// The keyboard board plays Double Snake, or another mode named in the URL: /demo?mode=orchard-sprint (#83).
function DemoRoute({ model }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get("mode");
  const modeId = getRoundMode(mode) ? mode : DOUBLE_SNAKE;

  function choosePracticeModeACB(id) {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("mode", id);
    setSearchParams(nextParams);
  }

  return <DemoPresenter key={modeId} model={model} modeId={modeId} onChoosePracticeMode={choosePracticeModeACB} />;
}

function RoomGameRoute({ app, room }) {
  const [searchParams] = useSearchParams();
  const mode = searchParams.get("mode");
  const modeUnavailable = !getRoundMode(mode);
  return <RoomPresenter key="board" app={app} room={room} modeId={mode} modeUnavailable={modeUnavailable} />;
}

// Browse modes, the profile and keyboard practice are outside the match, so nothing on them moves to another screen.
function OutsidePage({ children }) {
  return (
    <ScreenChange name="outside" outside>
      <NoScreenNames value>{children}</NoScreenNames>
    </ScreenChange>
  );
}

function makeRouter({ model, roomModel, roomController, practiceModel, testSuiteModel }) {
  function loadJoinCodeACB({ request }) {
    const code = new URL(request.url).searchParams.get("code");
    roomModel.openJoinForm(code);
    // Someone who is already in the room goes straight to the controller.
    return roomModel.joined ? replace("/play/room-controller") : null;
  }

  function loadControllerACB() {
    roomModel.requestSeatRestore();
    return null;
  }

  // Opening the TV lobby looks up the host's local weather, so a round can use it before anyone types a city (#229).
  function loadLobbyACB() {
    model.findLocalWeather();
    return null;
  }

  const join = <JoinRoute app={model} room={roomModel} />;
  const lobby = <LobbyPresenter model={model} roomModel={roomModel} practice={practiceModel} />;
  const liveController = <ControllerPresenter key="live" app={model} room={roomModel} controller={roomController} />;

  const redirectScreen = <></>;
  const routes = [
    { path: "/", element: <HomePresenter model={model} /> },
    { path: "/profile", element: <OutsidePage><ProfileRoute app={model} room={roomModel} /></OutsidePage> },
    { path: "/demo", element: <OutsidePage><DemoRoute model={model} /></OutsidePage> },
    { path: "/room", loader: () => replace("/tv"), element: redirectScreen, hydrateFallbackElement: redirectScreen },
    // The host signs in on the lobby's own card (#632), so the old host sign-in addresses open the lobby.
    { path: "/room/login", loader: () => replace("/tv"), element: redirectScreen, hydrateFallbackElement: redirectScreen },
    { path: "/tv/login", loader: () => replace("/tv"), element: redirectScreen, hydrateFallbackElement: redirectScreen },
    { path: "/room/game", loader: ({ request }) => replace("/tv/game" + new URL(request.url).search),
      element: redirectScreen, hydrateFallbackElement: redirectScreen },
    { path: "/tv/game", element: <RoomGameRoute app={model} room={roomModel} /> },
    { path: "/room/practice", loader: () => replace("/tv"), element: redirectScreen, hydrateFallbackElement: redirectScreen },
    // The shared screen: the lobby, where phones join a room and the host checks the weather.
    { path: "/tv", loader: loadLobbyACB, element: lobby, hydrateFallbackElement: lobby },
    // The TV mode picker: the host compares every mode's still and rule before the players vote (#136).
    { path: "/tv/modes", element: <OutsidePage><ModePickerPresenter model={model} room={roomModel} /></OutsidePage> },
    // The phone flow: Join a room (with sign-in first for a signed-out player) -> Controller.
    { path: "/play/login", loader: ({ request }) => replace("/play/join" + new URL(request.url).search),
      element: redirectScreen, hydrateFallbackElement: redirectScreen },
    { path: "/play/join", loader: loadJoinCodeACB, element: join, hydrateFallbackElement: join },
    { path: "/play/controller", element: <ControllerPresenter app={model} /> },
    { path: "/play/room-controller", loader: loadControllerACB, element: liveController, hydrateFallbackElement: liveController },
    // Dev page: every shared component in every state.
    { path: "/components", element: <GalleryPresenter model={model} /> },
    { path: "/test-suite", element: <TestSuitePresenter app={model} testSuite={testSuiteModel} /> },
    { path: "*", element: <NotFoundView /> },
  ];
  const router = createBrowserRouter([{ element: <AppLayout model={model} />, children: routes }]);

  // A message belongs to the screen where it appeared, so it doesn't follow the player to the next one.
  // A screen change that still runs doesn't follow either.
  let lastPath = router.state.location.pathname;
  const stopClearing = router.subscribe(function navigatedACB({ location }) {
    if (location.pathname !== lastPath) {
      model.clearNotification();
      endRunningChange();
    }
    lastPath = location.pathname;
  });

  const boardUrl = "/tv/game?mode=" + DOUBLE_SNAKE;
  // The host screens a round or room test may take over. The mode picker counts, so a vote that ends while the
  // host browses modes still starts the board (#136).
  const hostScreens = ["/tv", "/tv/modes", "/tv/game"];
  function readHostWeatherACB() { return model.chosenWeatherState.data; }

  const stopRoundLaunch = reaction(
    function readyRoundACB() {
      const match = roomModel.liveMatch;
      if (!roomModel.actionHostEpoch || (!roomModel.countdownInputPaused && match?.phase !== "playing")) return null;
      return [match.activeRoundId, match.phase];
    },
    async function showRoundBoardACB(round) {
      if (!round) return;
      const [id, phase] = round;
      const path = router.state.location.pathname;
      const requestId = roomModel.requestId;
      const modeId = roomModel.votedRound.voteResult.modeId;
      if (phase === "playing" && !roomModel.canClaimVotedRound(id, modeId)) return;
      if (!hostScreens.includes(path) || !getRoundMode(modeId)) {
        if (phase === "playing") roomModel.finishVotedRound(id);
        return;
      }
      const saved = roomModel.voteForecast;
      const weather = saved?.id === id ? saved.forecast : readHostWeatherACB();
      const url = "/tv/game?mode=" + encodeURIComponent(modeId);
      if (path + router.state.location.search !== url) await router.navigate(url);
      // Another notification can launch the round while navigation is still in flight.
      if (phase === "countdown" || roomModel.requestId !== requestId || !roomModel.canClaimVotedRound(id, modeId)) return;
      if (router.state.location.pathname === "/tv/game"
        && demoModel.startRound(modeId, weather, roomModel, readHostWeatherACB, id)) return;
      roomModel.finishVotedRound(id);
    },
    {
      equals(previous, next) {
        return previous?.[0] === next?.[0] && previous?.[1] === next?.[1];
      },
    },
  );

  const stopTestLaunch = reaction(
    function readyTestACB() {
      return roomModel.canStart && roomModel.activeTest?.phase === "ready" ? roomModel.activeTest.id : null;
    },
    async function showTestBoardACB(id) {
      const path = router.state.location.pathname;
      if (!id || !hostScreens.includes(path)) return;
      if (path + router.state.location.search !== boardUrl) await router.navigate(boardUrl);
      if (router.state.location.pathname === "/tv/game") demoModel.startRoomTest(roomModel, id);
    },
  );
  // The match is over: "New teams" won the vote or the host pressed Back to lobby (#640).
  const stopLobbyReturn = reaction(
    function hostPhaseACB() { return roomModel.role === "host" ? roomModel.liveMatch?.phase : null; },
    function showLobbyACB(phase, previousPhase) {
      if (previousPhase === "results" && phase === "lobby" && router.state.location.pathname === "/tv/game") router.navigate("/tv");
    },
  );
  if (import.meta.hot) import.meta.hot.dispose(function stopNavigationACB() {
    stopLobbyReturn();
    stopRoundLaunch();
    stopTestLaunch();
    stopClearing();
  });
  return router;
}

export function ReactRoot(props) {
  return <RouterProvider router={makeRouter(props)} />;
}
