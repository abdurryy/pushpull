// View text: initials shared by room badges and the canvas.
export function playerInitials(name) {
  const [first, last] = name?.trim().split(/\s+/) ?? [];
  const [initial, next] = [...(first || "?")];
  const secondInitial = last ? [...last][0] : next;
  return (initial + (secondInitial ?? "")).toUpperCase();
}
