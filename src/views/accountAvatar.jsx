// View component: a player's own snake face in a circle, in their team's colour once they have a team.
// A player without a snake gets their initials instead, like on the board.
import { playerInitials } from "./playerInitials.js";
import { SnakePortrait } from "./snakePortrait.jsx";
import "./accountAvatar.css";

// The name is always written next to it, so screen readers skip the picture.
export function PlayerAvatar({ name, team, snake }) {
  return (
    <span className="player-avatar" data-team={team} aria-hidden="true">
      {snake
        ? <SnakePortrait snake={snake} shape="face" body={team && "var(--color-team-" + team + ")"} />
        : playerInitials(name)}
    </span>
  );
}
