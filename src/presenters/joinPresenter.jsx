// Presenter: connects the phone join view to the room model.
import { observer } from "mobx-react-lite";
import { snakeFromText } from "../model/snakeParts.js";
import { JoinView } from "../views/joinView.jsx";

export const JoinPresenter = observer(function JoinPresenter({ app, room }) {
  return (
    <JoinView
      authChecked={app.authChecked}
      user={app.user}
      displayName={app.profile?.displayName}
      snake={snakeFromText(app.profile?.snake)}
      ownRank={app.ownRank}
      profileStatus={app.profileLoadStatus}
      saveStatus={app.profileSaveStatus}
      available={room.available}
      connected={room.connected}
      codeInput={room.codeInput}
      closedRoomCode={room.closedRoomCode}
      removedRoomCode={room.removedRoomCode}
      loading={room.loading}
      error={room.error}
      onCodeChange={room.setCodeInput}
      onJoin={room.joinRoom}
      onRetryProfile={app.retryProfile}
    />
  );
});
