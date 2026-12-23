// View text: one round event as the icon and short sentence in the TV's event pill (#616).

function tiles(amount) {
  const count = Math.abs(amount);
  return count + (count === 1 ? " tile" : " tiles");
}

// Each Lucky Box outcome, told from the team that opened the box. An amount of 0 means nothing changed.
const luckyTexts = {
  growth: (team, rival, amount) => team + " opened a Lucky Box · +" + tiles(amount),
  shrink: (team, rival, amount) => team + " opened a Lucky Box · −" + tiles(amount),
  steal: (team, rival, amount) => team + " stole " + tiles(amount) + " from " + rival,
  snip: (team, rival, amount) => team + " cut " + tiles(amount) + " off " + rival,
  swap: (team, rival) => team + " swapped length with " + rival,
  bonusApple: team => team + "’s next apple gives +3 tiles",
  freeze: (team, rival) => team + " froze " + rival + " with a Lucky Box",
  appleDelivery: team => team + " pulled the apple closer",
};

function luckyText(event, team, rival) {
  if (event.outcome === "refill") return team + " got " + event.label + " back";
  if (event.targetWaiting) return team + " opened a Lucky Box · " + rival + " is waiting";
  if (event.amount === 0) return team + " opened a Lucky Box · no change";
  return luckyTexts[event.outcome](team, rival, event.amount);
}

function actionMessage(event, team, actions) {
  const action = actions.find(function sameActionCB(candidate) { return candidate.id === event.actionId; });
  if (!action) return null;
  if (event.kind === "action-miss") return { icon: action.icon, text: team + " missed " + action.label };
  if (event.kind === "action-clash") return { icon: action.icon, text: "Both teams called " + action.label };
  return { icon: action.icon, text: team + " used " + action.label };
}

// A crate's result has no icon here: the pill shows the same badge as the board (LuckyBoxIcon).
// Null for events the pill leaves out: sounds, the round start and the teamwork moments.
export function eventMessage(event, actions) {
  if (!event.team) return null;
  const team = "Team " + event.team.toUpperCase();
  const rival = event.team === "a" ? "Team B" : "Team A";
  // A crate refill also names an action, so the outcome is checked first.
  if (event.outcome) return { text: luckyText(event, team, rival) };
  if (event.actionId) return actionMessage(event, team, actions);
  if (event.kind === "eat") return { icon: "add", text: team + " ate an apple · +" + tiles(event.amount) };
  if (event.kind === "crash") return { icon: "close", text: team + " crashed" };
  return null;
}
