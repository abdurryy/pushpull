// View component: the match as a snake race to the trophy (#633). Each win moves a team's snake one step closer.
// It only draws: the score and how many wins the match needs come in as props.
import { useId } from "react";
import "./seriesRace.css";

// The picture is drawn in these units. The board around it clips the grid and the snakes at its edges.
const WIDTH = 1770;
const HEIGHT = 600;
// The space between each snake's start and the trophy, shared out between the wins the match needs.
const TRACK = 504;
const SNAKE_TOP = 208;
const SNAKE_HEIGHT = 184;
const HEAD_RADIUS = SNAKE_HEIGHT / 2;
const MIDDLE = SNAKE_TOP + HEAD_RADIUS;
// The snakes' tails and the grid reach this far past the board, so no window shape shows their ends.
const FAR = 3000;
const LETTER_X = { a: 62, b: 1708 };

function teamName(team) { return "Team " + team.toUpperCase(); }

// The x where a team's snake has its front after a number of wins. Team A runs right, Team B runs left.
function frontX(team, wins, step) {
  return team === "a" ? 137 + wins * step : 1633 - wins * step;
}

// The space a win still to get takes on the track, before the 6-unit inset of its dashed box.
function winBoxX(team, win, step) {
  return team === "a" ? 141 + (win - 1) * step : 1629 - win * step;
}

// The text in a dashed box gets smaller when more boxes share the track.
function winTextSize(winsNeeded) {
  if (winsNeeded <= 2) return 52;
  return winsNeeded === 3 ? 40 : 32;
}

// One dashed box for each win the team doesn't have yet. The snake covers the wins it has.
function WinBoxes({ team, wins, winsNeeded, step }) {
  const boxes = [];
  for (let win = wins + 1; win <= winsNeeded; win++) {
    const x = winBoxX(team, win, step);
    boxes.push(
      <g key={win}>
        <rect className="race-win-box" x={x + 6} y={SNAKE_TOP} width={step - 12} height={SNAKE_HEIGHT} rx={Math.min(40, step / 4)} />
        <text className="race-win-text" x={x + step / 2} y={MIDDLE} fontSize={winTextSize(winsNeeded)}>Win {win}</text>
      </g>
    );
  }
  return boxes;
}

// Three small arrows pointing the way the snake runs, centred on x.
function Scales({ x, direction }) {
  const tip = x + 9 * direction;
  const back = x - 9 * direction;
  function chevronCB(y) { return <polyline key={y} points={back + "," + (y - 18) + " " + tip + "," + y + " " + back + "," + (y + 18)} />; }
  return <g className="race-scales">{[254, 300, 346].map(chevronCB)}</g>;
}

// The scale groups behind the head, 90 units apart. A group that would touch the team letter is skipped.
function scaleGroups(team, front, hasLetter) {
  const direction = team === "a" ? 1 : -1;
  const groups = [];
  for (let back = 150; back < FAR; back += 90) {
    const x = front - back * direction;
    if (hasLetter && Math.abs(x - LETTER_X[team]) < 80) continue;
    groups.push(<Scales key={back} x={x} direction={direction} />);
  }
  return groups;
}

// The body runs from far off the board to a round front end, then the eyes, the scales and the team letter.
function Snake({ team, wins, step, slideIn }) {
  const direction = team === "a" ? 1 : -1;
  const front = frontX(team, wins, step);
  const neck = front - HEAD_RADIUS * direction;
  const tail = -FAR * direction + (team === "a" ? 0 : WIDTH);
  const sweep = team === "a" ? 1 : 0;
  const body = "M" + tail + " " + SNAKE_TOP + " H" + neck
    + " A" + HEAD_RADIUS + " " + HEAD_RADIUS + " 0 0 " + sweep + " " + neck + " " + (SNAKE_TOP + SNAKE_HEIGHT)
    + " H" + tail + " Z";
  const eyeX = front - 62 * direction;
  const pupilX = front - 49 * direction;
  const hasLetter = wins > 0;
  // The round winner's snake slides in from where it stood before this win, once (the CSS reads the step).
  const style = slideIn ? { "--race-slide-from": -step * direction + "px" } : undefined;
  return (
    <g className={"race-snake race-snake-" + team + (slideIn ? " race-snake-slide" : "")} style={style}>
      <path className="race-snake-body" d={body} />
      {scaleGroups(team, front, hasLetter)}
      {hasLetter && <text className="race-letter" x={LETTER_X[team]} y={332} fontSize={96}>{team.toUpperCase()}</text>}
      <circle className="race-eye" cx={eyeX} cy={260} r={31} />
      <circle className="race-eye" cx={eyeX} cy={340} r={31} />
      <circle className="race-pupil" cx={pupilX} cy={260} r={15} />
      <circle className="race-pupil" cx={pupilX} cy={340} r={15} />
    </g>
  );
}

// The race in words for screen readers: "Team A has 1 of 2 wins. Team B has 0 of 2 wins."
function raceLabel(score, winsNeeded) {
  function teamTextCB(team) { return teamName(team) + " has " + score[team] + " of " + winsNeeded + " wins."; }
  return ["a", "b"].map(teamTextCB).join(" ");
}

// winner names the team that just won a round, so only its snake moves. A draw moves nothing.
export function SeriesRace({ score, winsNeeded, winner }) {
  const step = TRACK / winsNeeded;
  // The gallery shows several races on one page, so each grid pattern needs its own id. React's ids contain
  // punctuation that url(#…) can't read, so only letters and digits are kept.
  const gridId = "race-grid-" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <div className="race">
      <svg className="race-picture" viewBox={"0 0 " + WIDTH + " " + HEIGHT} preserveAspectRatio="xMidYMid meet"
        role="img" aria-label={raceLabel(score, winsNeeded)}>
        <defs>
          {/* One grid cell: half of each edge line (the next cell draws the other half) and a dot in the middle. */}
          <pattern id={gridId} x={-615} y={0} width={100} height={100} patternUnits="userSpaceOnUse">
            <path className="race-grid-line" d="M0 0 H100 M0 100 H100 M0 0 V100 M100 0 V100" />
            <circle className="race-grid-dot" cx={50} cy={50} r={4.5} />
          </pattern>
        </defs>
        <rect x={-FAR} y={-FAR} width={WIDTH + 2 * FAR} height={HEIGHT + 2 * FAR} fill={"url(#" + gridId + ")"} />
        <rect className="race-trophy" x={715} y={130} width={340} height={340} rx={56} />
        <text className="race-trophy-icon" x={885} y={300} fontSize={240} translate="no">emoji_events</text>
        <WinBoxes team="a" wins={score.a} winsNeeded={winsNeeded} step={step} />
        <WinBoxes team="b" wins={score.b} winsNeeded={winsNeeded} step={step} />
        <Snake team="a" wins={score.a} step={step} slideIn={winner === "a"} />
        <Snake team="b" wins={score.b} step={step} slideIn={winner === "b"} />
      </svg>
    </div>
  );
}
