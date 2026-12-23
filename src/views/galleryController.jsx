// View (dev page, /components): the phone controller's parts on a phone held sideways, with sample props (#641).
import { useState } from "react";
import { ControllerActions } from "./controllerActions.jsx";
import { ControllerChoice } from "./controllerChoice.jsx";
import { ControllerHead } from "./controllerHead.jsx";
import { ControllerMessage } from "./controllerMessage.jsx";

const DASH = { id: "dash", icon: "rocket_launch", label: "Dash", call: "Move one extra tile", state: "ready" };
const HOOK = { id: "hook", icon: "phishing", label: "Hook", call: "Pull an apple toward you", state: "ready" };
const NO_FEEDBACK = { confirmations: [], denial: null };

// Together they show every look a card can have.
const PLAY_SAMPLES = [
  { id: "ready", name: "Dash pressed and waiting for the teammate, Hook ready", team: "a", buttons: [{ ...DASH, state: "pending" }, HOOK] },
  {
    id: "answered", name: "Dash counted, Hook missed", team: "b",
    buttons: [{ ...DASH, state: "spent" }, { ...HOOK, missReason: "out-of-reach" }],
    feedback: { confirmations: [{ id: "counted-1", actionId: "dash" }], denial: null },
  },
  {
    id: "resting", name: "Dash used up, Hook cooling down, steering reversed", team: "b", message: "Your steering is reversed.",
    buttons: [{ ...DASH, state: "spent" }, { ...HOOK, state: "cooldown", cooldownProgress: 0.6 }],
  },
  { id: "countdown", name: "Before the round", team: "a", buttons: [DASH, HOOK], countdown: "3" },
];

const VOTE_OPTIONS = [
  { id: "hot-apple", label: "Hot Apple", detail: "Carry the apple to the marked quarter.", selected: true,
    voters: [{ id: "ada", name: "Ada", team: "a" }, { id: "max", name: "Max", team: "a" }] },
  { id: "wraparound", label: "Wraparound", detail: "Cross an edge to come out on the opposite side.",
    voters: [{ id: "bo", name: "Bo", team: "b" }] },
  { id: "switcheroo", label: "Switcheroo", detail: "One teammate's steering is reversed at a time." },
];

function PhoneSample({ name, children }) {
  return (
    <figure className="gallery-phone">
      <div className="controller gallery-phone-screen">{children}</div>
      <figcaption>{name}</figcaption>
    </figure>
  );
}

function renderPlayCB({ id, name, team, message, buttons, countdown, feedback = NO_FEEDBACK }) {
  return (
    <PhoneSample key={id} name={name}>
      <div className="controller-inputs" data-team={team}>
        <ControllerHead direction="idle" team={team} message={message} />
        <ControllerActions buttons={buttons} heldActions={{}} feedback={feedback} countdown={countdown} />
      </div>
    </PhoneSample>
  );
}

export function GalleryController() {
  const [direction, setDirection] = useState("up");

  function lookACB(event) { setDirection(event.currentTarget.value); }

  return (
    <>
      <section className="gallery-section" aria-labelledby="gallery-controller">
        <h3 id="gallery-controller">ControllerHead and ControllerActions</h3>
        <p className="gallery-note">The Play screen. The left part is the player's own snake, and the eyes look where they steer. Each action is one whole card. These samples only draw, so nothing happens when you press a card.</p>
        <div className="gallery-phones">
          {PLAY_SAMPLES.map(renderPlayCB)}
          <PhoneSample name="Direction buttons for a left-handed player. Press one and the eyes follow">
            <div className="controller-inputs" data-team="a" data-left-handed="true">
              <ControllerHead direction={direction} team="a" buttonHandlers={{ onClick: lookACB }} />
              <ControllerActions buttons={[DASH, HOOK]} heldActions={{}} feedback={NO_FEEDBACK} />
            </div>
          </PhoneSample>
        </div>
      </section>

      <section className="gallery-section" aria-labelledby="gallery-controller-screens">
        <h3 id="gallery-controller-screens">ControllerMessage and ControllerChoice</h3>
        <p className="gallery-note">A phone screen is something to read or something to choose. Upright the message moves its button to the bottom and the cards are stacked.</p>
        <div className="gallery-phones">
          <PhoneSample name="Message with a button and a link">
            <ControllerMessage icon="wifi_off" heading="Couldn't get your seat back" text="It's still saved on this phone. Check your internet and try again."
              button={<button className="button" type="button">Try again</button>}
              link={<button className="button button-text" type="button">Join another room</button>} />
          </PhoneSample>
          <PhoneSample name="Vote, with your own card in your team's colour">
            <ControllerChoice heading="Pick a mode" line="Most votes wins." options={VOTE_OPTIONS} team="a" voterId="ada" status="Waiting for Kim…" />
          </PhoneSample>
        </div>
      </section>
    </>
  );
}
