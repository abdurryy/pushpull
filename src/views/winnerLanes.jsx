// View component: the board on the round winner screen (#635), with both teams' snakes lying side by side.
// It only draws. The words come from winnerCopy.js, and all sizes are SVG units on a 1728 by 528 board.
import { lanesLabel } from "./winnerCopy.js";
import "./roundWinnerView.css";

const CELL = 132;
const LANE_Y = { a: 132, b: 396 };
// The longest snake stops here, so its number, words and trophy still fit beside it.
const LONGEST = 1056;
const LONGEST_HOLD = 792;
// A shorter snake has no room for both its letter and its eyes.
const SHORTEST = 330;
// The grid is bigger than the board, so it also reaches the edges in very wide and very tall windows.
const GRID_COLUMNS = Array.from({ length: 25 }, function columnCB(_, index) { return index; });
const GRID_ROWS = Array.from({ length: 10 }, function rowCB(_, index) { return index - 3; });

function snakeWidth(unit, value, longest) {
  if (unit === "tiles" && longest <= 9) return value * CELL;
  if (unit === "tiles") return LONGEST * value / longest;
  if (unit === "crash") return LONGEST * value / Math.max(8, longest);
  // Nobody held the apple: 0 of 1 instead of 0 of 0.
  if (unit === "seconds") return LONGEST_HOLD * value / (longest || 1);
  // Apples and checkpoints: five wins the round.
  return LONGEST * value / 5;
}

function Grid() {
  return (
    <>
      <g stroke="var(--color-board-dot)" strokeOpacity=".32" strokeWidth="3">
        {GRID_COLUMNS.map(function columnLineCB(column) { return <path key={column} d={"M" + column * CELL + " -396V924"} />; })}
        {GRID_ROWS.map(function rowLineCB(row) { return <path key={row} d={"M0 " + row * CELL + "H3300"} />; })}
      </g>
      <g fill="var(--color-board-dot)">
        {GRID_ROWS.map(function dotRowCB(row) {
          return GRID_COLUMNS.map(function dotCB(column) {
            return <circle key={column + " " + row} cx={(column + 0.5) * CELL} cy={(row + 0.5) * CELL} r="6" />;
          });
        })}
      </g>
    </>
  );
}

// The pattern on the snake's back: a column of three chevrons, then a column of two, in every cell behind the face.
function Scales({ y, width, color }) {
  const chevrons = [];
  function addColumn(x, offsets) {
    if (x >= width - 130) return;
    offsets.forEach(function addChevronCB(offset) { chevrons.push("M" + (x - 7) + " " + (y + offset - 9) + "l14 9l-14 9"); });
  }
  for (let x = 170; x < width - 130; x += CELL) {
    addColumn(x, [-30, 0, 30]);
    addColumn(x + 61, [-15, 15]);
  }
  return (
    <path d={chevrons.join("")} fill="none" stroke={color} strokeOpacity=".4" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  );
}

function Eye({ x, y, crashed }) {
  return (
    <>
      <circle cx={x} cy={y} r="19" fill="var(--color-surface)" />
      {crashed
        ? <path d={"M" + (x - 9) + " " + (y - 9) + "l18 18m0 -18l-18 18"} stroke="var(--color-ink)" strokeWidth="7" strokeLinecap="round" />
        : <circle cx={x + 7} cy={y} r="10" fill="var(--color-ink)" />}
    </>
  );
}

function Snake({ team, y, width, crashed }) {
  const ink = "var(--color-team-" + team + "-ink)";
  return (
    <>
      <path d={"M0 " + (y - 55) + "H" + (width - 55) + "a55 55 0 0 1 0 110H0Z"} fill={"var(--color-team-" + team + ")"} />
      <text x="46" y={y} fontFamily="var(--font-display)" fontWeight="var(--weight-display)" fontSize="60" fill={ink}
        dominantBaseline="central">{team.toUpperCase()}</text>
      <Scales y={y} width={width} color={ink} />
      <Eye x={width - 33} y={y - 24} crashed={crashed} />
      <Eye x={width - 33} y={y + 24} crashed={crashed} />
    </>
  );
}

function Trophy({ x, y, radius }) {
  return (
    <>
      <circle cx={x} cy={y} r={radius} fill="var(--color-ink)" />
      <text className="winner-trophy" x={x} y={y} fontSize={radius * 1.15} fill="var(--color-surface)" textAnchor="middle"
        dominantBaseline="central" translate="no">emoji_events</text>
    </>
  );
}

function CountBeside({ y, width, beside, won, draw }) {
  return (
    <>
      <text x={width + 48} y={y} fill="var(--color-ink)" dominantBaseline="central">
        <tspan fontFamily="var(--font-display)" fontWeight="var(--weight-display)" fontSize={won || draw ? 120 : 96}>{beside.number}</tspan>
        <tspan dx="20" fontWeight="var(--weight-bold)" fontSize="48">{beside.unit}</tspan>
      </text>
      {won && <Trophy x={1618} y={y} radius={66} />}
    </>
  );
}

function WordsBeside({ y, width, words, won }) {
  return (
    <>
      {won && <Trophy x={width + 86} y={y} radius={52} />}
      <text x={width + (won ? 166 : 46)} y={y} fontWeight="var(--weight-bold)" fontSize="60" fill="var(--color-ink)"
        dominantBaseline="central">{words}</text>
    </>
  );
}

// compared says what the round measured (comparedInRound), beside holds the text next to each snake (besideSnake).
export function WinnerLanes({ winner, compared, beside }) {
  const { unit, values, crashed } = compared;
  const longest = Math.max(values.a, values.b);

  function renderLaneCB(team) {
    const y = LANE_Y[team];
    const width = Math.max(SHORTEST, snakeWidth(unit, values[team], longest));
    const won = winner === team;
    return (
      <g key={team}>
        <Snake team={team} y={y} width={width} crashed={crashed.includes(team)} />
        {beside[team].words
          ? <WordsBeside y={y} width={width} words={beside[team].words} won={won} />
          : <CountBeside y={y} width={width} beside={beside[team]} won={won} draw={!winner} />}
      </g>
    );
  }

  return (
    <div className="winner-board">
      <svg viewBox="0 0 1728 528" preserveAspectRatio="xMinYMid meet" role="img" aria-label={lanesLabel(beside)}>
        <Grid />
        {["a", "b"].map(renderLaneCB)}
      </svg>
    </div>
  );
}
