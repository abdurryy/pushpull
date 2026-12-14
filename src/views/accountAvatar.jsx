// View component: shows an account photo or an initial alongside the player's name.
import { ImageSkeleton } from "./imageSkeleton.jsx";
import "./accountAvatar.css";
import "./loginView.css";

export function AccountAvatar({ name, photoUrl }) {
  const [initial] = name?.trim() || "?";

  return (
    <ImageSkeleton
      className="login-avatar"
      src={photoUrl}
      alt=""
      referrerPolicy="no-referrer"
      fallback={<span className="login-avatar-letter" aria-hidden="true">{initial}</span>}
    />
  );
}

export function VoteAvatar({ name, team, you }) {
  const [first, last] = name?.trim().split(/\s+/) ?? [];
  const initials = last ? [...first].slice(0, 1).join("") + [...last][0] : [...(first || "?")].slice(0, 2).join("");
  return <span className="vote-avatar" data-team={team} data-you={you} aria-hidden="true">
    {you ? "You" : initials.toUpperCase()}
  </span>;
}
