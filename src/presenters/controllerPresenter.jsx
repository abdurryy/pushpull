// Presenter: connects the phone controller to preview or room input actions.
import { observer } from "mobx-react-lite";
import { controllerModel } from "../model/ControllerModel.js";
import { ControllerView } from "../views/controllerView.jsx";

export const ControllerPresenter = observer(function ControllerPresenter({ app, room, controller = controllerModel }) {
  const hasTeam = room?.role === "player" && (room.side === "a" || room.side === "b");
  return (
    <ControllerView
      direction={controller.stick}
      heldActions={{ ...controller.heldActions }}
      switcherooCue={hasTeam ? room.phoneSwitcherooCue : null}
      actionPanel={hasTeam ? room.phoneActions : null}
      actionFeedback={hasTeam ? room.actionFeedback : undefined}
      actionDenial={hasTeam ? room.actionDenial : null}
      leftHanded={app.profile?.leftHanded}
      vibration={app.profile?.vibration}
      roomCode={room?.code}
      closedRoomCode={room?.closedRoomCode}
      removedRoomCode={room?.removedRoomCode}
      team={hasTeam ? room.side : null}
      unavailable={Boolean(room && !hasTeam)}
      reconnecting={hasTeam && (!room.connected || !room.inputReady)}
      hostAway={hasTeam && room.room?.hostOnline !== true}
      error={hasTeam ? room.error : null}
      ballot={hasTeam ? room.playerBallot : null}
      onVote={hasTeam ? room.castVote : undefined}
      voteStatus={hasTeam ? room.voteStatus : null}
      rematchStatus={hasTeam ? room.phoneRematchStatus : null}
      countdown={hasTeam ? room.roundCountdown : null}
      roundPaused={hasTeam && room.roundInputPaused}
      inputRoundId={hasTeam ? room.steeringRoundId : null}
      betweenRounds={hasTeam ? room.phoneBetweenRounds : null}
      onReady={hasTeam ? room.setReady : undefined}
      playingMode={hasTeam && room.liveMatch?.phase === "playing" ? room.winningModeLabel : null}
      onStick={controller.setStick}
      onAction={controller.setActionHeld}
      onClearActions={controller.clearActions}
      onClear={controller.clearInput}
    />
  );
});
