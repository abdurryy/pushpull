// Presenter: connects the phone join view to the room model.
import { observer } from "mobx-react-lite";
import { JoinView } from "../views/joinView.jsx";

export const JoinPresenter = observer(function JoinPresenter({ app, room }) {
  return (
    <JoinView
      authChecked={app.authChecked}
      user={app.user}
      displayName={app.profile?.displayName}
      snake={app.ownSnake}
      ownRank={app.ownRank}
      profileStatus={app.profileLoadStatus}
      saveStatus={app.profileSaveStatus}
      available={room.available}
      connected={room.connected}
      codeInput={room.codeInput}
      closedRoomCode={room.closedRoomCode}
      removedRoomCode={room.removedRoomCode}
      loading={room.loading || room.joined}
      error={room.error}
      onCodeChange={room.setCodeInput}
      onJoin={room.joinRoom}
      onRetryProfile={app.retryProfile}
    />
  );
});
