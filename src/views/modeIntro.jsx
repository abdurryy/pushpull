// View component: the pre-round rules card on the TV board, with the mode's goal, rule and one line per action (#104).
// Between two modes, the next-mode reveal comes in as children and sits between the rules and the actions (#124).
import { Stays } from "./screenChange.jsx";
import "./modeIntro.css";

// One line per action: its name, then what the pair calls and when, so it reads as one sentence.
function renderActionCB(action) {
  return (
    <Stays key={action.id} name={"action-" + action.id}>
      <li className="mode-intro-action">
        <span className="icon" translate="no" aria-hidden="true">{action.icon}</span>
        <span><strong>{action.label}:</strong> {action.call} {action.when}</span>
      </li>
    </Stays>
  );
}

// headingLevel lets a page that embeds the card under its own headings (the /components gallery) keep its heading order.
export function ModeIntro({ goal, rule, actions = [], children, headingLevel = 2 }) {
  const Heading = "h" + headingLevel;
  return (
    <section className="mode-intro" aria-labelledby="mode-intro-goal">
      <div className="mode-intro-rules">
        <Heading id="mode-intro-goal" className="mode-intro-goal">{goal}</Heading>
        <p>{rule}</p>
      </div>
      {children}
      {actions.length > 0 && <ul className="mode-intro-actions">{actions.map(renderActionCB)}</ul>}
    </section>
  );
}
