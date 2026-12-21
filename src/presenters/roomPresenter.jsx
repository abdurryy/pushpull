// Presenter: connects the TV board to the host room and shows recovery while the room reopens.
import { observer } from "mobx-react-lite";
import { RoomView } from "../views/roomView.jsx";
import { DemoPresenter } from "./demoPresenter.jsx";

export const RoomPresenter = observer(function RoomPresenter({ app, room, modeId, modeUnavailable }) {
  const active = room.role === "host" && Boolean(room.room);
  if (active && !modeUnavailable) return <DemoPresenter model={app} modeId={modeId} room={room} />;

  return (
    <RoomView
      modeUnavailable={modeUnavailable}
      loading={!app.authChecked || room.loading}
      restoringCode={room.restoringCode}
      error={room.error}
      onRetry={room.restoreFailed ? room.retryRestore : undefined}
    />
  );
});
