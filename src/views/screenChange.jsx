// View component: changes from one screen to the next, so what you just looked at becomes part of the new screen
// (design.md, Between screens). The browser's own view transitions draw it.
import { createContext, useContext, useDeferredValue, useLayoutEffect, useState, ViewTransition } from "react";
import "./screenChange.css";

// The gallery shows many screens at once, and only one part on a page can have a name. There the names are off.
export const NoScreenNames = createContext(false);

// Shows one screen at a time. The model changes at once, but React only animates changes that may wait, so the old
// screen is drawn once more until React is ready to show the new one. An instant screen (a pause, an error) never waits.
export function ScreenChange({ name, instant = false, children }) {
  const shownName = useDeferredValue(name);
  const shownChildren = useDeferredValue(children);
  const wasInstant = useDeferredValue(instant);
  const showsOld = shownName !== name && !instant && !wasInstant;
  const screen = showsOld ? shownName : name;

  // React saves the effects of a new screen until the animation is over, and without them MobX can't tell the screen
  // that something changed. One more render makes React run them now, so the first letter or tap shows at once.
  const [, setListeningScreen] = useState(null);
  useLayoutEffect(function listenAtOnceACB() { setListeningScreen(screen); }, [screen]);

  return (
    <ViewTransition key={screen} default="none" exit="screen-rest">
      <div className="screen-change">{showsOld ? shownChildren : children}</div>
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
