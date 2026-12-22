// Rules regressions: Switcheroo changes steering while the shared board still decides the result.
import assert from "node:assert/strict";
import { test } from "node:test";
import { stepRound, timeOutRound } from "../src/model/doubleSnakeRules.js";
import { makeDemoModel } from "../src/model/DemoModel.js";
import { DOUBLE_SNAKE, SWITCHEROO } from "../src/model/roundModes.js";
import {
  createSwitcherooRound, FLIP_INTERVAL_TICKS, FLIP_WARNING_TICKS, stepSwitcherooRound, switcherooPhase,
} from "../src/model/switcherooRules.js";

const random = () => 0;

test("both teams get a warning before alternating seats, with a neutral start on replay", () => {
  const round = createSwitcherooRound(undefined, random);
  const firstFlip = FLIP_INTERVAL_TICKS;
  const warning = firstFlip - FLIP_WARNING_TICKS;
  for (const team of ["a", "b"]) {
    assert.equal(switcherooPhase(round, team, warning - 1).warningSeat, null);
    assert.deepEqual(switcherooPhase(round, team, warning), {
      activeSeat: null, warningSeat: 0, switchAtTick: firstFlip,
    });
    assert.equal(switcherooPhase(round, team, firstFlip).activeSeat, 0);
    assert.equal(switcherooPhase(round, team, 2 * firstFlip - FLIP_WARNING_TICKS).warningSeat, 1);
    assert.equal(switcherooPhase(round, team, 2 * firstFlip).activeSeat, 1);
    assert.equal(switcherooPhase(round, team, 3 * firstFlip).activeSeat, 0);
    assert.equal(switcherooPhase(createSwitcherooRound(undefined, random), team, 0).activeSeat, null);
  }
});

test("only the selected seats' directions are flipped before the sticks combine", () => {
  const round = createSwitcherooRound(undefined, random);
  const raw = ["left", "right", "right", "left"];
  const firstFlip = stepSwitcherooRound(round, { inputs: raw, tick: FLIP_INTERVAL_TICKS, random });
  assert.equal(firstFlip.a.body[0].x, round.a.body[0].x + 1);
  assert.equal(firstFlip.b.body[0].x, round.b.body[0].x - 1);
  assert.deepEqual(raw, ["left", "right", "right", "left"]);

  const secondFlip = stepSwitcherooRound(round, { inputs: ["right", "left", "left", "right"], tick: 2 * FLIP_INTERVAL_TICKS, random });
  assert.deepEqual(secondFlip.a.body[0], firstFlip.a.body[0]);
  assert.deepEqual(secondFlip.b.body[0], firstFlip.b.body[0]);

  const vertical = ["up", "down", "down", "up"];
  const firstVertical = stepSwitcherooRound(round, { inputs: vertical, tick: FLIP_INTERVAL_TICKS, random });
  assert.equal(firstVertical.a.body[0].y, round.a.body[0].y + 1);
  assert.equal(firstVertical.b.body[0].y, round.b.body[0].y - 1);
  const secondVertical = stepSwitcherooRound(round, { inputs: vertical, tick: 2 * FLIP_INTERVAL_TICKS, random });
  assert.equal(secondVertical.a.body[0].y, round.a.body[0].y - 1);
  assert.equal(secondVertical.b.body[0].y, round.b.body[0].y + 1);
  assert.deepEqual(vertical, ["up", "down", "down", "up"]);

  const sameVertical = stepSwitcherooRound(round, { inputs: ["up", "up", "down", "down"], tick: FLIP_INTERVAL_TICKS, random });
  assert.deepEqual(sameVertical.a.body, round.a.body);
  assert.deepEqual(sameVertical.b.body, round.b.body);
});

test("matching raw sticks can cancel and Double Snake still treats them as agreement", () => {
  const round = createSwitcherooRound(undefined, random);
  const inputs = ["right", "right", "left", "left"];
  const switched = stepSwitcherooRound(round, { inputs, tick: FLIP_INTERVAL_TICKS, random });
  assert.deepEqual(switched.a.body, round.a.body);
  assert.deepEqual(switched.b.body, round.b.body);
  const regular = stepRound(round, inputs, random);
  assert.equal(regular.a.body[0].x, round.a.body[0].x + 1);
  assert.equal(regular.b.body[0].x, round.b.body[0].x - 1);
});

test("Switcheroo blocks the reversed direction even after transforming the sticks", () => {
  const round = createSwitcherooRound({ a: 2, b: 3 }, random);
  const tick = FLIP_INTERVAL_TICKS;
  const stopped = stepSwitcherooRound(round, { inputs: ["right", "left", "left", "right"], tick, random });
  assert.deepEqual(stopped.a, round.a);
  assert.deepEqual(stopped.b, round.b);
  assert.equal(stopped.outcome, null);
  assert.deepEqual(stopped.score, round.score);
});

test("the board shows agreement after applying the announced flip", () => {
  const game = makeDemoModel();
  game.startRound(SWITCHEROO, null);
  for (let tick = 0; tick < FLIP_INTERVAL_TICKS; tick += 1) game.tick();
  game.changeKey("KeyA", true);
  game.changeKey("KeyH", true);
  assert.deepEqual(game.teamInputs.a, ["right", "right"]);
  assert.equal(game.teamACancelled, false);
  assert.equal(game.boardSnakes[0].looking, "right");
});

test("the host publishes the current and upcoming seats only for a live Switcheroo round", () => {
  const game = makeDemoModel();
  assert.equal(game.startRound(SWITCHEROO, null), true);
  assert.equal(game.actionSnapshot.switcherooCue.a.activeSeat, null);
  const warning = FLIP_INTERVAL_TICKS - FLIP_WARNING_TICKS;
  for (let tick = 0; tick < warning; tick += 1) game.tick();
  assert.equal(game.actionSnapshot.switcherooCue.a.warningSeat, 0);
  assert.equal(game.switcherooDisplay.a.warningSeconds, 2);
  assert.equal(game.actionSnapshot.switcherooCue.a.warningSeconds, undefined);
  game.tick();
  game.tick();
  assert.equal(game.switcherooDisplay.a.warningSeconds, 1);
  assert.equal(game.actionSnapshot.switcherooCue.a.switchAtTick, FLIP_INTERVAL_TICKS);
  for (let tick = warning + 2; tick < FLIP_INTERVAL_TICKS; tick += 1) game.tick();
  assert.equal(game.actionSnapshot.switcherooCue.b.activeSeat, 0);
  assert.equal(game.actionSnapshot.switcherooCue.b.warningSeat, null);
  assert.equal(game.switcherooDisplay.b.warningSeconds, null);
  game.leaveDemo();
  assert.equal(game.startRound(DOUBLE_SNAKE, null), true);
  assert.equal(game.actionSnapshot.switcherooCue, undefined);
});
