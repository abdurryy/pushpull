// View component: a small pill in the bottom-left corner that confirms something just happened.
import "./notificationView.css";

export function NotificationView({ text, leaving }) {
  // The live region is always on the page, so screen readers notice when a message is put into it.
  return (
    <div className="notification-region" role="status">
      {text && (
        <p className={"notification" + (leaving ? " notification-leaving" : "")}>
          <span className="icon" translate="no" aria-hidden="true">check_circle</span>
          <span>{text}</span>
        </p>
      )}
    </div>
  );
}
