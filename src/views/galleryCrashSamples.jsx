// View for the component gallery: one small board per kind of crash (#664), for either team, with a button to replay it.
import { useState } from "react";
import { GameBoard } from "./gameBoard.jsx";

const START_A = [{ x: 3, y: 4 }, { x: 2, y: 4 }, { x: 1, y: 4 }];
const RESTING_B = { team: "b", heading: "left", body: [{ x: 12, y: 6 }, { x: 13, y: 6 }, { x: 14, y: 6 }] };
const CLOSED_ONCE = { left: 1, top: 1, right: 14, bottom: 7 };

// Each sample is drawn for Team A and mirrored for Team B. snakes is the board after the crash, and each crash is the
// event the model sends. When the round goes on, the crashed snake is already back at its start.
const CRASH_SAMPLES = [
  {
    id: "wall", title: "The wall", text: "The wall cracks where the head hit. The round goes on.",
    snakes: [{ team: "a", heading: "right", body: START_A, frozenTicks: 3 }, RESTING_B],
    crashes: [{ team: "a", cause: "wall", heading: "up", body: [{ x: 7, y: 0 }, { x: 7, y: 1 }, { x: 7, y: 2 }, { x: 7, y: 3 }, { x: 8, y: 3 }] }],
  },
  {
    id: "rival", title: "The other snake", text: "BONK where the head hit the other snake. The round ends.",
    snakes: [
      { team: "a", heading: "right", crashed: true, body: [{ x: 8, y: 4 }, { x: 7, y: 4 }, { x: 6, y: 4 }, { x: 5, y: 4 }, { x: 4, y: 4 }] },
      { team: "b", heading: "up", body: [{ x: 9, y: 2 }, { x: 9, y: 3 }, { x: 9, y: 4 }, { x: 9, y: 5 }, { x: 9, y: 6 }] },
    ],
    crashes: [{ team: "a", cause: "rival", heading: "right", endsRound: true }],
  },
  {
    id: "headOn", title: "Head-on", text: "A dark star between the heads, because both crashed. The round ends in a tie.",
    snakes: [
      { team: "a", heading: "right", crashed: true, body: [{ x: 6, y: 4 }, { x: 5, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }] },
      { team: "b", heading: "left", crashed: true, body: [{ x: 8, y: 4 }, { x: 9, y: 4 }, { x: 10, y: 4 }, { x: 11, y: 4 }, { x: 12, y: 4 }] },
    ],
    crashes: [
      { team: "a", cause: "headOn", heading: "right", endsRound: true },
      { team: "b", cause: "headOn", heading: "left", endsRound: true },
    ],
  },
  {
    id: "self", title: "Yourself", text: "A speech bubble with ?! beside the head. The round ends.",
    snakes: [{
      team: "a", heading: "down", crashed: true,
      body: [{ x: 5, y: 3 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 7, y: 2 }, { x: 7, y: 3 }, { x: 7, y: 4 }, { x: 6, y: 4 }, { x: 5, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }],
    }, RESTING_B],
    crashes: [{ team: "a", cause: "self", heading: "down", endsRound: true }],
  },
  {
    id: "tail", title: "Closing Walls catches the tail", text: "The new wall cracks where it crosses the body. The round goes on.",
    safeArea: CLOSED_ONCE,
    snakes: [{ team: "a", heading: "right", body: START_A, frozenTicks: 3 }, RESTING_B],
    crashes: [{ team: "a", cause: "wall", heading: "right", body: [{ x: 3, y: 3 }, { x: 2, y: 3 }, { x: 1, y: 3 }, { x: 0, y: 3 }, { x: 0, y: 4 }] }],
  },
  {
    id: "still", title: "Closing Walls catches a snake that stands still", text: "The new wall cracks beside the head. The round goes on.",
    safeArea: CLOSED_ONCE,
    snakes: [{ team: "a", heading: "right", body: START_A, frozenTicks: 3 }, RESTING_B],
    crashes: [{ team: "a", cause: "wall", heading: "left", body: [{ x: 7, y: 0 }, { x: 8, y: 0 }, { x: 9, y: 0 }, { x: 10, y: 0 }] }],
  },
];

const MIRRORED_HEADING = { left: "right", right: "left", up: "up", down: "down" };

// Team B's version: the same board turned left to right, with the two teams swapped.
function mirrorSample(sample, columns) {
  function cellCB({ x, y }) { return { x: columns - 1 - x, y }; }
  function teamOf(team) { return team === "a" ? "b" : "a"; }
  function snakeCB(snake) {
    return { ...snake, team: teamOf(snake.team), heading: MIRRORED_HEADING[snake.heading], body: snake.body.map(cellCB) };
  }
  function crashCB(crash) {
    return { ...crash, team: teamOf(crash.team), heading: MIRRORED_HEADING[crash.heading], body: crash.body?.map(cellCB) };
  }
  return { ...sample, snakes: sample.snakes.map(snakeCB), crashes: sample.crashes.map(crashCB) };
}

// The crash events for one replay. A crash without its own body happened where its snake is on the board.
function crashEvents(sample, run) {
  return sample.crashes.map(function eventCB(crash, index) {
    const body = crash.body ?? sample.snakes.find(function crashedSnakeCB(snake) { return snake.team === crash.team; }).body;
    return { ...crash, kind: "crash", body, ...body[0], endsRound: Boolean(crash.endsRound), id: run * 10 + index };
  });
}

function CrashSample(props) {
  const [run, setRun] = useState(0);
  const sample = props.team === "b" ? mirrorSample(props.sample, props.columns) : props.sample;
  // Before the first replay the board shows the snakes as they were, without crossed eyes.
  function notCrashedCB(snake) { return { ...snake, crashed: false }; }
  const snakes = run ? sample.snakes : sample.snakes.map(notCrashedCB);

  function replayACB() { setRun(run + 1); }

  return (
    <figure className="gallery-crash">
      <GameBoard columns={props.columns} rows={props.rows} snakes={snakes} apples={[]} safeArea={sample.safeArea}
        effects={run ? crashEvents(sample, run) : []} inputs={{}} tickMs={props.tickMs}
        label={sample.title + ". " + sample.text} />
      <figcaption>
        <strong>{sample.title}</strong> {sample.text}
      </figcaption>
      <button className="button button-secondary" type="button" onClick={replayACB}>Play crash</button>
    </figure>
  );
}

export function GalleryCrashSamples(props) {
  const [team, setTeam] = useState("a");

  function teamClickACB(event) { setTeam(event.currentTarget.dataset.team); }

  function renderTeamButtonCB(id) {
    return (
      <button className="button button-secondary" key={id} type="button" data-team={id} aria-pressed={team === id}
        onClick={teamClickACB}>{"Team " + id.toUpperCase()}</button>
    );
  }
  function renderSampleCB(sample) {
    return <CrashSample key={sample.id + team} sample={sample} team={team} columns={props.columns} rows={props.rows} tickMs={props.tickMs} />;
  }

  return (
    <section className="gallery-section" aria-labelledby="gallery-crashes">
      <h3 id="gallery-crashes">Crash effects</h3>
      <p className="gallery-note">
        Each crash has its own effect. When the round goes on, the crashed snake shrinks away and pops up at its start.
        When the round ends, the last picture stays until the results open. With reduced motion each board shows the still picture.
      </p>
      <div className="gallery-row" role="group" aria-label="Crashed team">
        {["a", "b"].map(renderTeamButtonCB)}
      </div>
      <div className="gallery-columns">{CRASH_SAMPLES.map(renderSampleCB)}</div>
    </section>
  );
}
