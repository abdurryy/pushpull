// Presenter for the start screen: passes on the player's name and snake, and shares the account controls with the login presenter.
import { observer } from "mobx-react-lite";
import { LoginPresenter } from "./loginPresenter.jsx";
import { HomeView } from "../views/homeView.jsx";

export const HomePresenter = observer(function HomePresenter({ model }) {
  const viewProps = { displayName: model.profile?.displayName, snake: model.ownSnake };
  return <LoginPresenter model={model} view={HomeView} viewProps={viewProps} />;
});
