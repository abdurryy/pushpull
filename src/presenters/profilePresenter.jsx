// Presenter for the profile: passes on the leaderboard, the player's place, games and controller settings, and shares the account controls with the login presenter.
import { observer } from "mobx-react-lite";
import { SCORE_PARTS } from "../model/playerScore.js";
import { snakeFromText } from "../model/snakeParts.js";
import { ProfileView } from "../views/profileView.jsx";
import { LoginPresenter } from "./loginPresenter.jsx";

export const ProfilePresenter = observer(function ProfilePresenter({ model, fromJoin }) {
  // A saved snake is a short text, and the views draw it from its parts.
  function toRowCB(player) {
    return { ...player, snake: snakeFromText(player.snake), title: model.titles[player.id] };
  }

  const viewProps = {
    fromJoin,
    profile: {
      displayName: model.profile?.displayName,
      snake: snakeFromText(model.profile?.snake),
      loadStatus: model.profileLoadStatus,
      saveStatus: model.profileSaveStatus,
    },
    settings: {
      leftHanded: model.profile?.leftHanded,
      vibration: model.profile?.vibration,
      steeringStyle: model.profile?.steeringStyle,
    },
    games: { status: model.matchHistoryStatus, stats: model.matchStats, recent: model.recentMatches },
    leaderboard: { status: model.leaderboardStatus, rows: model.leaderboard.map(toRowCB), ownRank: model.ownRank },
    score: { parts: SCORE_PARTS, average: model.ownPoints?.total ?? null },
    onRetryLeaderboard: model.retryLeaderboard,
    onChangeSnake: model.openSnakeMaker,
    onChangeHandedness: model.setLeftHanded,
    onChangeVibration: model.setVibration,
    onChangeSteeringStyle: model.setSteeringStyle,
    onRetryProfile: model.retryProfile,
    onRetryHistory: model.retryMatchHistory,
  };
  return <LoginPresenter model={model} view={ProfileView} viewProps={viewProps} />;
});
