// View component: the player's own face and name as one button. It opens the profile, or the snake maker from there (#679).
import { Link } from "react-router-dom";
import { SnakePortrait } from "./snakePortrait.jsx";
import "./faceButton.css";

// With to it is a link, and otherwise a button. label says what it does, and starts with the name that shows.
export function FaceButton({ name, snake, to, state, icon, label, disabled, onClick }) {
  const content = (
    <>
      <span className="face-button-picture"><SnakePortrait snake={snake} shape="face" /></span>
      <span className="face-button-name">{name}</span>
      {icon && <span className="icon" translate="no" aria-hidden="true">{icon}</span>}
    </>
  );
  if (to) return <Link className="button face-button" to={to} state={state} aria-label={label}>{content}</Link>;
  return <button className="button face-button" type="button" aria-label={label} disabled={disabled} onClick={onClick}>{content}</button>;
}
