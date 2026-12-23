// View: the sign-in screen for joining a room and for the profile. Shows ready, signing-in and error states (#638).
import { Link } from "react-router-dom";
import "./loginView.css";
import { AccountSignIn } from "./accountSignIn.jsx";
import { PushMark } from "./pushMark.jsx";
import { Stays } from "./screenChange.jsx";
import { SignInBoard } from "./signInBoard.jsx";

export function LoginView(props) {
  // Signed in, and the profile is on its way. The screen waits for it, so it changes straight to the next one.
  const signedIn = Boolean(props.user);
  const failed = props.status === "error";

  let title = "Sign in to play";
  let hint = "Next you enter the code on the TV.";
  if (props.forProfile) {
    title = "Sign in to see your profile";
    hint = "Your games, stats and controller settings.";
  } else if (props.roomCode?.length === 4) {
    title = "Sign in to join room " + props.roomCode;
    hint = "So your team can see your name.";
  }
  if (props.status === "loading") hint = "Finish in the Google window.";
  if (signedIn) hint = "Loading your profile…";

  return (
    <main className="login-screen">
      <SignInBoard failed={failed} />
      <Link className="button button-text login-logo" to="/" aria-label="Push/Pull home">
        <PushMark /> <span translate="no">PUSH/PULL</span>
      </Link>
      <Stays name="join" kind="box-ink">
        <div className="login-panel">
          <h1>{title}</h1>
          <p role="status">{hint}</p>
          <AccountSignIn
            status={signedIn ? "loading" : props.status}
            error={props.error}
            onSignIn={props.onSignIn}
            label={failed ? "Try again with Google" : undefined}
            stayName="card-last"
          />
        </div>
      </Stays>
    </main>
  );
}
