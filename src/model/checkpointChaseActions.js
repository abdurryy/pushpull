// Model: confirms Checkpoint Chase calls against the team's next marker and both sticks.
import { nextCheckpoint } from "./checkpointChaseRules.js";
import { directions } from "./doubleSnakeRules.js";
import { sameCell } from "./luckyBoxRules.js";

function aimsAtMarker(round, team, direction) {
  const marker = nextCheckpoint(round, team);
  if (!marker || !Object.hasOwn(directions, direction)) return false;
  const head = round[team].body[0];
  const step = directions[direction];
  return sameCell({ x: head.x + step.x, y: head.y + step.y }, marker);
}

function confirmTag({ round, team, inputs: [first, second] }) {
  if (first !== second || !aimsAtMarker(round, team, first)) return null;
  const marker = nextCheckpoint(round, team);
  return { ...marker, tag: marker };
}

function confirmCornerCut({ round, team, inputs: [first, second] }) {
  const entry = round[team].heading;
  if (!aimsAtMarker(round, team, entry)) return null;
  const exit = first === entry ? second : second === entry ? first : null;
  if (!Object.hasOwn(directions, exit)) return null;
  const forward = directions[entry];
  const turn = directions[exit];
  if (forward.x * turn.x + forward.y * turn.y !== 0) return null;
  // The round checks both cells in order. Even a risky turn with a blocked exit uses the charge.
  return { ...nextCheckpoint(round, team), entry, exit };
}
export const checkpointChaseActions = [
  {
    id: "checkpoint-tag", label: "Tag from here", icon: "flag",
    call: "Aim at the checkpoint together", when: "when it is one cell away.", confirm: confirmTag,
  },
  {
    id: "checkpoint-corner-cut", label: "Corner cut", icon: "turn_right",
    call: "Hold the entry and aim the turn", when: "when the next cell is your checkpoint.", confirm: confirmCornerCut,
  },
];
