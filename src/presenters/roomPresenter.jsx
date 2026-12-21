// Presenter: reads the room and passes the lobby actions to the host view.
import { observer } from "mobx-react-lite";
import { RoomView } from "../views/roomView.jsx";
import { DemoPresenter } from "./demoPresenter.jsx";
import { PracticePresenter } from "./practicePresenter.jsx";
import { demoModel } from "../model/DemoModel.js";

export const RoomPresenter = observer(function RoomPresenter({ app, room, board, modeId, modeUnavailable, practice, showPractice }) {
  const active = room.role === "host" && Boolean(room.room);

  if (board && active && !modeUnavailable) return <DemoPresenter model={app} modeId={modeId} room={room} />;
  if (active && (showPractice || room.practiceActive)) {
    return <PracticePresenter model={practice} room={room} direct={showPractice} />;
  }

  return (
    <RoomView
      gameUnavailable={board && app.authChecked && !active && !room.loading && !room.restoreFailed}
      practiceUnavailable={showPractice && app.authChecked && !active && !room.loading}
      modeUnavailable={modeUnavailable}
      authChecked={app.authChecked}
      userId={app.user?.uid}
      available={room.available}
      connected={room.connected}
      hostOnline={active && room.room.hostOnline === true}
      code={active ? room.code : null}
      teams={room.teams}
      ready={active && room.canStart}
      canPractice={Boolean(practice?.readyTeams.length)}
      practicePending={room.practicePending}
      onPractice={practice?.open}
      clearingSteering={room.hostRecovery === "clearing"}
      voteStatus={active ? room.voteStatus : null}
      ballot={active ? room.voteDisplay : null}
      interrupted={active && demoModel.interruptedRoomRound?.code === room.code}
      loading={room.loading}
      restoringCode={room.restoringCode}
      restoreFailed={room.restoreFailed}
      error={room.error}
      onCreate={room.createRoom}
      onRetryRestore={room.retryRestore}
      onCloseRoom={room.departRoom}
      lobbyEvents={room.lobbyEvents}
      soundOn={demoModel.soundOn}
      onToggleSound={demoModel.toggleSound}
    />
  );
});
