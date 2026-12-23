// Model: a player's name, short enough to fit on every phone and TV screen.
export const NAME_LENGTH = 12;

export function playerName(value) {
  if (typeof value !== "string") return "";
  const name = value.trim().replace(/[\r\n\u2028\u2029]+/g, " ");
  let shortened = "";
  // Go through whole characters, so an emoji is never cut in half.
  for (const character of name) {
    if (shortened.length + character.length > NAME_LENGTH) break;
    shortened += character;
  }
  // A full name from Google stops after a whole word: "Casper", not "Casper Walle".
  const cutsWord = shortened.length < name.length && name[shortened.length] !== " ";
  if (cutsWord && shortened.includes(" ")) shortened = shortened.slice(0, shortened.lastIndexOf(" "));
  return shortened.trimEnd();
}
