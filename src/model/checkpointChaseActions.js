// Model: the two Checkpoint Chase action slots and their rule card copy.
export const checkpointChaseActions = [
  {
    id: "checkpoint-tag", label: "Tag from here", icon: "flag",
    call: "Aim at the checkpoint together", when: "when it is one cell away.",
  },
  {
    id: "checkpoint-corner-cut", label: "Corner cut", icon: "turn_right",
    call: "Hold the entry and aim the turn", when: "when the next cell is your checkpoint.",
  },
];
