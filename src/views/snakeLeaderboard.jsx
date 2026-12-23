// View component: the top ten as one long snake. Number one's own face is the head, and the tail comes after the last row (#679).
import { SnakePortrait } from "./snakePortrait.jsx";
import { pointsText } from "./pointsCopy.js";
import { titleName } from "./titleCopy.js";
import "./snakeLeaderboard.css";

const PLAIN_FACE = { eyes: { id: "normal", color: "ink" }, mouth: { id: "smile", color: "ink" } };
const PALE_ROWS = 10;

function Head({ snake, body }) {
  // Only the face and the hat, so the neck runs on into the first row in one colour.
  return <div className="snake-row-head"><SnakePortrait snake={{ ...snake, skin: undefined }} shape="head" body={body} /></div>;
}

// The snake turns at the end of every row, so an odd number of rows ends on the left.
function Tail({ rows }) {
  return (
    <svg className="snake-tail" data-side={rows % 2 ? "left" : "right"} viewBox="0 0 128 44" aria-hidden="true">
      <path d="M80 0C74 20 44 33 0 39C62 50 128 40 128 0Z" />
    </svg>
  );
}

// The snake without players: while the leaderboard loads, and before anyone has played.
export function PaleSnake() {
  return (
    <div className="snake-board snake-board-pale" aria-hidden="true">
      <div className="snake-rows">
        {Array.from({ length: PALE_ROWS }, function paleRowCB(_, index) {
          return (
            <div className="snake-row" key={index}>
              {index === 0 && <Head snake={PLAIN_FACE} body="var(--color-sunken)" />}
              <div className="snake-row-content" />
            </div>
          );
        })}
      </div>
      <Tail rows={PALE_ROWS} />
    </div>
  );
}

// rows: [{ id, displayName, snake, score, title }], the best first. Only the top three have a title.
export function SnakeLeaderboard({ rows, ownId }) {
  function renderRowCB(row, index) {
    const own = row.id === ownId;
    const name = <span className="snake-row-name">{row.displayName}{own && " (you)"}</span>;
    const title = row.title && <span className="snake-row-title">{titleName(row.title)}</span>;
    if (index === 0) {
      return (
        <li className="snake-row" key={row.id} data-own={own}>
          <Head snake={row.snake} />
          <div className="snake-row-content">
            <span className="icon" translate="no" aria-hidden="true">trophy</span>
            <span className="snake-row-first">{name}{title}<strong>{pointsText(row.score)}</strong></span>
          </div>
        </li>
      );
    }
    return (
      <li className="snake-row" key={row.id} data-own={own}>
        <div className="snake-row-content">
          <span className="snake-row-number">{index + 1}</span>
          <span className="snake-row-face"><SnakePortrait snake={row.snake} shape="face" /></span>
          <span className="snake-row-player">{name}{title}</span>
          <span className="snake-row-score">{row.score}<span className="visually-hidden"> points</span></span>
        </div>
      </li>
    );
  }

  return (
    <div className="snake-board">
      <ol className="snake-rows">{rows.map(renderRowCB)}</ol>
      <Tail rows={rows.length} />
    </div>
  );
}

// A player outside the top ten follows after the tail.
export function SnakeFollower({ name, snake, score }) {
  return (
    <p className="snake-follower">
      <span className="snake-row-face"><SnakePortrait snake={snake} shape="face" /></span>
      <span className="snake-row-name">{name} (you)</span>
      <span>{score ?? "No score yet"}{score !== null && <span className="visually-hidden"> points</span>}</span>
    </p>
  );
}
