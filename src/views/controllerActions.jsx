// View: show the round's ability cards and feedback in their existing touch zones.
import { Countdown } from "./countdown.jsx";
import { StatusMessage } from "./statusMessage.jsx";
import "./controllerActions.css";

const denialText = {
  spent: "No charges left", cooldown: "Cooling down", waiting: "Already called", missed: "Missed", unsent: "Not sent",
};
const missHint = {
  "aim-together": "Aim together.",
  "tap-together": "Tap together.",
  "path-blocked": "Path blocked.",
  "out-of-reach": "Out of reach.",
  "too-early": "Too early. Wait for the wall warning.",
  "tail-too-short": "Your tail is too short.",
  frozen: "Wait until the snake moves again.",
  clash: "Both teams pulled the same apple.",
};
const conditionHint = {
  "wrap-edge-hook": "Turn sideways at the edge.",
  "wrap-slipstream": "Push together across the edge.",
  "walls-tuck-tail": "Aim inward during the wall warning.",
  "sync-echo-step": "Hold your last shared direction.",
  "switch-steady-stick": "Tap while steering is flipped.",
  "switch-pass-flip": "Both tap during the flip warning.",
  "checkpoint-tag": "Aim from one cell away.",
  "checkpoint-corner-cut": "Turn as you enter the checkpoint.",
  "hot-apple-steady-grip": "You need to carry the apple.",
  "hot-apple-rattle": "Finish beside the other carrier.",
};
// What the player needs to know under an action's name: how to use it, or why it can't be used yet.
function actionStatus({ id, state, call, missReason }, denial) {
  if (state === "cooldown" && missReason) return "Missed. " + (missHint[missReason] ?? conditionHint[id] ?? call);
  if (state === "spent" || state === "cooldown") return denialText[state];
  if (state === "pending") return "Waiting… " + call;
  if (denial?.reason === "unsent") return "Not sent. Try again.";
  if (denial?.reason === "missed") return "Missed. " + (missHint[denial.hint] ?? conditionHint[id] ?? call);
  return call;
}

export function ControllerActions({ buttons, heldActions, feedback, disabled, loading, showEmpty, countdown, handlers }) {
  const latestCue = feedback.denial || feedback.confirmations.at(-1);
  const latestAction = buttons.find(function cueButtonCB(button) { return button.id === latestCue?.actionId; });

  return (
    <div className="controller-actions" data-count={countdown ? 0 : buttons.length} role="group" aria-label="Actions">
      {countdown ? (
        <div className="controller-actions-countdown">
          <Countdown value={countdown} compact />
          <p>Steer at Go!</p>
        </div>
      ) : (
        <>
          {!buttons.length && showEmpty && <StatusMessage kind={loading ? "loading" : "empty"}>
            {loading ? "Getting actions from the TV…" : "This mode has no actions."}
          </StatusMessage>}
          {buttons.map(function actionButtonCB(button, index) {
            const statusId = "controller-action-state-" + index;
            const confirmation = feedback.confirmations.find(function matchesCB(event) { return event.actionId === button.id; });
            const denial = feedback.denial?.actionId === button.id ? feedback.denial : null;
            const cue = denial || confirmation;
            const status = actionStatus(button, denial);
            const unavailable = button.state === "spent" || button.state === "cooldown";
            return (
              <button key={button.slot ?? index} type="button" value={button.id} aria-label={button.label}
                aria-describedby={status ? statusId : undefined} aria-disabled={unavailable || undefined}
                className="controller-action" data-held={Boolean(heldActions[button.id])}
                data-action-state={button.state} disabled={disabled} {...handlers}>
                <span className="controller-action-face">
                  <span className="controller-action-icon" aria-hidden="true">
                    <span className="icon" translate="no">{button.icon}</span>
                    {button.state === "cooldown" && <span className="controller-action-meter"
                      style={{ "--cooldown-progress": (button.cooldownProgress ?? 0) * 100 + "%" }} />}
                  </span>
                  <span className="controller-action-copy">
                    <span className="controller-action-name">{button.label}</span>
                    {status && <span className="controller-action-state" id={statusId}>{status}</span>}
                  </span>
                </span>
                {cue && <span key={cue.id} aria-hidden="true" className="controller-action-feedback"
                  data-feedback={denial ? "denied" : "confirmed"}>{!denial && "Counted"}</span>}
              </button>
            );
          })}
        </>
      )}
      <span className="visually-hidden" role="status">
        {latestAction && <span key={latestCue.id}>
          {latestAction.label + (feedback.denial ? ". " + actionStatus(latestAction, feedback.denial) : " counted")}
        </span>}
      </span>
    </div>
  );
}
