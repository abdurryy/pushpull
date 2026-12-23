// Model: the parts a player's own snake is made of, and the short text a snake is saved as (#679).

export const SNAKE_SLOTS = ["hat", "eyes", "mouth", "skin", "extra"];
export const SNAKE_COLORS = ["red", "pink", "yellow", "green", "purple", "brown", "ink", "white"];
export const SNAKE_PATTERNS = ["plain", "stripes", "dots", "stars"];

// Every choice, with the colour and pattern it starts in. The first one in each list is the plain one.
// A part without a color has nothing to colour, and a part without a pattern can't have one.
export const SNAKE_PARTS = {
  hat: [
    { id: "none", name: "No hat" },
    { id: "party", name: "Party hat", color: "green", pattern: "dots" },
    { id: "cowboy", name: "Cowboy", color: "brown", pattern: "plain" },
    { id: "crown", name: "Crown", color: "yellow", pattern: "plain" },
    { id: "wizard", name: "Wizard", color: "purple", pattern: "stars" },
    { id: "propeller", name: "Propeller", color: "red", pattern: "stripes" },
    { id: "viking", name: "Viking", color: "brown", pattern: "plain" },
    { id: "duck", name: "Duck", color: "yellow", pattern: "plain" },
    { id: "beanie", name: "Beanie", color: "red", pattern: "stripes" },
    { id: "chef", name: "Chef", color: "white", pattern: "plain" },
    { id: "top", name: "Top hat", color: "ink", pattern: "plain" },
    { id: "cap", name: "Cap", color: "green", pattern: "plain" },
    { id: "pirate", name: "Pirate", color: "ink", pattern: "plain" },
    { id: "mushroom", name: "Mushroom", color: "red", pattern: "dots" },
    { id: "cone", name: "Cone", color: "red", pattern: "plain" },
    { id: "apple", name: "Apple", color: "red", pattern: "plain" },
  ],
  eyes: [
    { id: "normal", name: "Wide", color: "ink" },
    { id: "sleepy", name: "Sleepy", color: "ink" },
    { id: "shades", name: "Shades", color: "ink" },
    { id: "cross", name: "Cross-eyed", color: "ink" },
    { id: "hearts", name: "In love", color: "red" },
    { id: "glasses", name: "Glasses", color: "ink" },
    { id: "wink", name: "Wink", color: "ink" },
    { id: "cyclops", name: "One eye", color: "ink" },
    { id: "angry", name: "Angry", color: "ink" },
    { id: "patch", name: "Eyepatch", color: "ink" },
    { id: "starry", name: "Starry", color: "yellow" },
    { id: "dizzy", name: "Dizzy", color: "ink" },
  ],
  mouth: [
    { id: "smile", name: "Smile", color: "ink" },
    { id: "tongue", name: "Tongue", color: "red" },
    { id: "fangs", name: "Fangs", color: "white" },
    { id: "moustache", name: "Moustache", color: "ink" },
    { id: "gum", name: "Bubble gum", color: "pink" },
    { id: "grin", name: "Grin", color: "white" },
    { id: "grumpy", name: "Grumpy", color: "ink" },
    { id: "beard", name: "Beard", color: "white" },
    { id: "lips", name: "Lips", color: "red" },
    { id: "oh", name: "Surprised", color: "ink" },
  ],
  skin: [
    { id: "plain", name: "Plain" },
    { id: "scales", name: "Scales", color: "ink" },
    { id: "stripes", name: "Stripes", color: "white" },
    { id: "spots", name: "Spots", color: "red" },
    { id: "zigzag", name: "Zigzag", color: "green" },
    { id: "checks", name: "Checks", color: "white" },
    { id: "stars", name: "Stars", color: "yellow" },
    { id: "hearts", name: "Hearts", color: "pink" },
  ],
  extra: [
    { id: "none", name: "Nothing" },
    { id: "bowtie", name: "Bow tie", color: "red", pattern: "dots" },
    { id: "scarf", name: "Scarf", color: "green", pattern: "stripes" },
    { id: "chain", name: "Gold chain", color: "yellow" },
    { id: "headphones", name: "Headphones", color: "purple" },
    { id: "tie", name: "Tie", color: "purple", pattern: "stripes" },
    { id: "bell", name: "Bell", color: "red", pattern: "plain" },
    { id: "hoops", name: "Earrings", color: "yellow" },
    { id: "blush", name: "Blush", color: "pink" },
    { id: "flowers", name: "Flowers", color: "pink" },
  ],
};

export function findSnakePart(slot, id) {
  return SNAKE_PARTS[slot].find(function hasIdCB(part) { return part.id === id; });
}

// One slot of a snake, such as { id: "party", color: "red", pattern: "dots" }. A colour or pattern we don't
// know becomes the part's own, and one the part can't have is left out.
export function makeSnakePart(slot, id, color, pattern) {
  const part = findSnakePart(slot, id) ?? SNAKE_PARTS[slot][0];
  const choice = { id: part.id };
  if (part.color) choice.color = SNAKE_COLORS.includes(color) ? color : part.color;
  if (part.pattern) choice.pattern = SNAKE_PATTERNS.includes(pattern) ? pattern : part.pattern;
  return choice;
}

function makeSnake(makePartCB) {
  const snake = {};
  for (const slot of SNAKE_SLOTS) snake[slot] = makePartCB(slot);
  return snake;
}

// "propeller.red.stripes,normal.ink,tongue.red,spots.red,bowtie.yellow.dots"
export function snakeToText(snake) {
  function partTextCB(slot) {
    const { id, color, pattern } = snake[slot];
    return [id, color, pattern].filter(Boolean).join(".");
  }
  return SNAKE_SLOTS.map(partTextCB).join(",");
}

// Text we can't read, or no text at all, gives the plain snake: no hat, normal eyes and a smile.
export function snakeFromText(text) {
  const parts = typeof text === "string" ? text.split(",") : [];
  return makeSnake(function readPartCB(slot) {
    const [id, color, pattern] = (parts[SNAKE_SLOTS.indexOf(slot)] ?? "").split(".");
    return makeSnakePart(slot, id, color, pattern);
  });
}

function pickOne(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// Eyes and mouths keep their own colour, so a surprise snake always has a face you can read.
export function randomSnake() {
  return makeSnake(function randomPartCB(slot) {
    const { id } = pickOne(SNAKE_PARTS[slot]);
    if (slot === "eyes" || slot === "mouth") return makeSnakePart(slot, id);
    return makeSnakePart(slot, id, pickOne(SNAKE_COLORS), pickOne(SNAKE_PATTERNS));
  });
}
