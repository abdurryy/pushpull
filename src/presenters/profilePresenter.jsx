// Presenter for the profile: passes the settings, stats and recent games, and shares the account controls with the login presenter.
import { observer } from "mobx-react-lite";
import { LoginPresenter } from "./loginPresenter.jsx";
import { ProfileView } from "../views/profileView.jsx";

export const ProfilePresenter = observer(function ProfilePresenter({ model }) {
  const viewProps = {
    displayName: model.profile?.displayName,
    avatar: model.profile?.avatar,
    leftHanded: model.profile?.leftHanded,
    vibration: model.profile?.vibration,
    steeringStyle: model.profile?.steeringStyle,
    profileLoadStatus: model.profileLoadStatus,
    profileSaveStatus: model.profileSaveStatus,
    stats: model.matchStats,
    recentGames: model.recentMatches,
    historyStatus: model.matchHistoryStatus,
    onSaveName: model.setDisplayName,
    onChangeHandedness: model.setLeftHanded,
    onChangeVibration: model.setVibration,
    onChangeSteeringStyle: model.setSteeringStyle,
    onRetryProfile: model.retryProfile,
    onRetryHistory: model.retryMatchHistory,
  };
  return <LoginPresenter model={model} view={ProfileView} viewProps={viewProps} />;
});
