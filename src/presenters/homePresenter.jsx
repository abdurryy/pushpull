// Presenter for the start screen: passes on the player's name and snake, and shares the account controls with the login presenter.
import { observer } from "mobx-react-lite";
import { snakeFromText } from "../model/snakeParts.js";
import { LoginPresenter } from "./loginPresenter.jsx";
import { HomeView } from "../views/homeView.jsx";

export const HomePresenter = observer(function HomePresenter({ model }) {
  const viewProps = { displayName: model.profile?.displayName, snake: snakeFromText(model.profile?.snake) };
  return <LoginPresenter model={model} view={HomeView} viewProps={viewProps} />;
});
