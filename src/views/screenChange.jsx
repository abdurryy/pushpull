// View component: changes from one screen to the next, so what you just looked at becomes part of the new screen
// (design.md, Between screens). The browser's own view transitions draw it.
import { useDeferredValue, ViewTransition } from "react";
import "./screenChange.css";

// Shows one screen at a time. The model changes at once, but React only animates changes that may wait, so the old
// screen is drawn once more until React is ready to show the new one. An instant screen (a pause, an error) never waits.
export function ScreenChange({ name, instant = false, children }) {
  const shownName = useDeferredValue(name);
  const shownChildren = useDeferredValue(children);
  const wasInstant = useDeferredValue(instant);
  const showsOld = shownName !== name && !instant && !wasInstant;
  return (
    <ViewTransition key={showsOld ? shownName : name} default="none" exit="screen-rest">
      <div className="screen-change">{showsOld ? shownChildren : children}</div>
    </ViewTransition>
  );
}

// A part that stays: it moves to the part with the same name on the next screen. Only one part on a page can have a
// name. kind says how its content changes.
export function Stays({ name, kind = "picture", children }) {
  return <ViewTransition name={name} default="none" share={"screen-part screen-" + kind}>{children}</ViewTransition>;
}
