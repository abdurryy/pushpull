// Rules regressions: Switcheroo changes steering while the shared board still decides the result.
import assert from "node:assert/strict";
import { test } from "node:test";
import { stepRound, timeOutRound } from "../src/model/doubleSnakeRules.js";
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

test("only the selected seats' horizontal directions are flipped before the sticks combine", () => {
  const round = createSwitcherooRound(undefined, random);
  const raw = ["left", "right", "right", "left"];
  const firstFlip = stepSwitcherooRound(round, { inputs: raw, tick: FLIP_INTERVAL_TICKS, random });
  assert.equal(firstFlip.a.body[0].x, round.a.body[0].x + 1);
  assert.equal(firstFlip.b.body[0].x, round.b.body[0].x - 1);
  assert.deepEqual(raw, ["left", "right", "right", "left"]);

  const secondFlip = stepSwitcherooRound(round, { inputs: ["right", "left", "left", "right"], tick: 2 * FLIP_INTERVAL_TICKS, random });
  assert.deepEqual(secondFlip.a.body[0], firstFlip.a.body[0]);
  assert.deepEqual(secondFlip.b.body[0], firstFlip.b.body[0]);

  const vertical = stepSwitcherooRound(round, { inputs: ["up", null, "down", null], tick: FLIP_INTERVAL_TICKS, random });
  assert.equal(vertical.a.body[0].y, round.a.body[0].y - 1);
  assert.equal(vertical.b.body[0].y, round.b.body[0].y + 1);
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

test("steering into a neck still awards the other team a point, and simultaneous crashes tie", () => {
  const round = createSwitcherooRound({ a: 2, b: 3 }, random);
  const tick = FLIP_INTERVAL_TICKS;
  const crash = stepSwitcherooRound(round, { inputs: ["right", null, null, null], tick, random });
  assert.deepEqual(crash.endCause, { kind: "crash", teams: { a: "self", b: null } });
  assert.equal(crash.outcome, "b");
  assert.deepEqual(crash.score, { a: 2, b: 4 });

  const tie = stepSwitcherooRound(round, { inputs: ["right", null, "left", null], tick, random });
  assert.equal(tie.outcome, "tie");
  assert.deepEqual(tie.score, round.score);
  assert.equal(timeOutRound(round).outcome, "tie");
  assert.equal(timeOutRound({ ...round, a: { ...round.a, growth: 1 } }).outcome, "a");
});
