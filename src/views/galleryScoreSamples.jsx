// View for the component gallery: one board per scoring effect (#669), for either team, with a button for every case.
import { useEffect, useState } from "react";
import { GameBoard } from "./gameBoard.jsx";

const STEPS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const MIRRORED_HEADING = { left: "right", right: "left", up: "up", down: "down" };
const RESTING_B = { team: "b", heading: "left", body: [{ x: 13, y: 7 }, { x: 14, y: 7 }, { x: 15, y: 7 }] };

function cellBehind(cell, heading, steps) {
  return { x: cell.x - STEPS[heading].x * steps, y: cell.y - STEPS[heading].y * steps };
}

function straightSnake(heading, head, length) {
  const body = Array.from({ length }, function cellCB(_, index) { return cellBehind(head, heading, index); });
  return { team: "a", heading, body };
}

// The boards before and after the tick that scores. Each is what the model would send: the claimed checkpoint is
// already gone from the board after it.
function coinBoards({ spot }) {
  const next = { x: 2, y: 6, team: "a", label: "A2" };
  return {
    before: { checkpoints: [{ ...spot, team: "a", label: "A1", active: true }, { ...next, active: false }] },
    after: { checkpoints: [{ ...next, active: true }] },
    events: [{ kind: "checkpoint", label: "A1" }],
  };
}

// The hot apple goes from the floor, or from the end of the hook's line, to the ring of the snake that took it.
function fireBoards({ spot, ability }) {
  const floor = ability?.apple ?? spot;
  return {
    before: { apples: [{ x: floor.x, y: floor.y, kind: "hot" }] },
    after: { apples: [], appleHold: { team: "a", ticksLeft: 6, limit: 6 } },
    events: [{ kind: "grab" }],
  };
}

// The fifth apple also makes the snake one cell longer and keeps its burst.
function fiveApplesBoards({ spot, ability }) {
  const floor = ability?.apple ?? spot;
  return {
    before: { apples: [{ x: floor.x, y: floor.y }] },
    after: { apples: [] },
    events: [{ kind: "eat" }, { kind: "five" }],
  };
}

function fiveCheckpointsBoards({ spot }) {
  return {
    before: { checkpoints: [{ ...spot, team: "a", label: "A5", active: true }] },
    after: { checkpoints: [] },
    events: [{ kind: "five", labels: ["A1", "A2", "A3", "A4", "A5"] }],
  };
}

// Every case is Team A's, with the head where it ends up. Team B gets the same case mirrored.
const SCORE_SAMPLES = [
  {
    id: "coin", title: "Claiming a checkpoint", boards: coinBoards,
    text: "The checkpoint flips up like a coin towards the team's own side and bursts. The next one pops once.",
    cases: [
      { id: "drive", label: "Drive over", heading: "down", head: { x: 6, y: 4 } },
      { id: "both", label: "Both teams", heading: "down", head: { x: 7, y: 4 }, both: true },
      { id: "top", label: "Near the top", heading: "up", head: { x: 6, y: 2 } },
      { id: "dash", label: "With Dash", heading: "down", head: { x: 6, y: 5 }, by: "dash" },
      { id: "reach", label: "With Reach", heading: "down", head: { x: 6, y: 4 }, by: "reach" },
    ],
  },
  {
    id: "fire", title: "Grabbing the hot apple", boards: fireBoards,
    text: "The apple hops up to its ring, and the ring burns in the team's colour for a moment.",
    cases: [
      { id: "drive", label: "Drive over", heading: "right", head: { x: 6, y: 4 } },
      { id: "down", label: "Driving down", heading: "down", head: { x: 6, y: 4 } },
      { id: "top", label: "On the top row", heading: "right", head: { x: 6, y: 0 } },
      { id: "second", label: "On the second row", heading: "right", head: { x: 6, y: 1 } },
      { id: "dash", label: "With Dash", heading: "right", head: { x: 6, y: 4 }, by: "dash" },
      { id: "hook", label: "With Hook", heading: "right", head: { x: 6, y: 4 }, by: "hook" },
    ],
  },
  {
    id: "five-apples", title: "The fifth apple", boards: fiveApplesBoards,
    text: "All five apples pop out of the head one by one and then jump once. The board stays up for 1.2 seconds.",
    cases: [
      { id: "drive", label: "Drive over", heading: "right", head: { x: 6, y: 5 }, length: 6 },
      { id: "top", label: "Near the top", heading: "right", head: { x: 6, y: 1 }, length: 6 },
      { id: "edge", label: "Beside a side wall", heading: "left", head: { x: 0, y: 5 }, length: 6 },
      { id: "hook", label: "With Hook", heading: "right", head: { x: 6, y: 5 }, length: 6, by: "hook" },
    ],
  },
  {
    id: "five-checkpoints", title: "The fifth checkpoint", boards: fiveCheckpointsBoards,
    text: "All five labels pop out of the head one by one and then jump once. There is no coin this time.",
    cases: [
      { id: "drive", label: "Drive over", heading: "left", head: { x: 4, y: 6 } },
      { id: "both", label: "Both teams", heading: "left", head: { x: 4, y: 6 }, both: true },
      { id: "dash", label: "With Dash", heading: "left", head: { x: 4, y: 6 }, by: "dash" },
      { id: "reach", label: "With Reach", heading: "left", head: { x: 4, y: 6 }, by: "reach" },
    ],
  },
];

