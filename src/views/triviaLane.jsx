// View: one trivia answer as a lane, with the snake half of each player who holds it (#634). It only draws its props.
import { AppleArt } from "./homeModeArt.jsx";
import { Stays } from "./screenChange.jsx";
import "./triviaLane.css";

const ARROW_ICONS = { up: "arrow_upward", left: "arrow_back", right: "arrow_forward", down: "arrow_downward" };
const HOLD_TICKS = 3;

// Two eyes at the head, looking toward the answer: Team A looks right, Team B looks left.
function Eyes({ team }) {
  const look = team === "a" ? 4 : -4;
  return (
    <svg className="trivia-eyes" viewBox="0 0 26 72" aria-hidden="true">
      <circle cx="13" cy="21" r="13" fill="var(--color-surface)" />
      <circle cx="13" cy="51" r="13" fill="var(--color-surface)" />
      <circle cx={13 + look} cy="21" r="7" fill="var(--color-ink)" />
      <circle cx={13 + look} cy="51" r="7" fill="var(--color-ink)" />
    </svg>
  );
}

// The apples still to eat. The answer is checked on the third tick, so the last apple is never drawn as eaten.
function Apples({ ticks }) {
  const apples = [];
  for (let apple = ticks; apple < HOLD_TICKS; apple++) {
    apples.push(<svg key={apple} className="trivia-apple" viewBox="0 0 32 32" aria-hidden="true"><AppleArt /></svg>);
  }
  return <div className="trivia-apples">{apples}</div>;
}

// One team's snake in this lane. state is "joined" (both teammates hold it), "alone" (only the head holds it, and the
// tail is a dashed box asking for the teammate) or "wrong" (the team just answered this, so the snake waits here).
// The keys hold each piece in place while the snake grows, and a piece that is new slides in from the edge.
function Snake({ team, snake, movesOn }) {
  const { head, tail, state, ticks = 0 } = snake;
  return (
    <div className="trivia-side-row">
      <Stays name={movesOn ? "team-" + team : undefined} kind="fit">
        <div className="trivia-snake" data-state={state} data-ticks={state === "joined" ? ticks : undefined}>
          {state === "alone"
            ? <span key={"wait-" + tail} className="trivia-half trivia-waiting"><span className="trivia-name">{tail}?</span></span>
            : <span key={"tail-" + tail} className="trivia-half trivia-tail"><span className="trivia-name">{tail}</span></span>}
          <span key={"head-" + head} className="trivia-half trivia-head">
            <span className="trivia-name">{head}</span>
            <Eyes team={team} />
          </span>
        </div>
      </Stays>
      {state === "joined" && <Apples ticks={ticks} />}
    </div>
  );
}

// "Abdurrahman, Casper and Aryan": everyone whose half is in this lane, for screen readers.
function holderNames(snakes) {
  const names = [];
  for (const team of ["a", "b"]) {
    const snake = snakes[team];
    if (!snake) continue;
    names.push(snake.head);
    if (snake.state !== "alone") names.push(snake.tail);
  }
  if (names.length < 2) return names.join("");
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

// answer is null while the question loads, so the lane shows only a pale arrow. snakes is { a, b }, each a Snake or null.
// movesOn is { a, b }: true for the one snake of each team that becomes its big snake on the next screen.
export function TriviaLane({ answer, direction, wrong, snakes, movesOn = {} }) {
  const holders = holderNames(snakes);
  return (
    <li className="trivia-lane" data-wrong={wrong || undefined} data-empty={answer === null || undefined}>
      <div className="trivia-side trivia-side-a" aria-hidden="true">
        {snakes.a && <Snake team="a" snake={snakes.a} movesOn={movesOn.a} />}
      </div>
      <div className="trivia-answer">
        <span className="trivia-arrow icon" translate="no" aria-hidden="true">{wrong ? "close" : ARROW_ICONS[direction]}</span>
        {answer !== null && (
          <span className="trivia-answer-text">
            {answer}
            <span className="visually-hidden">
              {", " + direction + "." + (wrong ? " Wrong answer." : "") + (holders ? " Held by " + holders + "." : "")}
            </span>
          </span>
        )}
      </div>
      <div className="trivia-side trivia-side-b" aria-hidden="true">
        {snakes.b && <Snake team="b" snake={snakes.b} movesOn={movesOn.b} />}
      </div>
    </li>
  );
}
