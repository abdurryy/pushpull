// View: displays the Lucky Box pickup and illustrates each possible outcome.
import { PickupArt } from "./homeModeArt.jsx";
import { CRATE_ART, OUTCOME_ART, REFILL_CRATE_ART } from "./pickupArt.js";
import "./luckyBoxNotice.css";

export const luckyResults = {
  growth: { label: "Growth spurt", detail: "+3 length" },
  shrink: { label: "Shrink", detail: amount => amount ? "−" + amount + " length" : "Already at minimum length" },
  steal: { label: "Length heist", detail: amount => amount ? "+" + amount + " from the other team" : "The other team is at minimum length" },
  snip: { label: "Tail snip", detail: amount => amount ? "Other team −" + amount + " length" : "The other team is at minimum length" },
  swap: { label: "Length swap", detail: amount => amount ? (amount > 0 ? "+" : "−") + Math.abs(amount) + " length after the trade" : "Both teams had the same length" },
  bonusApple: { label: "Triple bite", detail: "Next apple gives +3 length" },
  freeze: { label: "Freeze", detail: "Other team stops for 2 seconds" },
  appleDelivery: { label: "Apple delivery", detail: amount => amount ? "Apple moved closer" : "No closer spot for the apple" },
};

// The same badge the board shows (boxResults.js): white, with an ink edge and a ring for the team that opened the crate.
// Without an outcome it is the closed crate. An action crate's result shows the ability's own icon.
export function LuckyBoxIcon({ outcome, icon, refill = false, team = "a" }) {
  const art = OUTCOME_ART[outcome];
  return (
    <svg className="lucky-box-icon" viewBox="0 0 32 32" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
      {art || icon ? (
        <>
          <circle cx="16" cy="16" r="16" fill="var(--color-ink)" />
          <circle cx="16" cy="16" r="12.4" fill="var(--color-surface)" stroke={"var(--color-team-" + team + ")"} strokeWidth="3" />
          {art
            ? <g transform="translate(6.2 6.2) scale(.6125)"><PickupArt art={art} team={team} /></g>
            : <text className="icon" x="16" y="16" textAnchor="middle" dominantBaseline="central" fontSize="16" fill="var(--color-ink)">{icon}</text>}
        </>
      ) : <PickupArt art={refill ? REFILL_CRATE_ART : CRATE_ART} />}
    </svg>
  );
}

// Orchard Sprint's crate pilot (#83) gives a used action back instead of a mystery outcome.
function refillText(event, box) {
  if (event?.outcome === "refill") return { title: "Team " + event.team.toUpperCase() + " · " + event.label + " is back", detail: "Ready to use again" };
  if (box) return { title: "Action crate", detail: "Grab it to get a used action back" };
  return { title: "Action crate", detail: "One crate drops each round" };
}

export function LuckyBoxNotice({ event, box, playing, refill = false }) {
  const result = luckyResults[event?.outcome];
  const detail = event?.targetWaiting ? "Other team is waiting to respawn" :
    typeof result?.detail === "function" ? result.detail(event.amount) : result?.detail;
  let prompt = "A mystery pickup";
  if (box) prompt = "Steer into the crate";
  else if (playing) prompt = "A new crate will appear";
  const refillCopy = refill ? refillText(event, box) : null;
  return (
    <div className="lucky-box-notice" role="status" aria-live="polite" aria-atomic="true">
      <div className="lucky-box-notice-content" key={event?.id ?? "closed"}>
        <LuckyBoxIcon outcome={event?.outcome} icon={event?.icon} team={event?.team} refill={refill} />
        <div className="lucky-box-copy">
          {refillCopy ? (
            <>
              <strong>{refillCopy.title}</strong>
              <span>{refillCopy.detail}</span>
            </>
          ) : result ? (
            <>
              <strong>Team {event.team.toUpperCase()} · {result.label}</strong>
              <span>{detail}</span>
            </>
          ) : (
            <>
              <strong>Lucky Box</strong>
              <span>{prompt}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
