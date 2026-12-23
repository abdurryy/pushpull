// View: the snake maker. The player's snake at the top, their name, and the parts, colours and patterns to pick from.
import { useEffect, useRef, useState } from "react";
import { SNAKE_COLOR_VALUES, SnakePortrait } from "./snakePortrait.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import { WelcomeBackView } from "./welcomeBackView.jsx";
import "./boardBackdrop.css";
import "./snakeMakerView.css";

const SLOT_NAMES = { hat: "Hat", eyes: "Eyes", mouth: "Mouth", skin: "Skin", extra: "Extra" };
const COLOR_NAMES = {
  red: "Red", pink: "Pink", yellow: "Yellow", green: "Green", purple: "Purple", brown: "Brown", ink: "Black", white: "White",
};
const PATTERN_NAMES = { plain: "Plain", stripes: "Stripes", dots: "Dots", stars: "Stars" };
const PLAIN_EYES = { id: "normal", color: "ink" };
// The part of the snake that each tab's small pictures show.
const TILE_VIEWS = {
  hat: "-23 -8 146 91",
  eyes: "6 30 88 90",
  mouth: "6 40 88 90",
  skin: "-1 32 102 138",
  extra: "-42 38 184 114",
};

export function SnakeMakerView(props) {
  const [greeted, setGreeted] = useState(false);
  const [slot, setSlot] = useState("hat");
  const chosenTileRef = useRef(null);
  const choice = props.snake[slot];
  const part = props.parts[slot].find(function isChosenCB({ id }) { return id === choice.id; });
  // Only hats and extras can have a pattern. The other tabs leave the row out.
  const canHavePatterns = props.parts[slot].some(function hasPatternCB({ pattern }) { return pattern; });

  // A shuffled or saved part can be outside the row that shows, so bring it into view.
  useEffect(function showChosenTileACB() {
    chosenTileRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [slot, choice.id]);

  function startACB() { setGreeted(true); }

  function saveACB(event) {
    event.preventDefault();
    props.onSave(event.currentTarget.elements.displayName.value);
  }

  function renderTabCB(name) {
    function tabClickACB() { setSlot(name); }
    return (
      <button key={name} type="button" aria-pressed={name === slot} onClick={tabClickACB}>{SLOT_NAMES[name]}</button>
    );
  }

  // The chosen part shows the player's own colour and pattern, and the others the ones they come with.
  function renderTileCB(option) {
    const chosen = option.id === choice.id;
    const picture = { eyes: slot === "skin" ? undefined : PLAIN_EYES, [slot]: chosen ? choice : option };
    function tileClickACB() { props.onPickPart(slot, option.id); }
    return (
      <button key={option.id} className="snake-maker-tile" type="button" aria-pressed={chosen}
        ref={chosen ? chosenTileRef : undefined} onClick={tileClickACB}>
        <span className="snake-maker-tile-picture"><SnakePortrait snake={picture} viewBox={TILE_VIEWS[slot]} /></span>
        <span className="snake-maker-tile-name">{option.name}</span>
      </button>
    );
  }

  function renderColorCB(color) {
    function colorClickACB() { props.onPickColor(slot, color); }
    return (
      <button key={color} type="button" aria-label={COLOR_NAMES[color]} aria-pressed={color === choice.color}
        disabled={!part.color} onClick={colorClickACB}>
        <span style={{ background: SNAKE_COLOR_VALUES[color] }} />
      </button>
    );
  }

  function renderPatternCB(pattern) {
    function patternClickACB() { props.onPickPattern(slot, pattern); }
    return (
      <button key={pattern} type="button" aria-pressed={pattern === choice.pattern}
        disabled={!part.pattern} onClick={patternClickACB}>
        {PATTERN_NAMES[pattern]}
      </button>
    );
  }

  // null means that the player's games are still loading, so we don't know yet if they are returning.
  if (!props.changing && props.returning === null) {
    return <main className="snake-maker snake-maker-loading"><StatusMessage>Checking your account…</StatusMessage></main>;
  }
  if (!props.changing && props.returning && !greeted) {
    return (
      <WelcomeBackView displayName={props.displayName} wins={props.wins} status={props.status}
        onStart={startACB} onSignOut={props.onSignOut} />
    );
  }

  return (
    <main className="snake-maker">
      <header className="snake-maker-header">
        {props.changing && (
          <button className="button button-text snake-maker-back" type="button" onClick={props.onClose}>Back to profile</button>
        )}
        <h1>{props.changing ? "Change your snake" : "Make your snake"}</h1>
      </header>
      <div className="snake-maker-stage board-backdrop">
        <div className="snake-maker-picture"><SnakePortrait snake={props.snake} label="Your snake" /></div>
        <button className="button snake-maker-shuffle" type="button" onClick={props.onShuffle}>
          <span className="icon" translate="no" aria-hidden="true">casino</span>
          Shuffle
        </button>
      </div>
      <form className="snake-maker-form" onSubmit={saveACB}>
        <div className="snake-maker-name">
          <label htmlFor="display-name">Your name</label>
          <input id="display-name" name="displayName" type="text" defaultValue={props.displayName}
            autoComplete="nickname" maxLength={props.nameLength} required pattern={".*\\S.*"} />
        </div>
        <div className="snake-maker-tabs" role="group" aria-label="Part of the snake">
          {Object.keys(props.parts).map(renderTabCB)}
        </div>
        <div className="snake-maker-tiles" role="group" aria-label={SLOT_NAMES[slot]} key={slot}
          data-slot={slot} data-patterns={canHavePatterns}>
          {props.parts[slot].map(renderTileCB)}
        </div>
        <div className="snake-maker-colors" role="group" aria-label="Colour">{props.colors.map(renderColorCB)}</div>
        {canHavePatterns && (
          <div className="snake-maker-patterns" role="group" aria-label="Pattern">{props.patterns.map(renderPatternCB)}</div>
        )}
        <div className="snake-maker-save">
          <button className="button" type="submit">{props.changing ? "Save snake" : "Use this snake"}</button>
        </div>
      </form>
    </main>
  );
}
