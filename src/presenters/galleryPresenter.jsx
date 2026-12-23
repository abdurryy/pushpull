// Presenter for the component gallery (/components). The view shows sample props; the model supplies the
// board size, the game speed, where a team ability hits or misses, and each mode's rules card,
// so the view never works out game positions or copies rules text itself.
import { actionEvent, missEvent } from "../model/actionEvents.js";
import { COLUMNS, ROWS, TICK_MS } from "../model/doubleSnakeRules.js";
import { listRoundModes } from "../model/roundModes.js";
import { SNAKE_COLORS, SNAKE_PARTS, SNAKE_PATTERNS, snakeFromText } from "../model/snakeParts.js";
import { GalleryView } from "../views/galleryView.jsx";

// The gallery's groups, in page order (#144): one per kind of screen, so a PR can be checked group by group.
const GALLERY_GROUPS = [
  { id: "tv", title: "TV", note: "Scoreboards, round results and the room code, at TV text size." },
  { id: "phone", title: "Phone", note: "The players' own snakes, buttons, status lines, the notification pill, team seats and the room code field." },
  { id: "board", title: "Board", note: "The game board with effects, weather, actions and mode objectives." },
  { id: "transitions", title: "Transitions", note: "Mode intros, the next-mode reveal and the mode art." },
  { id: "sound", title: "Sound", note: "Music, effects and every mode action cue." },
];

// Finished snakes, as they are saved. They look like the ten players in the design (#679).
const SAMPLE_SNAKES = [
  ["Ada", "propeller.red.stripes,normal.ink,tongue.red,spots.red,bowtie.yellow.dots"],
  ["Noor", "crown.yellow.plain,shades.ink,smile.ink,plain,chain.yellow"],
  ["Max", "cowboy.brown.plain,patch.ink,moustache.ink,stripes.white,none"],
  ["Maximiliana", "party.pink.stripes,wink.ink,grin.white,plain,blush.pink"],
  ["Bo", "chef.white.plain,glasses.red,moustache.brown,plain,none"],
  ["Sam", "beanie.green.stripes,sleepy.ink,grumpy.ink,scales.ink,none"],
  ["Elias", "duck.yellow.plain,cross.ink,oh.ink,zigzag.green,none"],
  ["Tove", "viking.brown.plain,cyclops.ink,fangs.white,checks.white,none"],
  ["Kim", "mushroom.red.dots,hearts.red,gum.pink,plain,headphones.purple"],
  ["Jonas", "wizard.purple.stars,angry.ink,beard.white,plain,none"],
].map(function readSampleCB([name, text]) { return { name, snake: snakeFromText(text) }; });
const OWN_SNAKES = { parts: SNAKE_PARTS, colors: SNAKE_COLORS, patterns: SNAKE_PATTERNS, samples: SAMPLE_SNAKES };

export function GalleryPresenter({ model }) {
  return (
    <GalleryView groups={GALLERY_GROUPS} columns={COLUMNS} rows={ROWS} tickMs={TICK_MS} actionEvent={actionEvent} missEvent={missEvent}
      modes={listRoundModes()} ownSnakes={OWN_SNAKES} onShowNotification={model.showNotification} />
  );
}
