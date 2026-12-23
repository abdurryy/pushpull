// Presenter for the profile: groups the account, controller settings and recent games, and shares the account controls with the login presenter.
import { observer } from "mobx-react-lite";
import { LoginPresenter } from "./loginPresenter.jsx";
import { ProfileView } from "../views/profileView.jsx";

export const ProfilePresenter = observer(function ProfilePresenter({ model }) {
  const [lastGame, ...earlierGames] = model.recentMatches;
  const viewProps = {
    profile: {
      displayName: model.profile?.displayName,
      avatar: model.profile?.avatar,
      loadStatus: model.profileLoadStatus,
      saveStatus: model.profileSaveStatus,
    },
    settings: {
      leftHanded: model.profile?.leftHanded,
      vibration: model.profile?.vibration,
      steeringStyle: model.profile?.steeringStyle,
    },
    games: { status: model.matchHistoryStatus, stats: model.matchStats, lastGame, earlierGames },
    leaderboard: { status: model.leaderboardStatus, rows: model.leaderboard },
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
