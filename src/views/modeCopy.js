// View text: each round mode's name, shared by the board and the scorecard. The rules live in the mode model (#104).
export const modeCopy = {
  switcheroo: { name: "Switcheroo" },
  "double-snake": { name: "Double Snake" },
  "checkpoint-chase": { name: "Checkpoint Chase" },
  "hot-apple": { name: "Hot Apple" },
  "orchard-sprint": { name: "Orchard Sprint" },
  "orchard-sprint-crates": { name: "Orchard Sprint" },
  "in-sync": { name: "In Sync" },
  "wraparound": { name: "Wraparound" },
  "closing-walls": { name: "Closing Walls" },
};

export function modeName(modeId) {
  return modeCopy[modeId]?.name ?? modeCopy["double-snake"].name;
}
