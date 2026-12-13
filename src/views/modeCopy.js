// View text: each round mode's name and its one-line explanation, shared by the board and the scorecard.
export const modeCopy = {
  "double-snake": { name: "Double Snake", rule: "Eat apples to grow. Outlast the other team." },
  "orchard-sprint": { name: "Orchard Sprint", rule: "First team to five apples wins, or the most apples when time runs out. A crash sends your snake back to the start." },
  "closing-walls": {
    name: "Closing Walls",
    rule: "Stay inside the dashed boundary before the walls close. Any part of the snake left outside crashes.",
  },
  "orchard-sprint-crates": {
    name: "Orchard Sprint",
    rule: "First team to five apples wins, or the most apples when time runs out. One crate per round gives a used action back.",
  },
};

export function modeName(modeId) {
  return modeCopy[modeId]?.name ?? modeCopy["double-snake"].name;
}

export function modeRule(modeId) {
  return modeCopy[modeId]?.rule ?? modeCopy["double-snake"].rule;
}
