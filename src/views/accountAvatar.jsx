// View component: a player's initials on a round team colour, for the votes.
import { playerInitials } from "./playerInitials.js";
import "./accountAvatar.css";

export function VoteAvatar({ name, team, you }) {
  return <span className="vote-avatar" data-team={team} data-you={you} aria-hidden="true">
    {you ? "You" : playerInitials(name)}
  </span>;
}
