// View helper: turns a player's snake face (the same drawing as their profile, snakePortrait.jsx) into an image,
// so the board canvas can draw it beside their steering chevron (#678).
import { renderToStaticMarkup } from "react-dom/server";
import { SNAKE_COLOR_VALUES, SnakePortrait } from "./snakePortrait.jsx";
import { faceArt } from "./steeringMarks.js";
import portraitStyles from "./snakePortrait.css?raw";

// Image pixels per drawing unit: sharp enough for a face on a big TV.
const PIXELS = 4;

// An image can't read the page's colour tokens, so the picture gets their values written into it.
function colourTokens(element) {
  const style = getComputedStyle(element);
  const names = ["--color-bg", "--color-team-a", "--color-team-b"];
  for (const value of Object.values(SNAKE_COLOR_VALUES)) names.push(value.slice("var(".length, -1));
  const tokens = {};
  for (const name of names) tokens[name] = style.getPropertyValue(name).trim();
  return tokens;
}

// The head in the team's colour, with the eyes, mouth and hat. The skin and anything around the neck are left out:
// they are too small to read on the board.
export function makeFaceImage(element, team, snake) {
  const { view } = faceArt;
  const markup = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={view.width * PIXELS} height={view.height * PIXELS}
      style={colourTokens(element)}>
      <style>{portraitStyles}</style>
      <SnakePortrait snake={{ ...snake, skin: undefined }} shape="head" body={"var(--color-team-" + team + ")"}
        viewBox={[view.x, view.y, view.width, view.height].join(" ")} />
    </svg>,
  );
  const image = new Image();
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(markup);
  return image;
}
