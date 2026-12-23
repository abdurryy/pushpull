// View components: the four parts of the points, as a list with bars and as a small chart (#680).
import { PART_NAMES } from "./pointsCopy.js";
import "./points.css";

// A snake as long as the player's share of the points.
function PointsBar({ share }) {
  return (
    <div className="points-bar" aria-hidden="true">
      <div className="points-snake" style={{ "--share": share }}>
        <svg viewBox="0 0 10 20">
          <circle cx="5" cy="5" r="4.4" /><circle cx="5" cy="15" r="4.4" />
          <g className="points-pupils"><circle cx="6.6" cy="5" r="2.2" /><circle cx="6.6" cy="15" r="2.2" /></g>
        </svg>
      </div>
    </div>
  );
}

// points: { reading, winning, scoring, abilities }, or null to only say how the parts work.
// parts: [{ id, most }], in the order they are shown.
export function PointsList({ points, parts, reasons }) {
  function renderPartCB({ id, most }) {
    return (
      <li key={id}>
        <p className="points-line">
          <strong>{PART_NAMES[id]}</strong>
          <span className="points-amount">{points ? <><strong>{points[id]}</strong> of {most}</> : "Up to " + most}</span>
        </p>
        {points && <PointsBar share={points[id] / most} />}
        <p className="points-reason">{reasons[id]}</p>
      </li>
    );
  }

  return <ul className="points-list">{parts.map(renderPartCB)}</ul>;
}

// Four small columns in the same order. The numbers are next to it, so a screen reader skips it.
export function PointsChart({ points, parts }) {
  function renderColumnCB({ id, most }) {
    return <span key={id} style={{ "--share": points[id] / most }} />;
  }

  return <span className="points-chart" aria-hidden="true">{parts.map(renderColumnCB)}</span>;
}
