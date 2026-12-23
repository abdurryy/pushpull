// View (dev page, /components): every part of a player's own snake, in every colour and pattern (#679).
import { useState } from "react";
import { FaceButton } from "./faceButton.jsx";
import { SnakePortrait } from "./snakePortrait.jsx";

const PLAIN_FACE = { eyes: { id: "normal", color: "ink" }, mouth: { id: "smile", color: "ink" } };
const SLOT_TITLES = { hat: "Hats", eyes: "Eyes", mouth: "Mouths", skin: "Skins", extra: "Extras" };
const OWN = "own";
// Lower down than the usual crop, so a tie or a scarf fits.
const EXTRA_VIEW = "-10 14 120 146";

// parts, colors, patterns: the lists from the model. samples: finished snakes, each { name, snake }.
export function GallerySnakes({ parts, colors, patterns, samples }) {
  const [color, setColor] = useState(OWN);
  const [pattern, setPattern] = useState(OWN);

  function colorClickACB(event) { setColor(event.currentTarget.value); }
  function patternClickACB(event) { setPattern(event.currentTarget.value); }

  // The part in the chosen colour and pattern, if it can have them.
  function dress(part) {
    return {
      id: part.id,
      color: part.color && (color === OWN ? part.color : color),
      pattern: part.pattern && (pattern === OWN ? part.pattern : pattern),
    };
  }

  function renderSlotCB([slot, slotParts]) {
    function renderPartCB(part) {
      return (
        <li key={part.id}>
          <span className="gallery-snake"><SnakePortrait snake={{ ...PLAIN_FACE, [slot]: dress(part) }}
            viewBox={slot === "extra" ? EXTRA_VIEW : undefined} /></span>
          {part.name}
        </li>
      );
    }
    return (
      <div className="gallery-action-group" key={slot}>
        <h4>{SLOT_TITLES[slot]}</h4>
        <ul className="gallery-snake-parts">{slotParts.map(renderPartCB)}</ul>
      </div>
    );
  }

  function renderSampleCB({ name, snake }, index) {
    const body = ["var(--color-board-dot)", "var(--color-team-a)", "var(--color-team-b)"][index % 3];
    return (
      <li key={name}>
        <span className="gallery-snake-face"><SnakePortrait snake={snake} shape="face" body={body} /></span>
        {name}
      </li>
    );
  }

  function choiceButtons(choices, chosen, onClick) {
    return [OWN, ...choices].map(function buttonCB(choice) {
      return (
        <button key={choice} className="button button-secondary" type="button" value={choice}
          aria-pressed={choice === chosen} onClick={onClick}>
          {choice}
        </button>
      );
    });
  }

  return (
    <section className="gallery-section" aria-labelledby="gallery-snakes">
      <h3 id="gallery-snakes">SnakePortrait</h3>
      <p className="gallery-note">A player's own snake. The round picture shows the head, and <code>body</code> gives it a team colour. Pick a colour and a pattern to see them on every part that can have them.</p>
      <ul className="gallery-snake-parts">{samples.map(renderSampleCB)}</ul>
      <p className="gallery-note">FaceButton opens the player's profile, and the snake maker from there. A long name is cut short.</p>
      <div className="gallery-row">
        <FaceButton name={samples[0].name} snake={samples[0].snake} to="/profile" label={samples[0].name + ", your profile"} />
        <FaceButton name="Maximiliana Oxenstierna af Södermöre och Wasa" snake={samples[3].snake} to="/profile" icon="edit" label="Maximiliana, change your name and snake" />
      </div>
      <div className="gallery-row" role="group" aria-label="Snake colour">{choiceButtons(colors, color, colorClickACB)}</div>
      <div className="gallery-row" role="group" aria-label="Snake pattern">{choiceButtons(patterns, pattern, patternClickACB)}</div>
      {Object.entries(parts).map(renderSlotCB)}
    </section>
  );
}
