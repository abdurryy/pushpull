// View: the action cards on the phone, with how each action works and whether the last press counted.
import { Countdown } from "./countdown.jsx";
import { Stays } from "./screenChange.jsx";
import "./controllerActions.css";

const denialText = {
  spent: "No charges left", cooldown: "Cooling down", waiting: "Already called", unsent: "Not sent. Try again.",
};
const missHint = {
  "aim-together": "Aim together.",
  "path-blocked": "Path blocked.",
  "out-of-reach": "Out of reach.",
  "no-flag": "No flag beside you.",
  frozen: "Wait until the snake moves again.",
  clash: "Both teams pulled the same apple.",
};

// Which of the looks in design.md the card has. What just happened wins over the state it leads to.
function actionLook({ state, missReason }, confirmation, denial) {
  if (confirmation) return "counted";
  if (missReason || denial?.reason === "missed" || denial?.reason === "unsent") return "missed";
  return state ?? "ready";
}

function actionText({ call, missReason }, look, denial) {
  if (denial && denialText[denial.reason]) return denialText[denial.reason];
  if (look === "missed") return "Missed. " + (missHint[missReason ?? denial.hint] ?? call);
  if (look === "spent" || look === "cooldown") return denialText[look];
  return look === "pending" ? "Waiting… " + call : call;
}

// name: after the match the first card becomes Rematch and the last one New teams.
function ActionCard({ name, button, textId, held, disabled, confirmation, denial, handlers }) {
  const look = actionLook(button, confirmation, denial);
  const unavailable = button.state === "spent" || button.state === "cooldown";
  return (
    <Stays name={name}>
      <button type="button" className="controller-action" value={button.id} aria-label={button.label}
        aria-describedby={textId} aria-disabled={unavailable || undefined} disabled={disabled}
        data-action-state={button.state} data-look={look} data-held={held} data-refused={Boolean(denial)} {...handlers}>
        <Stays name={name + "-words"} kind="words">
          <span className="controller-action-face">
            <span className="controller-action-tile" aria-hidden="true">
              <span className="icon" translate="no">{button.icon}</span>
              {look === "cooldown" && <span className="controller-action-meter"
                style={{ "--cooldown-progress": (button.cooldownProgress ?? 0) * 100 + "%" }} />}
            </span>
            <span className="controller-action-copy">
              <span className="controller-action-name">{button.label}</span>
              <span id={textId}>{actionText(button, look, denial)}</span>
            </span>
          </span>
        </Stays>
        {look === "counted" && <span className="controller-action-counted" aria-hidden="true">Counted</span>}
      </button>
    </Stays>
  );
}

// links: Fullscreen and Leave room, above the cards. countdown is "3", "2" or "1" before the round.
export function ControllerActions({ buttons, heldActions, feedback, disabled, loading, practicing, countdown, links, handlers }) {
  const { confirmations, denial } = feedback;
  const latest = denial ?? confirmations.at(-1);
  const latestAction = buttons.find(function latestCB({ id }) { return id === latest?.actionId; });

  function renderCardCB(button, index) {
    return (
      <ActionCard key={button.slot ?? index} name={index === 0 ? "card-first" : "card-last"}
        button={button} textId={"controller-action-text-" + index}
        held={Boolean(heldActions[button.id])} disabled={disabled} handlers={handlers}
        confirmation={confirmations.find(function hasCountedCB({ actionId }) { return actionId === button.id; })}
        denial={denial?.actionId === button.id ? denial : null} />
    );
  }

  function renderPanel() {
    if (countdown) {
      return <div className="controller-actions-countdown"><Countdown value={countdown} compact /><p>Steer at Go!</p></div>;
    }
    if (buttons.length) return buttons.map(renderCardCB);
    const words = practicing ? "Practice steering" : loading ? "Getting actions from the TV…" : "This mode has no actions.";
    return <p className="controller-actions-empty" role="status">{words}</p>;
  }

  return (
    <div className="controller-side">
      <div className="controller-side-links">{links}</div>
      <Stays name="cards"><div className="controller-actions" role="group" aria-label="Actions">{renderPanel()}</div></Stays>
      <p className="visually-hidden" role="status">
        {latestAction && <span key={latest.id}>
          {latestAction.label + (denial ? ". " + actionText(latestAction, actionLook(latestAction, null, denial), denial) : " counted")}
        </span>}
      </p>
    </div>
  );
}