// One case as two boards: the tick before the pickup, and the tick with the pickup and its events.
function buildCase(sample, chosen, actionEvent) {
  const { heading, head, by, length = 3 } = chosen;
  const start = straightSnake(heading, cellBehind(head, heading, by === "dash" ? 2 : 1), length);
  const ability = by && actionEvent(by, "a", start.body);
  const spot = by === "reach" ? ability.target : head;
  const { before, after, events } = sample.boards({ ...chosen, spot, ability });
  const scored = events.map(function addPlaceCB(event) { return { ...event, team: "a", ...spot, by }; });
  return {
    before: { ...before, snakes: [start], effects: [] },
    after: { ...after, snakes: [straightSnake(heading, head, length)], effects: ability ? [ability, ...scored] : scored },
  };
}

// The same board turned left to right, with Team A's things handed to Team B.
function mirrorBoard(board, columns) {
  function mirrorCB(item) {
    return {
      ...item, team: "b", x: columns - 1 - item.x,
      ...(item.heading && { heading: MIRRORED_HEADING[item.heading] }),
      ...(item.direction && { direction: MIRRORED_HEADING[item.direction] }),
      ...(item.side && { side: MIRRORED_HEADING[item.side] }),
      ...(item.body && { body: item.body.map(mirrorCellCB) }),
      ...(item.target && { target: mirrorCellCB(item.target) }),
      ...(item.apple && { apple: mirrorCellCB(item.apple), to: mirrorCellCB(item.to) }),
      ...(item.labels && { labels: item.labels.map(function labelCB(label) { return label.replace("A", "B"); }) }),
      ...(item.label && { label: item.label.replace("A", "B") }),
    };
  }
  function mirrorCellCB({ x, y }) { return { x: columns - 1 - x, y }; }
  return {
    snakes: board.snakes.map(mirrorCB),
    checkpoints: board.checkpoints?.map(mirrorCB),
    apples: board.apples?.map(mirrorCB),
    appleHold: board.appleHold && { ...board.appleHold, team: "b" },
    effects: board.effects.map(mirrorCB),
  };
}

function joinBoards(first, second) {
  return {
    snakes: [...first.snakes, ...second.snakes],
    checkpoints: [...(first.checkpoints ?? []), ...(second.checkpoints ?? [])],
    effects: [...first.effects, ...second.effects],
  };
}

// Both teams at once, or one team with the other resting in its corner.
function boardFor(board, both, team, columns) {
  if (both) return joinBoards(board, mirrorBoard(board, columns));
  const withRival = { ...board, snakes: [...board.snakes, RESTING_B] };
  if (team === "a") return withRival;
  const [resting] = mirrorBoard({ snakes: [RESTING_B], effects: [] }, columns).snakes;
  const mirrored = mirrorBoard(board, columns);
  return { ...mirrored, snakes: [...mirrored.snakes, { ...resting, team: "a" }] };
}

// A replay starts on a fresh board that shows the tick before. One tick later comes the pickup, so the snake glides into it.
function ScoreSample(props) {
  const { sample } = props;
  const [playing, setPlaying] = useState({ id: sample.cases[0].id, run: 0, scored: false });
  const chosen = sample.cases.find(function isPlayingCB({ id }) { return id === playing.id; });
  const boards = buildCase(sample, chosen, props.actionEvent);
  const board = boardFor(playing.scored ? boards.after : boards.before, chosen.both, props.team, props.columns);
  const effects = board.effects.map(function addIdCB(effect, index) { return { ...effect, id: playing.run * 10 + index }; });

  function scoreAfterATickACB() {
    if (!playing.run) return undefined;
    const timer = setTimeout(function scoreACB() { setPlaying(function scoredCB(now) { return { ...now, scored: true }; }); }, props.tickMs);
    return function stopACB() { clearTimeout(timer); };
  }
  useEffect(scoreAfterATickACB, [playing.run]);

  function playACB(event) { setPlaying({ id: event.currentTarget.dataset.case, run: playing.run + 1, scored: false }); }

  function renderCaseCB({ id, label }) {
    return <button className="button button-secondary" key={id} type="button" data-case={id} onClick={playACB}>{label}</button>;
  }

  return (
    <figure className="gallery-crash">
      <GameBoard key={playing.run} columns={props.columns} rows={props.rows} tickMs={props.tickMs} inputs={{}}
        {...board} effects={effects} label={sample.title + ". " + sample.text} />
      <figcaption>
        <strong>{sample.title}</strong> {sample.text}
      </figcaption>
      <div className="gallery-row" role="group" aria-label={"Play: " + sample.title}>{sample.cases.map(renderCaseCB)}</div>
    </figure>
  );
}

export function GalleryScoreSamples(props) {
  const [team, setTeam] = useState("a");

  function teamClickACB(event) { setTeam(event.currentTarget.dataset.team); }

  function renderTeamButtonCB(id) {
    return (
      <button className="button button-secondary" key={id} type="button" data-team={id} aria-pressed={team === id}
        onClick={teamClickACB}>{"Team " + id.toUpperCase()}</button>
    );
  }
  function renderSampleCB(sample) {
    return <ScoreSample key={sample.id + team} sample={sample} team={team} columns={props.columns} rows={props.rows}
      tickMs={props.tickMs} actionEvent={props.actionEvent} />;
  }

  return (
    <section className="gallery-section" aria-labelledby="gallery-scoring">
      <h3 id="gallery-scoring">Scoring effects</h3>
      <p className="gallery-note">
        Press a case to play it. The effect waits until the head touches the pickup, or until the line or glove is back.
        With reduced motion each board shows the still picture.
      </p>
      <div className="gallery-row" role="group" aria-label="Scoring team">
        {["a", "b"].map(renderTeamButtonCB)}
      </div>
      <div className="gallery-columns">{SCORE_SAMPLES.map(renderSampleCB)}</div>
    </section>
  );
}
