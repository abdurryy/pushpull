// Presenter for the component gallery (/components). The view shows sample props; the model supplies the
// board size, the game speed and where a team action happens, so the view never works out game positions itself.
import { actionEvent } from "../model/actionEvents.js";
import { COLUMNS, ROWS, TICK_MS } from "../model/doubleSnakeRules.js";
import { GalleryView } from "../views/galleryView.jsx";

export function GalleryPresenter() {
  return <GalleryView columns={COLUMNS} rows={ROWS} tickMs={TICK_MS} actionEvent={actionEvent} />;
}
