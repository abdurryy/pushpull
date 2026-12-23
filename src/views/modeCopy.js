// View text: each round mode's name, shared by the board and the scorecard. The rules live in the mode model (#104).
export const modeCopy = {
  switcheroo: { name: "Switcheroo" },
  "double-snake": { name: "Double Snake" },
  "checkpoint-chase": { name: "Checkpoint Chase" },
  "hot-apple": { name: "Hot Apple" },
  "orchard-sprint": { name: "Orchard Sprint" },
  "orchard-sprint-crates": { name: "Orchard Sprint" },
  "wraparound": { name: "Wraparound" },
  "closing-walls": { name: "Closing Walls" },
};

// Shorter words for the vote result on the TV, for modes whose model text is too long to read at a glance there.
// The vote cards, the phones and the rules card on the board keep the model's text.
const resultCopy = {
  "wraparound": {
    goal: "Outlast the other team.",
    rule: "Exit one side and reappear on the other. Keep your exit clear.",
    actions: {
      "wrap-edge-hook": "At the edge, turn both sticks the same way.",
      "wrap-slipstream": "Push straight across together to go one extra cell.",
    },
  },
};

export function modeResultCopy(mode) {
  const short = resultCopy[mode.id];
  return {
    goal: short?.goal ?? mode.goal,
    rule: short?.rule ?? mode.rule,
    actions: mode.actions.map(function actionCopyCB({ id, label, icon, call, when }) {
      return { id, label, icon, text: short?.actions[id] ?? call + " " + when };
    }),
  };
}

// A saved round can come from a mode the game no longer has. Naming another mode would give it the wrong result.
export function modeName(modeId) {
  return Object.hasOwn(modeCopy, modeId) ? modeCopy[modeId].name : "Unavailable mode";
}
