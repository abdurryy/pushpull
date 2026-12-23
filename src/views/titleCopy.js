// View copy: the seven titles that the top three can get, in the order they are listed (#680).
export const TITLES = [
  { id: "fixed", name: "Mind-reading teammate", text: "Fixes it when you pull apart." },
  { id: "landed", name: "Ability abuser", text: "Lands the most abilities." },
  { id: "crashes", name: "Tactical teammate", text: "Almost never steers into a crash." },
  { id: "scored", name: "Apple magnet", text: "Steers the most apples home." },
  { id: "followed", name: "Natural captain", text: "Teammates follow their lead." },
  { id: "late", name: "Last-second hero", text: "Scores in the final ten seconds." },
  { id: "teammates", name: "Wins with anyone", text: "Won with the most different teammates." },
];

export function titleName(titleId) {
  return TITLES.find(function sameTitleCB({ id }) { return id === titleId; })?.name;
}
