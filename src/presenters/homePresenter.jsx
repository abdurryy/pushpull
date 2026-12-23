// Presenter for the start screen: passes on the player's name, snake and the game modes, and shares the account controls
// with the login presenter.
import { observer } from "mobx-react-lite";
import { modeCatalogue } from "../model/roundModes.js";
import { LoginPresenter } from "./loginPresenter.jsx";
import { HomeView } from "../views/homeView.jsx";

export const HomePresenter = observer(function HomePresenter({ model }) {
  const viewProps = { displayName: model.profile?.displayName, snake: model.ownSnake, modes: modeCatalogue() };
  return <LoginPresenter model={model} view={HomeView} viewProps={viewProps} />;
});
