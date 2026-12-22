// Model side effect: hides the notification pill again after it has been on screen long enough to read.
import { reaction } from "mobx";

export const NOTIFICATION_READ_MS = 3000;
// How long the pill gets to fade out before it is removed. Same as --duration in tokens.css.
export const NOTIFICATION_LEAVE_MS = 180;

export function connectNotificationTimer(model) {
  let timer;

  function removeACB() { model.clearNotification(); }

  function leaveACB() {
    model.startNotificationExit();
    timer = setTimeout(removeACB, NOTIFICATION_LEAVE_MS);
  }

  const stopWatching = reaction(
    function notificationACB() { return model.notification; },
    function restartTimerACB(notification) {
      // Every message is a new object, so a newer one always stops the older one's timer.
      clearTimeout(timer);
      if (notification) timer = setTimeout(leaveACB, NOTIFICATION_READ_MS);
    },
  );

  return function disposeACB() {
    stopWatching();
    clearTimeout(timer);
  };
}
