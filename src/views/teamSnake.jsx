// View component: one team in the TV lobby, drawn as a snake bent around the QR code. Player 1 is the head half,
// player 2 the tail half, and an open half says "Open seat". With onRemove, each player gets a round × button.
// With votedIds, each player gets a mark that says if they have voted, and outcome ("won" or "lost") shows how the
// match went: a trophy, or a smaller snake that looks at the ground (#640). A snake has two seats: the lobby lists a third or fourth player on the team in its bottom row.
import { useId } from "react";
import { RemovePlayerButton } from "./removePlayerButton.jsx";
import { Stays } from "./screenChange.jsx";
import "./teamSnake.css";

const SEATS = 2;

// Where the scales sit along the bend: rotate(angle) around the bend's centre, then out by offset.
const HEAD_ANGLES = [-80, -63];
const TAIL_ANGLES = [-117, -100];
const OFFSETS = [-198, -150, -102];

// One half of the body: a bent band and a round end, in the team colour when taken and the soft colour when open.
function SnakeHalf(props) {
  return (
    <g className={props.taken ? "team-snake-taken" : "team-snake-open"}>
      <path d={props.path} fill="none" stroke="currentColor" strokeWidth="190" />
      <circle cx={props.endX} cy={props.endY} r="95" fill="currentColor" />
    </g>
  );
}

// Six small curves on a taken half, so the snake reads as a snake and not just a shape.
function renderScales(angles) {
  function renderScaleCB(index) {
    const angle = angles[index % angles.length];
    const offset = OFFSETS[Math.floor(index / angles.length)];
    return (
      <path key={index} d="M8 -9 Q-6 0 8 9"
        transform={"translate(275 320) rotate(" + angle + ") translate(0 " + offset + ")"} />
    );
  }
  return <g className="team-snake-scales">{[0, 1, 2, 3, 4, 5].map(renderScaleCB)}</g>;
}

export function TeamSnake(props) {
  const titleId = useId();
  const players = props.players || [];
  const head = players[0];
  const tail = players[1];
  const teamName = "Team " + props.team.toUpperCase();

  // After a lost match both pupils look down and away from the winner.
  const gaze = props.outcome === "lost" ? "translate(-14 13)" : undefined;

  // The drawing: tail first, then the head over it, then the gap between the players, the scales and the eyes.
  function renderDrawing() {
    return (
      <svg className="team-snake-drawing" viewBox="0 75 560 490" aria-hidden="true">
        <g transform={props.team === "b" ? "translate(560 0) scale(-1 1)" : undefined}>
          <SnakeHalf taken={Boolean(tail)} path="M125 320 A150 150 0 0 0 275 470 H430" endX="430" endY="470" />
          <SnakeHalf taken={Boolean(head)} path="M125 320 A150 150 0 0 1 275 170 H450" endX="450" endY="170" />
          <rect className="team-snake-gap" x="20" y="314" width="210" height="12" />
          {head && renderScales(HEAD_ANGLES)}
          {tail && renderScales(TAIL_ANGLES)}
          {head && (
            <g className="team-snake-eyes">
              <circle className="team-snake-eye" cx="488" cy="130" r="29" />
              <circle className="team-snake-pupil" cx="498" cy="130" r="15" transform={gaze} />
              <circle className="team-snake-eye" cx="488" cy="210" r="29" />
              <circle className="team-snake-pupil" cx="498" cy="210" r="15" transform={gaze} />
            </g>
          )}
        </g>
      </svg>
    );
  }

  // The round mark on the outer edge: three dots until the player has voted, then a check. The new key replays the pop.
  function renderVoteMark(player) {
    const voted = props.votedIds.includes(player.id);
    return (
      <span key={voted ? "voted" : "waiting"} className="team-snake-vote" data-voted={voted}>
        <span className="icon" translate="no" aria-hidden="true">{voted ? "check" : "more_horiz"}</span>
        <span className="visually-hidden">{voted ? "Has voted" : "Hasn't voted yet"}</span>
      </span>
    );
  }

  // A player's name pops once when they join: the list item is new, so its animation plays.
  function renderSeat(player, half) {
    if (!player) {
      return (
        <li className={"team-snake-seat team-snake-" + half + " team-snake-seat-open"}>
          <span className="team-snake-name">
            <span className="icon" translate="no" aria-hidden="true">add</span> Open seat
          </span>
        </li>
      );
    }
    return (
      <li key={player.id} className={"team-snake-seat team-snake-" + half}>
        <span className="team-snake-name">{player.name || "Player"}</span>
        {props.votedIds && renderVoteMark(player)}
        {props.onRemove && (
          <RemovePlayerButton player={player} removing={player.id === props.removingId}
            disabled={props.removeDisabled} onRemove={props.onRemove} />
        )}
      </li>
    );
  }

  return (
    <section className={"team-snake team-snake-" + props.team + (props.outcome ? " team-snake-" + props.outcome : "")} aria-labelledby={titleId}>
      <Stays name={"team-title-" + props.team} kind="fit">
        <h2 id={titleId} className="team-snake-title">
          {props.outcome === "won" && <span className="icon" translate="no" aria-hidden="true">emoji_events</span>}
          {teamName}
        </h2>
      </Stays>
      {/* Screen readers and the room test count the seats; on screen the snake shows them. */}
      <p className="visually-hidden numbers">{players.length} of {SEATS}</p>
      <Stays name={"team-" + props.team} kind="fit">
        <div className="team-snake-body">
          {renderDrawing()}
          <ul className="team-snake-seats">
            {renderSeat(head, "head")}
            {renderSeat(tail, "tail")}
          </ul>
        </div>
      </Stays>
    </section>
  );
}
