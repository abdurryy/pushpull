// Model test: when a player has to make a snake, and what the snake maker's buttons change (#679).
import assert from "node:assert/strict";
import test from "node:test";
import { makeAutoObservable } from "mobx";
import { model as appModel } from "../src/model/PushPullModel.js";
import { snakeFromText } from "../src/model/snakeParts.js";

const SAVED = { displayName: "Ada", leftHanded: false, vibration: true };
const GAME = { id: "one", team: "a", outcome: "a", teamApples: 1, teamCancellations: 0 };

function signedInModel() {
  // Copy the getters too, so they follow this model's own data.
  const copy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(appModel));
  const model = makeAutoObservable(copy, {}, { autoBind: true });
  model.setUser({ uid: "ada", name: "Ada" });
  return model;
}

test("only a loaded profile without a snake needs one", function () {
  const model = signedInModel();
  assert.equal(model.needsSnake, false);

  model.receiveProfile(null);
  assert.equal(model.needsSnake, true);

  model.receiveProfile({ ...SAVED, snake: "crown.yellow.plain" });
  assert.equal(model.needsSnake, false);

  model.profileLoadStatus = "error";
  assert.equal(model.needsSnake, false);
});

test("a saved profile or a saved game makes a player returning", function () {
  const newPlayer = signedInModel();
  newPlayer.receiveProfile(null);
  assert.equal(newPlayer.isReturningPlayer, null);
  newPlayer.receiveMatchHistory({});
  assert.equal(newPlayer.isReturningPlayer, false);

  const withGames = signedInModel();
  withGames.receiveProfile(null);
  withGames.receiveMatchHistory({ one: GAME });
  assert.equal(withGames.isReturningPlayer, true);

  const withProfile = signedInModel();
  withProfile.receiveProfile(SAVED);
  assert.equal(withProfile.isReturningPlayer, true);

  // A history that couldn't load must not keep a player waiting.
  const withoutHistory = signedInModel();
  withoutHistory.receiveProfile(null);
  withoutHistory.setMatchHistoryStatus("error");
  assert.equal(withoutHistory.isReturningPlayer, false);
});

test("one save keeps the name and the snake", function () {
  const model = signedInModel();
  model.receiveProfile(SAVED);
  model.pickSnakePart("hat", "party");
  model.pickSnakeColor("hat", "pink");
  model.pickSnakePattern("hat", "stars");
  model.saveSnake(" Ada Pilot ");
  assert.equal(model.profile.displayName, "Ada Pilot");
  assert.deepEqual(snakeFromText(model.profile.snake).hat, { id: "party", color: "pink", pattern: "stars" });
  assert.equal(model.needsSnake, false);
});

test("a colour or a pattern the part can't have changes nothing", function () {
  const model = signedInModel();
  model.receiveProfile(SAVED);
  model.pickSnakePart("hat", "none");
  model.pickSnakeColor("hat", "red");
  model.pickSnakePattern("hat", "dots");
  assert.deepEqual({ ...model.snakeDraft.hat }, { id: "none" });
});

test("changing a snake starts from the saved one, and leaving keeps it", function () {
  const model = signedInModel();
  const snake = "crown.yellow.plain,shades.ink,smile.ink,plain,chain.yellow";
  model.receiveProfile({ ...SAVED, snake });
  model.openSnakeMaker();
  assert.equal(model.snakeMakerOpen, true);
  assert.equal(model.snakeDraft.hat.id, "crown");
  model.shuffleSnake();
  model.closeSnakeMaker();
  assert.equal(model.profile.snake, snake);

  model.openSnakeMaker();
  assert.equal(model.snakeDraft.hat.id, "crown");
});

test("another account never gets the first player's snake", function () {
  const model = signedInModel();
  model.receiveProfile({ ...SAVED, snake: "crown.yellow.plain" });
  model.openSnakeMaker();
  model.setUser({ uid: "bo", name: "Bo" });
  assert.equal(model.snakeDraft, null);
  assert.equal(model.snakeMakerOpen, false);
});
