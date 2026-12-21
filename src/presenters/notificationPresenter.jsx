// Presenter for the notification pill: shows the model's latest one-off message on top of any screen.
import { observer } from "mobx-react-lite";
import { NotificationView } from "../views/notificationView.jsx";

export const NotificationPresenter = observer(function NotificationPresenter({ model }) {
  return <NotificationView text={model.notification?.text} leaving={model.notification?.leaving} />;
});
