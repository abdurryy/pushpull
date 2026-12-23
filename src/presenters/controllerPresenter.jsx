// Presenter: connects the phone controller to preview or room input actions.
import { observer } from "mobx-react-lite";
import { controllerModel } from "../model/ControllerModel.js";
import { ControllerView } from "../views/controllerView.jsx";
import { scoreProps } from "./scoreProps.js";

export const ControllerPresenter = observer(function ControllerPresenter({ app, room, controller = controllerModel }) {
  const hasTeam = room?.role === "player" && (room.side === "a" || room.side === "b");
  // The round that just ended is already in the player's own games, so its points come from there (#680).
  const endedRoundId = hasTeam && room.liveMatch?.phase === "results" ? room.liveMatch.activeRoundId : null;
  const endedRound = app.recentMatches.find(function hasEndedCB({ id }) { return id === endedRoundId; });
  return (
    <ControllerView
      direction={controller.stick}
      heldActions={{ ...controller.heldActions }}
      switcherooCue={hasTeam ? room.phoneSwitcherooCue : null}
      actionPanel={hasTeam ? room.phoneActions : null}
      actionFeedback={hasTeam ? room.actionFeedback : undefined}
      actionDenial={hasTeam ? room.actionDenial : null}
      leftHanded={app.profile?.leftHanded}
      steeringStyle={app.profile?.steeringStyle}
      vibration={app.profile?.vibration}
      roomCode={room?.code}
      authChecked={app.authChecked}
      seatRestore={room?.seatRestore}
      seatRestoreCode={room?.seatRestoreCode}
      onRestoreSeat={room?.restoreSeat}
      closedRoomCode={room?.closedRoomCode}
      removedRoomCode={room?.removedRoomCode}
      team={hasTeam ? room.side : null}
      live={Boolean(room)}
      unavailable={Boolean(room && !room.joined)}
      offline={room?.joined && !room.connected}
      reconnecting={room?.joined && (!room.connected || !room.inputReady)}
      hostAway={room?.joined && room.room?.hostOnline !== true}
      error={room?.joined ? room.error : null}
      seatingOpen={room?.teamSelectionOpen}
      openSeats={room?.openTeamSeats}
      roster={room?.teams}
      matchFormat={room?.joined ? room.matchFormat : null}
      practicing={hasTeam && room.practiceActive}
      changingSide={room?.pendingSide}
      leaving={room?.loading}
      onPickSide={room?.pickSide}
      onLeave={room?.departRoom}
      ballot={hasTeam ? room.playerBallot : null}
      voterId={hasTeam ? room.user?.uid : null}
      onVote={hasTeam ? room.castVote : undefined}
      voteStatus={hasTeam ? room.voteStatus : null}
      rematchStatus={hasTeam ? room.phoneRematchStatus : null}
      rematch={hasTeam ? room.playerRematch : null}
      matchScore={hasTeam ? room.matchScore : null}
      onChooseRematch={hasTeam ? room.chooseRematch : undefined}
      countdown={hasTeam ? room.roundCountdown : null}
      roundPaused={hasTeam && room.roundInputPaused}
      matchPaused={hasTeam && room.roundPaused}
      roundResumed={hasTeam && room.roundResumed}
      inputRoundId={hasTeam ? room.steeringRoundId : null}
      nextMode={hasTeam ? room.nextMode : null}
      betweenRounds={hasTeam ? room.phoneBetweenRounds : null}
      onReady={hasTeam ? room.setReady : undefined}
      endedRound={endedRound}
      score={scoreProps(app)}
      playingMode={hasTeam && room.liveMatch?.phase === "playing" ? room.winningModeLabel : null}
      onStick={controller.setStick}
      onHoldDirection={controller.holdDirection}
      onReleaseDirection={controller.releaseDirection}
      onAction={controller.setActionHeld}
      onClearActions={controller.clearActions}
      onClear={controller.clearInput}
    />
  );
});
