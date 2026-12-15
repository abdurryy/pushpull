// Presenter for the profile: connects its account controls to the shared login presenter.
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
    onSaveName: model.setDisplayName,
    onChangeHandedness: model.setLeftHanded,
    onChangeVibration: model.setVibration,
    onChangeSteeringStyle: model.setSteeringStyle,
    onRetryProfile: model.retryProfile,
  };
  return <LoginPresenter model={model} view={ProfileView} viewProps={viewProps} />;
});
