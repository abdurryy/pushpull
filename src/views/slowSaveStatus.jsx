// View component: says that a save is still going, but only once it is slow enough to wonder about.
import { useEffect, useState } from "react";
import { StatusMessage } from "./statusMessage.jsx";

// Most saves finish faster than this, and a word that flashes past only distracts.
const SLOW_SAVE_MS = 800;

// Show it only while saving. The wait is UI-only state, so it stays in the View.
export function SlowSaveStatus() {
  const [slow, setSlow] = useState(false);

  useEffect(function waitACB() {
    const timer = setTimeout(function slowSaveACB() { setSlow(true); }, SLOW_SAVE_MS);
    return function stopWaitingACB() { clearTimeout(timer); };
  }, []);

  return slow && <StatusMessage>Saving…</StatusMessage>;
}
