// Presenter for the profile: connects its account controls to the shared login presenter.
import { observer } from "mobx-react-lite";
import { LoginPresenter } from "./loginPresenter.jsx";
import { ProfileView } from "../views/profileView.jsx";

export const ProfilePresenter = observer(function ProfilePresenter({ model }) {
  const viewProps = {
    displayName: model.profile?.displayName,
    avatar: model.profile?.avatar,
    profileLoadStatus: model.profileLoadStatus,
    profileSaveStatus: model.profileSaveStatus,
    onSaveName: model.setDisplayName,
    onRetryProfile: model.retryProfile,
  };
  return <LoginPresenter model={model} view={ProfileView} viewProps={viewProps} />;
});
