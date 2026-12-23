// Presenter for the component gallery (/components). The view shows sample props; the model supplies the
// board size, the game speed, where a team ability hits or misses, and each mode's rules card,
// so the view never works out game positions or copies rules text itself.
import { actionEvent, missEvent } from "../model/actionEvents.js";
import { COLUMNS, ROWS, TICK_MS } from "../model/doubleSnakeRules.js";
import { listRoundModes } from "../model/roundModes.js";
import { GalleryView } from "../views/galleryView.jsx";

// The gallery's groups, in page order (#144): one per kind of screen, so a PR can be checked group by group.
const GALLERY_GROUPS = [
  { id: "tv", title: "TV", note: "Scoreboards, round results and the room code, at TV text size." },
  { id: "phone", title: "Phone", note: "Buttons, status lines, the notification pill, team seats and the room code field." },
  { id: "board", title: "Board", note: "The game board with effects, weather, actions and mode objectives." },
  { id: "transitions", title: "Transitions", note: "Mode intros, the next-mode reveal and the mode art." },
  { id: "sound", title: "Sound", note: "Music, effects and every mode action cue." },
];

export function GalleryPresenter({ model }) {
  return (
    <GalleryView groups={GALLERY_GROUPS} columns={COLUMNS} rows={ROWS} tickMs={TICK_MS} actionEvent={actionEvent} missEvent={missEvent}
      modes={listRoundModes()} onShowNotification={model.showNotification} />
  );
}
