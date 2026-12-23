// View component: changes from one screen to the next, so what you just looked at becomes part of the new screen
// (design.md, Between screens). The browser's own view transitions draw it.
import { createContext, useContext, useDeferredValue, useLayoutEffect, useState, ViewTransition } from "react";
import "./screenChange.css";

// The gallery shows many screens at once, and only one part on a page can have a name. There the names are off, and also
// on the pages outside the match, where nothing moves.
export const NoScreenNames = createContext(false);

// React lets the next change wait until the running one is over. Here the running one jumps to its end instead. React
// reports an error for a change that is stopped before it has begun, so this waits for the start.
export function endRunningChange() {
  const running = document.activeViewTransition;
  function jumpToEndACB() { running.skipTransition(); }
  function neverBeganACB() {}
  running?.ready.then(jumpToEndACB, neverBeganACB);
}

// An outside page is still up when its successor is drawn for the first time.
function followsOutsidePage() { return Boolean(document.querySelector(".screen-outside")); }

// Shows one screen at a time. The model changes at once, but React only animates changes that may wait, so the old
// screen is drawn once more until React is ready to show the new one. An instant screen (a pause, an error) never waits.
// outside is for a page outside the match, such as the profile: to and from it, the whole page only fades.
export function ScreenChange({ name, instant = false, outside = false, children }) {
  const shownName = useDeferredValue(name);
  const shownChildren = useDeferredValue(children);
  const wasInstant = useDeferredValue(instant);
  const showsOld = shownName !== name && !instant && !wasInstant;
  const screen = showsOld ? shownName : name;

  useLayoutEffect(function makeWayACB() {
    if (showsOld || instant) endRunningChange();
  }, [showsOld, instant, name]);

  // React saves the effects of a new screen until the animation is over, and without them MobX can't tell the screen
  // that something changed. One more render makes React run them now, so the first letter or tap shows at once.
  const [, setListeningScreen] = useState(null);
  useLayoutEffect(function listenAtOnceACB() { setListeningScreen(screen); }, [screen]);

  const [firstScreen] = useState(name);
  const [followsOutside] = useState(followsOutsidePage);
  let look = "screen-change";
  if (followsOutside && screen === firstScreen) look += " screen-under";
  if (outside) look += " screen-outside";

  return (
    <ViewTransition key={screen} default="none" exit={outside ? "screen-outside" : "screen-rest"}>
      <div className={look}>{showsOld ? shownChildren : children}</div>
    </ViewTransition>
  );
}

// "fit-left" gives "screen-fit screen-fit-left", so the CSS can share the rules of "fit".
function kindClasses(kind) {
  return "screen-" + kind.split("-")[0] + " screen-" + kind;
}

// A part that stays: it moves to the part with the same name on the next screen. kind says how its content changes
// (screenChange.css), and the new screen's kind counts.
export function Stays({ name, kind = "picture", children }) {
  const namesOff = useContext(NoScreenNames);
  if (namesOff) return children;
  return <ViewTransition name={name} default="none" share={"screen-part " + kindClasses(kind)}>{children}</ViewTransition>;
}

// The look of a button or a card that turns into another one: its box changes shape and colour, and its words fade by
// themselves, so they never stretch. It goes inside the button, because the browser gives no taps to a part that moves.
export function StaysFace({ name, kind, className, wordsKind = "words", children }) {
  return (
    <Stays name={name} kind={kind}>
      <span className={className}>
        <Stays name={name + "-words"} kind={wordsKind}><span className={className + "-words"}>{children}</span></Stays>
      </span>
    </Stays>
  );
}
