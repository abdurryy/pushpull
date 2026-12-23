// View component: the TV's event pill. It shows the newest team event for a few seconds, one at a time (#616).
// Which event has been on screen long enough is UI-only state, so it stays in this View.
import { useEffect, useState } from "react";
import { LuckyBoxIcon } from "./luckyBoxNotice.jsx";
import { eventMessage } from "./roundEventCopy.js";
import "./eventPill.css";

const SHOW_MS = 3500;

function newestEvent(events, actions) {
  return events.findLast(function hasMessageCB(event) { return eventMessage(event, actions); });
}

export function EventPill({ events, actions }) {
  const newest = newestEvent(events, actions);
  const newestId = newest?.id ?? 0;
  // Events that are already there when the pill appears are old news, like in SoundCues.
  const [clearedId, setClearedId] = useState(newestId);

  useEffect(function clearLaterACB() {
    const timer = setTimeout(function clearACB() { setClearedId(newestId); }, SHOW_MS);
    return function stopACB() { clearTimeout(timer); };
  }, [newestId]);

  // Event ids only go up, so a cleared event never comes back.
  const message = newestId > clearedId ? eventMessage(newest, actions) : null;
  // The TV plays a sound for each event, so a screen reader doesn't also read out every pill.
  return (
    <div role="status" aria-live="off" aria-label="Latest event">
      {message && (
        <p key={newestId} className="event-pill">
          {message.icon
            ? <span className={"icon event-pill-icon event-pill-icon-" + newest.team} translate="no" aria-hidden="true">{message.icon}</span>
            : <LuckyBoxIcon outcome={newest.outcome} icon={newest.icon} team={newest.team} />}
          <span>{message.text}</span>
        </p>
      )}
    </div>
  );
}
